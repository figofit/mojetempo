// A grant belongs to the owner and the specific linked coach, never the editable
// diary, a backup or a role supplied by the UI. Disconnecting leaves workouts intact.
export const pragueToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague'}).format(new Date());
export const linkTable=`CREATE TABLE IF NOT EXISTS legend_links (
  owner_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  coach_id TEXT NOT NULL, enabled INTEGER NOT NULL, since TEXT NOT NULL,
  version INTEGER NOT NULL, strength_revision INTEGER NOT NULL DEFAULT 0, pairs TEXT NOT NULL, checked_at INTEGER, problems INTEGER NOT NULL DEFAULT 0
)`;
export async function activeLegend(db,owner){
  return db.prepare(`SELECT l.* FROM legend_links l JOIN diary_links d ON d.id='olda'
    AND l.owner_id=d.owner_id AND l.coach_id=d.coach_id WHERE l.owner_id=? AND l.enabled=1`).bind(owner).first();
}
export async function legendSettings(db,diary,change,fail){
  if(diary?.id!=='olda'||diary.mode!=='owner')fail(403,'Propojení může změnit jen majitel deníku.');
  const id=diary.ownerId;
  if(change!==undefined){
    if(typeof change?.enabled!=='boolean')fail(400,'Vyber zapnutí nebo vypnutí propojení.');
    if(change.enabled){
      await db.prepare(`INSERT INTO legend_links(owner_id,coach_id,enabled,since,version,pairs)
        SELECT owner_id,coach_id,1,?,1,'[]' FROM diary_links WHERE owner_id=? AND id='olda'
        ON CONFLICT(owner_id) DO UPDATE SET enabled=1,coach_id=excluded.coach_id,since=excluded.since,
        version=version+1,strength_revision=0,pairs='[]',checked_at=NULL,problems=0 WHERE enabled=0 OR legend_links.coach_id<>excluded.coach_id`)
        .bind(pragueToday(),id).run();
    }else{
      await db.prepare("UPDATE legend_links SET enabled=0,version=version+1,pairs='[]',checked_at=NULL,problems=0 WHERE owner_id=?").bind(id).run();
    }
  }
  const link=await activeLegend(db,id);
  return link?{enabled:true,since:link.since,last:link.checked_at,problems:link.problems}:{enabled:false};
}
