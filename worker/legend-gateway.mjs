import {session} from './index.mjs';
import {activeLegend,pragueToday} from './legend-link.mjs';
import {planLegend} from './legend-model.mjs';

const size=text=>new TextEncoder().encode(text).length;
const unchanged=async(db,grant,revision)=>{
  const row=await db.prepare(`SELECT 1 AS current FROM legend_links l
    JOIN diary_links d ON d.id='olda' AND d.owner_id=l.owner_id AND d.coach_id=l.coach_id
    JOIN diaries a ON a.account_id=l.owner_id
    WHERE l.owner_id=? AND l.version=? AND l.enabled IN (1,2,3) AND a.revision=?`)
    .bind(grant.owner_id,grant.version,revision).first();
  return !!row;
};

// Writes are conditional on BOTH the diary revision and the owner's active
// grant. Batch them with the backup and correspondence table in the same D1.
async function commit(db,link,before,serialized,plan){
  const guard=`EXISTS(SELECT 1 FROM legend_links l JOIN diary_links d
    ON d.id='olda' AND d.owner_id=l.owner_id AND d.coach_id=l.coach_id
    WHERE l.owner_id=? AND l.enabled IN (1,2,3) AND l.version=?)`;
  const id=link.owner_id,rev=before.revision,at=Date.now();
  const statements=[];
  if(serialized){
    statements.push(db.prepare(`INSERT OR IGNORE INTO diary_history(account_id,revision,state,updated_at)
      SELECT account_id,revision,state,updated_at FROM diaries WHERE account_id=? AND revision=? AND ${guard}`)
      .bind(id,rev,id,link.version));
    statements.push(db.prepare(`UPDATE diaries SET revision=revision+1,state=?,updated_at=?
      WHERE account_id=? AND revision=? AND ${guard}`).bind(serialized,at,id,rev,id,link.version));
  }
  statements.push(db.prepare(`UPDATE legend_links SET pairs=?,version=version+1,problems=?,checked_at=?,strength_revision=?
    WHERE owner_id=? AND version=? AND enabled IN (1,2,3) AND ${guard}
    AND EXISTS(SELECT 1 FROM diaries WHERE account_id=? AND revision=? AND state=?)`)
    .bind(plan.pairs,plan.problems,at,plan.remoteRevision,id,link.version,id,link.version,id,rev+Number(!!serialized),serialized||before.state));
  const result=await db.batch(statements);
  return !!result.at(-1).meta.changes;
}

function serviceRequest(request,payload){
  // Stay inside the original strength service and origin. Neither cookies nor
  // account data are sent to the other site or to a user-provided URL.
  const headers=new Headers({Accept:'application/json',Cookie:request.headers.get('Cookie')});
  if(payload){
    headers.set('Origin',new URL(request.url).origin);
    headers.set('Content-Type','application/json');
  }
  return new Request(request.url,{method:payload?'PUT':'GET',headers,body:payload});
}

// Síla refreshes /api/strength on open, focus and before saving. Reconcile
// already-authorised edits at that boundary, and import again after a save.
// If another device won a revision race, the next refresh will retry.
export async function linkedStrength(request,env){
  const read=request.method==='GET';
  const origin=new URL(request.url).origin;
  const eligible=(read?request.headers.get('Accept')==='application/json':
    request.method==='PUT'&&request.headers.get('Origin')===origin)&&
    (!request.headers.has('Origin')||request.headers.get('Origin')===origin)&&
    request.headers.get('Sec-Fetch-Site')==='same-origin'&&request.headers.has('Cookie');
  const response=await env.SILA_SERVICE.fetch(request);
  if(!eligible||!response.ok||!env.DB)return response;
  let result=response,link,db;
  try{
    db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
    const user=await session(db,request);
    if(!user)return result;
    link=await activeLegend(db,user.id);
    if(!link)return result;
    const snapshot=read?response.clone():await env.SILA_SERVICE.fetch(serviceRequest(request));
    if(!snapshot.ok)return result;
    const remote=await snapshot.json();
    if(remote.owner!==user.id||!Number.isSafeInteger(remote.revision)||remote.revision<link.strength_revision||
       (!remote.state&&remote.revision!==0))return result;
    const before=await db.prepare('SELECT revision,state FROM diaries WHERE account_id=?').bind(user.id).first();
    if(!before)return result;
    const plan=await planLegend(JSON.parse(before.state),remote.state,link,pragueToday());
    plan.remoteRevision=remote.revision;
    if(!plan.diary&&!plan.strength&&remote.revision===link.strength_revision&&link.pairs===plan.pairs&&link.problems===plan.problems&&
       link.checked_at>Date.now()-300000)return result;
    const serialized=plan.diary?JSON.stringify(plan.diary):null;
    if((serialized&&size(serialized)>1500000)||size(plan.pairs)>1300000)throw new Error('Diary limit');
    if(plan.strength){
      if(!await unchanged(db,link,before.revision))return result;
      const payload=JSON.stringify({owner:user.id,revision:remote.revision,state:plan.strength});
      const saved=await env.SILA_SERVICE.fetch(serviceRequest(request,payload));
      if(saved.status===409)return read?env.SILA_SERVICE.fetch(serviceRequest(request)):result;
      if(!saved.ok)throw new Error('Strength save');
      const {revision}=await saved.json();
      if(!Number.isSafeInteger(revision)||revision<=remote.revision)throw new Error('Revision');
      plan.remoteRevision=revision;
      if(read)result=Response.json({...remote,state:plan.strength,revision},{headers:{
        'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'
      }});
    }
    await commit(db,link,before,serialized,plan);
  }catch{
    // Do not turn a successfully saved workout into a failed save or log the diary.
    if(link)await db.prepare('UPDATE legend_links SET problems=1 WHERE owner_id=? AND version=? AND enabled IN (1,2,3)')
      .bind(link.owner_id,link.version).run().catch(()=>{});
  }
  return result;
}
