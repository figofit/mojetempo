/** Olda and Michal's collaboration: quests, what to go through at the next meeting, the care log of
    Olda's digital things, a seasonal wish and the year in review. Pure functions over the diary. */
import {localDate,isTraining,isJointTraining,isCardio} from './domain.mjs';
import {COLLAB_AREAS,COLLAB_OWNERS} from './personal.mjs';
import {meeting,pendingWeeks,seasonWeeks,seasonTotals,exerciseTimeline} from './week-log.mjs';
import {historicalTotals} from './history-stats.mjs';

export const AREAS={trenink:'Trénink',web:'Web',site:'Sociální sítě',google:'Google a Firmy',prezentace:'Prezentace',jine:'Ostatní'};
export const OWNERS={olda:'Olda',michal:'Michal',spolu:'Spolu'};

const validKey=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&localDate(new Date(value+'T12:00:00'))===value;
const token=()=>Math.random().toString(36).slice(2,8).padEnd(6,'0');
const stamp=date=>`${Number(date.slice(8,10))}. ${Number(date.slice(5,7))}.`;
const span=(from,to)=>from===to?stamp(from):`${stamp(from)} – ${stamp(to)}`;
const settle=(state,patch)=>({...state,settings:{...state.settings,...patch},onboardingComplete:true});
const clip=(value,max)=>{const text=String(value||'').trim().replace(/\s+/g,' ');return text.length>max?text.slice(0,max-1).trimEnd()+'…':text;};

// Keep conversation separate from completed work, tasks and workout notes.
// Validate the full preview on both sides. A longer private draft is never
// silently clipped to the smaller limits of the shared board.
export function spoluPreview({target,text,area,owner,agenda}){
  if(!COLLAB_AREAS.includes(area)||area==='trenink')throw new Error('Vyber téma ve Spolu.');
  const value=typeof text==='string'?text.trim():'';
  if(!value)throw new Error('Napiš text, který uvidí Olda.');
  if(target==='note'){
    if(value.length>1000)throw new Error('Zkrať poznámku na 1 000 znaků. Teď má '+value.length+'.');
    return {text:value,area};
  }
  if(target!=='task'||!COLLAB_OWNERS.includes(owner)||typeof agenda!=='boolean')throw new Error('Zkontroluj nastavení úkolu.');
  const [first,...rest]=value.split('\n'),title=first.trim(),note=rest.join('\n').trim();
  if(title.length>140)throw new Error('První řádek může mít nejvýš 140 znaků. Další text dej na nový řádek.');
  if(note.length>500)throw new Error('Zkrať popis úkolu na 500 znaků nebo vyber poznámku.');
  return {title,note,owner,agenda,area};
}

export function addCollabNote(state,{text,area='jine'},mode,today=localDate()){
  const author=mode==='owner'?'olda':mode==='coach'?'michal':null;
  const notes=state.settings.collabNotes||[],value=String(text||'').trim();
  if(!author||!COLLAB_AREAS.includes(area)||area==='trenink')throw new Error('Vyber oblast poznámky.');
  if(!value||value.length>1000)throw new Error('Napiš poznámku do 1 000 znaků.');
  if(notes.length>=600)throw new Error('Poznámek je už 600. Nejdřív některou ze svých poznámek odeber.');
  const note={id:'note-'+crypto.randomUUID(),date:today,at:Date.now(),author,area,text:value};
  return settle(state,{collabNotes:[...notes,note]});
}
export function removeCollabNote(state,id,mode){
  const notes=state.settings.collabNotes||[],note=notes.find(n=>n.id===id);
  if(!note||note.author!==(mode==='owner'?'olda':mode==='coach'?'michal':null))throw new Error('Odebrat můžeš jen vlastní poznámku.');
  return settle(state,{collabNotes:notes.filter(n=>n!==note)});
}

export function digitalWork(state,today=localDate()){
  const lists=questLists(state,today),work=item=>item.area!=='trenink';
  const open=lists.open.filter(work),done=lists.done.filter(work);
  const pinned=agenda(state,today).quests.filter(work);
  return {open,done,pinned,notes:[...(state.settings.collabNotes||[])].sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id))};
}

// --- Quests -------------------------------------------------------------------------------

