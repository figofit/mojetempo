// A grant belongs to the owner and the specific linked coach, never the editable
// diary, a backup or a role supplied by the UI. Disconnecting leaves workouts intact.
// The existing integer stores the owner's choices. Older grants (1) stay
// Legend-only. A coached copy requires explicit, independent consent (2).
export const LEGEND=1,JOINT=2;
export const pragueToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague'}).format(new Date());
export const linkTable=`CREATE TABLE IF NOT EXISTS legend_links (
  owner_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  coach_id TEXT NOT NULL, enabled INTEGER NOT NULL, since TEXT NOT NULL,
  version INTEGER NOT NULL, strength_revision INTEGER NOT NULL DEFAULT 0, pairs TEXT NOT NULL, checked_at INTEGER, problems INTEGER NOT NULL DEFAULT 0
)`;
export async function activeLegend(db,owner){
  return db.prepare(`SELECT l.* FROM legend_links l JOIN diary_links d ON d.id='olda'
    AND l.owner_id=d.owner_id AND l.coach_id=d.coach_id WHERE l.owner_id=? AND l.enabled IN (1,2,3)`).bind(owner).first();
}
export async function legendSettings(db,diary,change,fail){
  if(diary?.id!=='olda'||diary.mode!=='owner')fail(403,'Propojení může změnit jen majitel deníku.');
  const id=diary.ownerId;
  if(change!==undefined){
    if(typeof change?.enabled!=='boolean')fail(400,'Vyber zapnutí nebo vypnutí propojení.');
    if(change.enabled){
      const {legend=true,joint=false}=change;
      if(typeof legend!=='boolean'||typeof joint!=='boolean'||(!legend&&!joint))fail(400,'Vyber alespoň jeden druh tréninku.');
      const flags=(legend?LEGEND:0)|(joint?JOINT:0);
      await db.prepare(`INSERT INTO legend_links(owner_id,coach_id,enabled,since,version,pairs)
        SELECT owner_id,coach_id,?,?,1,'[]' FROM diary_links WHERE owner_id=? AND id='olda'
        ON CONFLICT(owner_id) DO UPDATE SET enabled=excluded.enabled,coach_id=excluded.coach_id,
        since=CASE WHEN (enabled & 1)=1 AND (excluded.enabled & 1)=1 AND legend_links.coach_id=excluded.coach_id THEN since ELSE excluded.since END,
        pairs=CASE WHEN legend_links.coach_id=excluded.coach_id THEN pairs ELSE '[]' END,
        version=version+1,strength_revision=0,checked_at=NULL,problems=0
        WHERE enabled<>excluded.enabled OR legend_links.coach_id<>excluded.coach_id`)
        .bind(flags,pragueToday(),id).run();
    }else{
      await db.prepare("UPDATE legend_links SET enabled=0,version=version+1,pairs='[]',checked_at=NULL,problems=0 WHERE owner_id=?").bind(id).run();
    }
  }
  const link=await activeLegend(db,id);
  return link?{enabled:true,legend:!!(link.enabled&LEGEND),joint:!!(link.enabled&JOINT),since:link.since,last:link.checked_at,problems:link.problems}:{enabled:false};
}
