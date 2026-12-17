// Separate from diary state, revisions, exports and the strength journal.
// Both the administrator identity and current delegation are necessary.
import {accountRole} from './admin.mjs';
import {addCollabNote,addQuest,spoluPreview} from '../collab.mjs';
import {pragueToday} from './legend-link.mjs';

async function transferToSpolu(db,who,scope,data,fail,maxState){
  const {id,revision,target}=data,ownerId=who[1];
  if(data.confirmed!==true||ownerId!==data.ownerId)fail(400,'Otevři znovu náhled pro Oldu a potvrď přesun.');
  const row=await db.prepare('SELECT revision,state FROM diaries WHERE account_id=?').bind(ownerId).first();
  if(!row)fail(409,'Společný deník není dostupný.');
  const state=JSON.parse(row.state),today=pragueToday();
  // Only the reviewed fields enter Spolu. Never read or copy the private body.
  const collection=target==='task'?'quests':'collabNotes';
  let next;
  try{
    const fields=spoluPreview(data);
    if(target==='task'&&state.settings.quests?.length>=500)throw new Error('Ve Spolu je už 500 úkolů.');
    next=target==='task'?addQuest(state,fields,today).state:addCollabNote(state,fields,'coach',today);
  }catch(error){fail(400,error.message);}
  const items=next.settings[collection],item=items.at(-1),serialized=JSON.stringify(next);
  if(new TextEncoder().encode(serialized).length>maxState)fail(413,'V deníku už není místo. Poznámka zůstala v IT – Digi.');
  const now=Date.now();
  // A single D1 transaction. Both writes require the selected active revision.
  // The new item ID guards the archive even if another writer won a race.
  const source=`${scope} AND id=? AND revision=? AND archived=0`;
  const guard=`account_id=? AND revision=? AND EXISTS(SELECT 1 FROM coach_notes WHERE ${source})`;
  const args=[ownerId,row.revision,...who,id,revision];
  const [,saved,archived]=await db.batch([
    db.prepare(`INSERT OR IGNORE INTO diary_history(account_id,revision,state,updated_at)
      SELECT account_id,revision,state,updated_at FROM diaries WHERE ${guard}`).bind(...args),
    db.prepare(`UPDATE diaries SET state=?,revision=revision+1,updated_at=? WHERE ${guard}`).bind(serialized,now,...args),
    db.prepare(`UPDATE coach_notes SET archived=1,revision=revision+1,updated_at=? WHERE ${source}
      AND EXISTS(SELECT 1 FROM diaries WHERE account_id=? AND revision=? AND json_extract(state,?)=?)`)
      .bind(now,...who,id,revision,ownerId,row.revision+1,`$.settings.${collection}[${items.length-1}].id`,item.id)
  ]);
  if(!saved.meta.changes||!archived.meta.changes)fail(409,'Poznámka nebo deník se mezitím změnily. Obnov seznam a zkontroluj Spolu.');
  return {ok:true};
}

export async function coachNotes(db,env,account,diary,request,{body,rate,fail,transfer,maxState}){
  if(env.OLDA_DIARY!=='olda'||diary.id!=='olda'||diary.mode!=='coach'||
      diary.ownerId===account.id||accountRole(account,env)!=='admin'){
    fail(403,'Tato část není pro tvůj účet dostupná.');
  }
  const who=[account.id,diary.ownerId],method=request.method;
  const scope=`coach_id=? AND owner_id=? AND EXISTS(
    SELECT 1 FROM diary_links d WHERE d.id='olda' AND d.coach_id=coach_notes.coach_id AND d.owner_id=coach_notes.owner_id)`;
  if(transfer&&method!=='POST')fail(405,'Přesun je nutné potvrdit.');
  if(method==='GET'){
    const {results}=await db.prepare(`SELECT id,kind,content AS text,pinned,archived,revision,
      created_at AS createdAt,updated_at AS updatedAt FROM coach_notes WHERE ${scope}
      ORDER BY archived ASC,pinned DESC,created_at DESC,id DESC`).bind(...who).all();
    return {notes:results.map(row=>({...row,pinned:!!row.pinned,archived:!!row.archived}))};
  }

  await rate(db,request,'coach-notes',account.id,180);
  const data=await body(request,24_000);
  const {id,kind,revision,pinned,archived}=data;
  if(typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))fail(400,'Neplatná poznámka.');
  if((transfer||method!=='POST')&&(!Number.isSafeInteger(revision)||revision<1))fail(400,'Chybí verze poznámky.');
  if(transfer)return transferToSpolu(db,who,scope,data,fail,maxState);
  const conflict=()=>fail(409,'Poznámka se mezitím změnila. Obnov seznam a zkontroluj poslední verzi.');
  if(method==='DELETE'){
    const result=await db.prepare(`DELETE FROM coach_notes WHERE ${scope} AND id=? AND revision=?`)
      .bind(...who,id,revision).run();
    if(!result.meta.changes)conflict();
    return {ok:true};
  }
  const text=typeof data.text==='string'?data.text.trim():'';
  if(!text||text.length>3000)fail(400,'Napiš poznámku do 3 000 znaků.');
  if(!['idea','task','info'].includes(kind)||typeof pinned!=='boolean'||typeof archived!=='boolean')fail(400,'Neplatný typ nebo stav poznámky.');
  const now=Date.now();
  if(method==='POST'){
    const result=await db.prepare(`INSERT INTO coach_notes
      (coach_id,owner_id,id,kind,content,pinned,archived,created_at,updated_at)
      SELECT coach_id,owner_id,?,?,?,?,?,?,? FROM diary_links WHERE id='olda' AND coach_id=? AND owner_id=?
      ON CONFLICT(coach_id,owner_id,id) DO NOTHING`)
      .bind(id,kind,text,+pinned,+archived,now,now,...who).run();
    if(!result.meta.changes)conflict();
  }else if(method==='PUT'){
    const result=await db.prepare(`UPDATE coach_notes SET kind=?,content=?,pinned=?,archived=?,updated_at=?,revision=revision+1
      WHERE ${scope} AND id=? AND revision=?`).bind(kind,text,+pinned,+archived,now,...who,id,revision).run();
    if(!result.meta.changes)conflict();
  }else fail(405,'Nepodporovaná metoda.');
  return {ok:true};
}