export function addQuest(state,{title,owner='spolu',area='jine',agenda=true,due=null,note='',kind=''},today=localDate()) {
  const name=String(title||'').trim();
  if(!name||name.length>140)throw new Error('Quest potřebuje název do 140 znaků.');
  if(!COLLAB_OWNERS.includes(owner)||!COLLAB_AREAS.includes(area))throw new Error('Vyber, kdo quest má, a oblast.');
  if(due&&!validKey(due))throw new Error('Termín není platné datum.');
  const quest={id:`quest-${today}-${token()}`,title:name,owner,area,kind,status:'open',agenda:!!agenda,due:due||null,note:String(note||'').trim().slice(0,500),createdAt:today,doneAt:null};
  return {state:settle(state,{quests:[...(state.settings.quests||[]),quest]}),quest};
}

export function updateQuest(state,id,patch={},today=localDate()) {
  const quests=state.settings.quests||[],current=quests.find(item=>item.id===id);
  if(!current)throw new Error('Quest už v seznamu není.');
  const next={...current,...patch,id};
  if(patch.status&&patch.status!==current.status){next.doneAt=patch.status==='open'?null:today;if(patch.status!=='open')next.agenda=false;}
  if(typeof next.title!=='string'||!next.title.trim()||next.title.length>140)throw new Error('Quest potřebuje název do 140 znaků.');
  return settle(state,{quests:quests.map(item=>item.id===id?next:item)});
}

export const removeQuest=(state,id)=>settle(state,{quests:(state.settings.quests||[]).filter(item=>item.id!==id)});

/** One tap for the things Olda asks for most; each becomes Michal's quest for the next meeting. */
export function quickRequest(state,kind,fields={},today=localDate()) {
  if(kind==='away') {
    const {from,to=from,note=''}=fields;
    if(!validKey(from)||!validKey(to)||to<from)throw new Error('Vyber první a poslední den.');
    return addQuest(state,{title:`Dovolená ${span(from,to)}: web, Google a Firmy`,owner:'michal',area:'google',kind,due:from,note},today);
  }
  if(kind==='idea') {
    if(!String(fields.text||'').trim())throw new Error('Napiš, o čem má příspěvek být.');
    return addQuest(state,{title:`Příspěvek: ${clip(fields.text,128)}`,owner:'michal',area:'site',kind,note:fields.note||''},today);
  }
  if(kind==='deck') {
    if(!String(fields.topic||'').trim())throw new Error('Napiš téma prezentace.');
    return addQuest(state,{title:`Prezentace: ${clip(fields.topic,126)}`,owner:'michal',area:'prezentace',kind,due:fields.due||null,note:fields.note||''},today);
  }
  throw new Error('Neznámý požadavek.');
}

const questOrder=(a,b)=>(b.agenda-a.agenda)||String(a.due||'9999').localeCompare(String(b.due||'9999'))||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id);
export function questLists(state,today=localDate()) {
  const quests=state.settings.quests||[],year=today.slice(0,4);
  const done=quests.filter(item=>item.status==='done').sort((a,b)=>String(b.doneAt).localeCompare(String(a.doneAt))||a.id.localeCompare(b.id));
  return {open:quests.filter(item=>item.status==='open').sort(questOrder),done,doneThisYear:done.filter(item=>String(item.doneAt).startsWith(year)).length};
}

/** What to go through at the next meeting: marked quests, anything due by then, and the week Olda hasn't told yet. */
export function agenda(state,today=localDate()) {
  const m=meeting(state,today),pending=pendingWeeks(state,today);
  const quests=(state.settings.quests||[]).filter(item=>item.status==='open'&&(item.agenda||item.due&&item.due<=m.date)).sort(questOrder);
  const week=pending.length?{start:pending.at(-1).start,end:pending.at(-1).end,waiting:pending.length}:null;
  return {date:m.date,daysUntil:m.daysUntil,weekday:m.weekday,quests,week,total:quests.length+(week?1:0)};
}

// --- Olda's digital things ------------------------------------------------------------------

export function addLog(state,{date,area,text},today=localDate()) {
  const value=String(text||'').trim();
  if(!validKey(date)||date>today)throw new Error('Datum údržby může být nejpozději dnes.');
  if(!COLLAB_AREAS.includes(area))throw new Error('Vyber oblast.');
  if(!value||value.length>200)throw new Error('Napiš, co se udělalo, nejvýše 200 znaků.');
  return settle(state,{workLog:[...(state.settings.workLog||[]),{id:`log-${date}-${token()}`,date,area,text:value}].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))});
}
export const removeLog=(state,id)=>settle(state,{workLog:(state.settings.workLog||[]).filter(item=>item.id!==id)});
export function lastLogByArea(state) {
  const map=new Map();
  for(const item of state.settings.workLog||[])map.set(item.area,item);
  return map;
}

