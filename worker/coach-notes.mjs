// Separate from diary state, revisions, exports and the strength journal.
// Both the administrator identity and current delegation are necessary.
import {accountRole} from './admin.mjs';

export async function coachNotes(db,env,account,diary,request,{body,rate,fail}){
  if(env.OLDA_DIARY!=='olda'||diary.id!=='olda'||diary.mode!=='coach'||
      diary.ownerId===account.id||accountRole(account,env)!=='admin'){
    fail(403,'Tato část není pro tvůj účet dostupná.');
  }
  const who=[account.id,diary.ownerId],method=request.method;
  const scope=`coach_id=? AND owner_id=? AND EXISTS(
    SELECT 1 FROM diary_links d WHERE d.id='olda' AND d.coach_id=coach_notes.coach_id AND d.owner_id=coach_notes.owner_id)`;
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
  if(method!=='POST'&&(!Number.isSafeInteger(revision)||revision<1))fail(400,'Chybí verze poznámky.');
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