export function saveLink(state,{id=null,label,area,url='',note=''}) {
  const links=state.settings.collabLinks||[];
  const link={id:id||`link-${token()}${token()}`,label:String(label||'').trim(),area,url:String(url||'').trim(),note:String(note||'').trim()};
  if(!link.label||link.label.length>60)throw new Error('Odkaz potřebuje název do 60 znaků.');
  if(!COLLAB_AREAS.includes(area))throw new Error('Vyber oblast.');
  if(link.url&&!/^https:\/\//.test(link.url))throw new Error('Adresa musí začínat https://.');
  if(!id&&links.length>=12)throw new Error('Odkazů může být nejvýše 12.');
  return settle(state,{collabLinks:id?links.map(item=>item.id===id?link:item):[...links,link]});
}
export const removeLink=(state,id)=>settle(state,{collabLinks:(state.settings.collabLinks||[]).filter(item=>item.id!==id)});

// --- Wish and the year in review ---------------------------------------------------------------

export function setGreeting(state,{text,from,until},today=localDate()) {
  const value=String(text||'').trim();
  if(!value)return settle(state,{greeting:null});
  if(value.length>1500)throw new Error('Přání může mít nejvýše 1500 znaků.');
  const start=validKey(from)?from:today,end=validKey(until)?until:`${Number(start.slice(0,4))+1}-01-06`;
  if(end<start)throw new Error('Konec zobrazení musí být po začátku.');
  return settle(state,{greeting:{text:value,from:start,until:end}});
}
export function greetingFor(state,today=localDate()) {
  const greeting=state.settings.greeting;
  return greeting&&greeting.from<=today&&today<=greeting.until?greeting:null;
}

/** December looks back at this year, January still at the last one. */
export const reviewYear=today=>today.slice(5,7)==='01'?Number(today.slice(0,4))-1:Number(today.slice(0,4));
export const reviewSeason=today=>['12','01'].includes(today.slice(5,7));

export function yearReview(state,year,today=localDate()) {
  const y=String(year),end=y<today.slice(0,4)?`${y}-12-31`:today,inYear=date=>typeof date==='string'&&date.startsWith(y)&&date<=end;
  const history=historicalTotals(state,end),m=meeting(state,end);
  const datedJoint=(state.entries||[]).filter(entry=>isJointTraining(entry)&&inYear(entry.date));
  const joint=history?.series.find(row=>row.year===Number(y))?.count??datedJoint.length;
  const soloDated=(state.entries||[]).filter(entry=>isTraining(entry)&&!entry.together&&inYear(entry.date)).length;
  const cardio=(state.entries||[]).filter(entry=>isCardio(entry)&&!entry.together&&inYear(entry.date)).length;
  const weeks=seasonWeeks(state,end).filter(week=>week.start.startsWith(y)||week.end.startsWith(y)),totals=seasonTotals(weeks);
  const lifts=exerciseTimeline(state.entries,{today:end}).map(item=>{
    const sessions=item.sessions.filter(session=>session.top&&inYear(session.date));
    if(!sessions.length)return null;
    const best=sessions.reduce((top,s)=>(s.top.weight||0)>(top.weight||0)||(s.top.weight||0)===(top.weight||0)&&(s.top.reps||0)>(top.reps||0)?s.top:top,sessions[0].top);
    return {name:item.name,from:sessions[0].top,best,records:sessions.filter(s=>s.record==='weight'||s.record==='reps').length,gain:(best.weight||0)-(sessions[0].top.weight||0)};
  }).filter(Boolean);
  const quests=(state.settings.quests||[]).filter(item=>item.status==='done'&&inYear(item.doneAt));
  const log=(state.settings.workLog||[]).filter(item=>inYear(item.date));
  const areas=Object.keys(AREAS).map(area=>({area,count:log.filter(item=>item.area===area).length})).filter(row=>row.count);
  return {
    year:Number(y),through:end,joint,total:m.count,datedJoint:datedJoint.length,
    weeks:{met:totals.weeksMet,judged:totals.weeksJudged,sick:totals.sick,solo:totals.solo,approx:totals.approx,since:weeks[0]?.start||null},
    soloDated,cardio,
    records:lifts.reduce((sum,item)=>sum+item.records,0),
    lifts:lifts.filter(item=>item.gain>0).sort((a,b)=>b.gain-a.gain).slice(0,3),
    quests:{count:quests.length,latest:quests.sort((a,b)=>String(b.doneAt).localeCompare(String(a.doneAt))).slice(0,6).map(item=>item.title)},
    care:{count:log.length,areas},
  };
}

