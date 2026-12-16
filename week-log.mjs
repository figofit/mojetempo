/** Olda's week log. Wednesday (the joint session) is recorded exactly; the rest of the week is
    what Olda tells Michal. Reported counts are kept as words, never turned into dated records. */
import {isTraining,isCardio,isJointTraining,localDate,validateEntry,jointTrainingHistory,MOVEMENT_PATTERNS} from './domain.mjs';
import {exerciseKey,lookupExercise} from './exercise-index.mjs';

const day=key=>new Date(key+'T12:00:00');
export const addDays=(key,n)=>{const d=day(key);d.setDate(d.getDate()+n);return localDate(d);};
export const mondayOf=key=>addDays(key,-((day(key).getDay()+6)%7));
export const normalizeName=exerciseKey;
const validKey=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&localDate(day(value))===value;
const byDate=(a,b)=>a.date.localeCompare(b.date)||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id));

/** The map starts at a chosen Monday; without one, at the start of the weekly routine. */
export function weekGoal(settings={},today=localDate()) {
  if(settings.weekGoal)return settings.weekGoal;
  const first=(settings.trainingRoutine||[]).map(slot=>slot.since).filter(date=>date<=today).sort()[0];
  return {since:mondayOf(first||addDays(today,-49)),target:3};
}

/** Joint sessions are dated entries. Solo and cardio take the higher of dated entries and Olda's own count. */
export function weekSummary(state,start,today=localDate(),goal=weekGoal(state.settings,today)) {
  const end=addDays(start,6),through=end<today?end:today;
  const within=(state.entries||[]).filter(entry=>entry.date>=start&&entry.date<=through);
  const joint=within.filter(isJointTraining).sort(byDate);
  const soloDated=within.filter(entry=>isTraining(entry)&&entry.together!==true);
  const cardioDated=within.filter(entry=>isCardio(entry)&&entry.together!==true);
  const report=(state.settings.weekReports||[]).find(item=>item.week===start)||null;
  const solo=Math.max(soloDated.length,report?.solo??0),cardio=Math.max(cardioDated.length,report?.cardio??0);
  const future=start>today,current=!future&&end>=today,total=joint.length+solo;
  const reported=!!report&&(report.solo!==null||report.cardio!==null||!!report.status);
  // "Not this time" on a routine day is an answer too, so such a week is no longer unknown.
  const skipped=(state.settings.trainingSkips||[]).filter(skip=>skip.date>=start&&skip.date<=through).length;
  return {start,end,current,future,target:goal.target,joint:joint.length,jointEntries:joint,soloDated:soloDated.length,solo,cardioDated:cardioDated.length,cardio,total,met:total>=goal.target,
    status:report?.status||'',approx:!!report?.approx,said:report?.said||'',report,skipped,known:reported||skipped>0||joint.length+soloDated.length+cardioDated.length>0};
}

export function seasonWeeks(state,today=localDate()) {
  const goal=weekGoal(state.settings,today),last=mondayOf(today),weeks=[];
  for(let start=goal.since;start<=last&&weeks.length<260;start=addDays(start,7))weeks.push(weekSummary(state,start,today,goal));
  return weeks;
}

/** Weeks Michal has not filled in are neither success nor failure; illness and breaks are excused. */
export function seasonTotals(weeks) {
  const done=weeks.filter(week=>!week.future),sum=key=>done.reduce((n,week)=>n+week[key],0);
  const judged=done.filter(week=>week.known&&!week.status&&(!week.current||week.met));
  return {joint:sum('joint'),solo:sum('solo'),cardio:sum('cardio'),approx:done.some(week=>week.approx&&week.solo+week.cardio>week.soloDated+week.cardioDated),
    weeksMet:judged.filter(week=>week.met).length,weeksJudged:judged.length,sick:done.filter(week=>week.status==='sick').length,rest:done.filter(week=>week.status==='rest').length,
    unknown:done.filter(week=>!week.current&&!week.known).length,weeks:done.length};
}

/** The oldest past week nobody has answered yet, so a missed check-in is never lost. */
export function pendingWeeks(state,today=localDate()) {
  return seasonWeeks(state,today).filter(week=>!week.current&&!week.known);
}

export function answerWeek(state,start,patch={},today=localDate()) {
  if(!validKey(start)||mondayOf(start)!==start||start>mondayOf(today))throw new Error('Odpovídat jde za proběhlé nebo právě běžící týdny.');
  const count=value=>value===null||Number.isInteger(value)&&value>=0&&value<=14;
  const reports=state.settings.weekReports||[];
  const previous=reports.find(item=>item.week===start)||{id:`week-${start}`,week:start,solo:null,cardio:null,approx:false,status:'',said:''};
  const next={...previous,...patch,id:`week-${start}`,week:start};
  if(!count(next.solo)||!count(next.cardio)||typeof next.approx!=='boolean'||!['','sick','rest'].includes(next.status)||typeof next.said!=='string'||next.said.length>500)throw new Error('Počet tréninků musí být 0 až 14.');
  next.said=next.said.trim();
  const empty=next.solo===null&&next.cardio===null&&!next.status&&!next.said&&!next.approx;
  const weekReports=[...reports.filter(item=>item.week!==start),...(empty?[]:[next])].sort((a,b)=>a.week.localeCompare(b.week));
  return {...state,settings:{...state.settings,weekReports},onboardingComplete:true};
}

export function setCoachNote(state,text,today=localDate()) {
  const value=String(text||'').trim();
  if(value.length>500)throw new Error('Vzkaz může mít nejvýše 500 znaků.');
  return {...state,settings:{...state.settings,coachNote:value?{text:value,date:today}:null},onboardingComplete:true};
}

export function setWeekGoal(state,{since,target},today=localDate()) {
  const goal={since:validKey(since)?mondayOf(since):'',target:Number(target)};
  if(!goal.since||goal.since>today||!Number.isInteger(goal.target)||goal.target<1||goal.target>14)throw new Error('Vyber začátek nejpozději dnes a cíl 1 až 14 tréninků týdně.');
  return {...state,settings:{...state.settings,weekGoal:goal},onboardingComplete:true};
}

/** The joint weekday comes from the routine (Wednesday by default). */
export function meeting(state,today=localDate()) {
  const slot=(state.settings.trainingRoutine||[]).find(item=>item.together),weekday=slot?slot.weekday:2;
  const offset=(weekday-(day(today).getDay()+6)%7+7)%7,date=addDays(today,offset);
  const history=jointTrainingHistory(state.entries,state.settings,day(today));
  const joint=(state.entries||[]).filter(entry=>isJointTraining(entry)&&entry.date<=today).sort(byDate);
  const todayEntry=joint.filter(entry=>entry.date===today&&isTraining(entry)).at(-1)||null;
  return {weekday,time:slot?.time||'',date,daysUntil:offset,count:history.count,next:history.count+1,anchored:history.anchored,ordinals:history.ordinals,last:joint.at(-1)||null,todayEntry};
}

const CLOCK=/^([01]\d|2[0-3]):[0-5]\d$/;
/** The clock time of the joint session. An empty value removes it. */
export function setMeetingTime(state,time) {
  const value=String(time||'').trim(),routine=state.settings.trainingRoutine||[];
  if(value&&!CLOCK.test(value))throw new Error('Čas zadej jako HH:MM, například 08:00.');
  if(!routine.some(slot=>slot.together))throw new Error('Společný den zatím není v týdenním plánu.');
  const trainingRoutine=routine.map(slot=>{if(!slot.together)return slot;const {time:_,...rest}=slot;return value?{...rest,time:value}:rest;});
  return {...state,settings:{...state.settings,trainingRoutine},onboardingComplete:true};
}

/** A weekly calendar event for the joint session (iCalendar in Europe/Prague time). */
export function meetingCalendar({weekday=2,time='08:00',minutes=60,title='Trénink',from=localDate(),stamp=new Date()}={}) {
  if(!CLOCK.test(time))throw new Error('Čas zadej jako HH:MM, například 08:00.');
  const first=addDays(from,(weekday-(day(from).getDay()+6)%7+7)%7),[h,m]=time.split(':').map(Number),start=h*60+m,end=Math.min(start+minutes,23*60+59);
  const at=(date,total)=>`${date.replace(/-/g,'')}T${String(Math.floor(total/60)).padStart(2,'0')}${String(total%60).padStart(2,'0')}00`;
  const text=value=>String(value).replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ITFIT//Olda//CS','CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE','TZID:Europe/Prague',
    'BEGIN:DAYLIGHT','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','TZNAME:CEST','DTSTART:19700329T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT',
    'BEGIN:STANDARD','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','TZNAME:CET','DTSTART:19701025T030000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',`UID:itfit-joint-session-${weekday}`,`DTSTAMP:${stamp.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,
    `DTSTART;TZID=Europe/Prague:${at(first,start)}`,`DTEND;TZID=Europe/Prague:${at(first,end)}`,`RRULE:FREQ=WEEKLY;BYDAY=${['MO','TU','WE','TH','FR','SA','SU'][weekday]}`,
    `SUMMARY:${text(title)}`,'END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n';
}

// --- Exercises and weights -------------------------------------------------------------

export function patternFor(name,entries=[],settings={}) {
  const key=normalizeName(name);
  const known=lookupExercise(name)||settings.customExercises?.find(x=>normalizeName(x.name)===key);
  if(known)return known.pattern;
  for(const entry of [...entries].sort(byDate).reverse())for(const row of entry.workout?.exercises||[])if(normalizeName(row.name)===key)return row.pattern;
  return 'other';
}

/** Exercise groups of one session, in recorded order. Rows with the same name stay together. */
export function sessionGroups(entry) {
  const groups=[];
  for(const row of entry?.workout?.exercises||[]) {
    const name=String(row.name||'').trim(),known=lookupExercise(name,row.exerciseId);
    const key=known?.key||normalizeName(name)||`#${groups.length}`,last=groups.at(-1);
    const item={sets:row.sets,reps:row.reps??null,weight:row.weight??null};
    if(row.repsPerSide)item.repsPerSide=row.repsPerSide;
    if(row.unit==='sec')item.unit='sec';
    if(last&&last.key===key)last.rows.push(item);else groups.push({key,name,pattern:known?.pattern||row.pattern,rows:[item]});
  }
  return groups;
}

// A superset can return to the same exercise later in the workout. Keep its
// display order in sessionGroups, but count a single visit in the statistics.
function performanceGroups(entry){
  const found=new Map();
  for(const group of sessionGroups(entry)){
    const prior=found.get(group.key);
    if(prior)prior.rows.push(...group.rows);
    else found.set(group.key,group);
  }
  return [...found.values()];
}

// Old imports sometimes have just the name. Never treat missing values as a performance.
const top=rows=>rows.filter(r=>Number(r.sets)>0&&(Number(r.reps)>0||Number(r.weight)>0)).reduce((best,row)=>{const weight=row.weight??0,reps=row.reps??0;return !best||weight>best.weight||weight===best.weight&&reps>best.reps?{weight,reps,sets:row.sets,...(row.unit==='sec'?{unit:'sec'}:{}),...(row.repsPerSide?{repsPerSide:row.repsPerSide}:{})}:best;},null);
const better=(a,b)=>!b||a.weight>b.weight||a.weight===b.weight&&a.reps>b.reps;

/** Every named exercise over time with its heaviest set per session and honest records. */
export function exerciseTimeline(entries=[],{today=localDate(),excludeId=null,before=null}={}) {
  const map=new Map();
  const sessions=entries.filter(entry=>isTraining(entry)&&entry.date<=today&&entry.id!==excludeId&&(!before||entry.date<before)&&entry.workout?.exercises?.length).sort(byDate);
  for(const entry of sessions)for(const group of performanceGroups(entry)) {
    if(!group.name)continue;
    const item=map.get(group.key)||{key:group.key,name:group.name,pattern:group.pattern,sessions:[],best:null};
    const best=top(group.rows),record=!best?'':!item.best?'first':best.weight>item.best.weight?'weight':best.weight===item.best.weight&&best.reps>item.best.reps?'reps':'';
    item.sessions.push({date:entry.date,entryId:entry.id,together:entry.together===true,rows:group.rows,top:best,record,sets:group.rows.reduce((n,row)=>n+(row.sets||0),0)});
    if(best&&better(best,item.best))item.best=best;
    item.name=group.name;item.pattern=group.pattern;map.set(group.key,item);
  }
  return [...map.values()].map(item=>({...item,first:item.sessions[0],last:item.sessions.at(-1),records:item.sessions.filter(session=>session.record==='weight'||session.record==='reps').length}))
    .sort((a,b)=>b.last.date.localeCompare(a.last.date)||b.sessions.length-a.sessions.length||a.name.localeCompare(b.name,'cs'));
}

/** Compare a set being written now with everything recorded before that date. */
export function recordFor(previous,rows) {
  const current=top(rows.filter(row=>Number(row.sets)>0).map(row=>({sets:Number(row.sets),reps:Number(row.reps)||0,weight:Number(row.weight)||0})));
  if(!current)return '';
  if(!previous?.best)return 'first';
  return current.weight>previous.best.weight?'weight':current.weight===previous.best.weight&&current.reps>previous.best.reps?'reps':current.weight===previous.last.top?.weight&&current.reps===previous.last.top.reps?'same':'';
}

/** "Same as last time": the latest session of the same kind, or any session when there is none. */
export function lastTemplate(entries=[],{together=true,before=localDate(),excludeId=null}={}) {
  const sessions=entries.filter(entry=>isTraining(entry)&&entry.id!==excludeId&&entry.date<=before&&entry.workout?.exercises?.length).sort(byDate);
  const entry=sessions.filter(item=>(item.together===true)===together).at(-1)||sessions.at(-1);
  return entry?{date:entry.date,together:entry.together===true,groups:sessionGroups(entry).filter(group=>group.name)}:null;
}

/** Saves one strength session. A plain confirmed session of the same day and kind is filled in, never doubled. */
export function saveSession(state,draft,today=localDate()) {
  if(!validKey(draft.date)||draft.date>today)throw new Error('Vyber den tréninku, nejpozději dnes.');
  const together=draft.together===true;
  const rows=[];
  for(const group of draft.groups||[]) {
    const name=String(group.name||'').trim();
    if(!name)continue;
    const known=lookupExercise(name)||state.settings.customExercises?.find(x=>normalizeName(x.name)===normalizeName(name));
    const pattern=known?.pattern||(MOVEMENT_PATTERNS.some(item=>item.id===group.pattern)?group.pattern:patternFor(name,state.entries));
    const exercise=known?{pattern,name,exerciseId:known.id}:{pattern,name};
    for(const row of group.rows||[]) {
      const sets=Number(row.sets),reps=Number(row.reps),weight=Number(row.weight);
      if(sets===0&&reps===0&&weight===0){
        rows.push({...exercise,sets:0,setsUnknown:true});
        continue;
      }
      if(!Number.isInteger(sets)||sets<1||sets>100||!Number.isInteger(reps)||reps<0||reps>10000||!Number.isFinite(weight)||weight<0||weight>1500)throw new Error(`U cviku ${name} zadej série 1–100, opakování a kila.`);
      rows.push({...exercise,sets,reps,...(row.unit==='sec'?{unit:'sec'}:{}),weight:Math.round(weight*100)/100,...(row.repsPerSide!=null?{repsPerSide:row.repsPerSide}:{})});
    }
  }
  let base=draft.id?state.entries.find(entry=>entry.id===draft.id):null;
  if(draft.id&&!base)throw new Error('Trénink se mezitím změnil na jiném zařízení. Otevři ho znovu.');
  if(!base)base=state.entries.find(entry=>isTraining(entry)&&entry.date===draft.date&&(entry.together===true)===together&&!entry.workout?.exercises?.length)||null;
  // Updating one exercise must leave unrelated legacy rows untouched, even
  // if the new catalogue now recognizes their names.
  for(const [index,row] of rows.entries()){
    const original=base?.workout?.exercises?.[index];
    if(original&&['name','sets','reps','weight','repsPerSide'].every(key=>original[key]===row[key]))rows[index]=original;
  }
  const anchor=state.settings.jointTrainingAnchor;
  if(base&&anchor?.entryId===base.id&&(base.date!==draft.date||(base.together===true)!==together))throw new Error('Tento trénink určuje společné pořadí. Datum ani „spolu“ u něj neměň.');
  const energy=draft.energy==null||draft.energy===''?null:Number(draft.energy);
  const input={...(base||{}),id:base?.id||`olda-${draft.date}-${Math.random().toString(36).slice(2,9)}`,type:base?base.type:'strength',date:draft.date,together,
    title:base?.title||(together?'Společný trénink':'Trénink sám'),note:String(draft.note??base?.note??'').trim(),energy,createdAt:base?.createdAt||new Date().toISOString()};
  if(!together&&draft.legendGym!==undefined)input.legendGym=draft.legendGym;
  if(!together&&draft.legendGym&&!base)input.title='Legend Gym';
  for(const flag of ['didMobility','didYtwl']){
    if(draft[flag]!==undefined)input[flag]=draft[flag];
  }
  if(draft.photoId)input.photoId=draft.photoId;
  if(!base){input.duration=0;input.durationUnknown=true;}
  if(rows.length||base?.workout)input.workout={focus:base?.workout?.focus||'unspecified',splitName:base?.workout?.splitName||'',exercises:rows};
  const result=validateEntry(input,today);
  if(!result.valid)throw new Error(result.errors.join(' '));
  return {state:{...state,entries:[...state.entries.filter(entry=>entry.id!==base?.id),result.entry],onboardingComplete:true},entry:result.entry};
}

export const ENERGY=['','Těžké','Slabší','Dobré','Silné','Pecka'];

// --- Olda's own one-tap records ---------------------------------------------------------------

export const PING_CARDIO=Object.freeze([{type:'cycling',label:'Kolo'},{type:'boxing',label:'Box'},{type:'tennis',label:'Tenis'},{type:'cardio',label:'Jiné kardio'}]);
export const isPing=entry=>String(entry?.id||'').startsWith('ping-');
export const plainSession=entry=>!entry.workout?.exercises?.length&&!String(entry.note||'').trim()&&!entry.didMobility&&!entry.didYtwl&&!entry.photoId&&!entry.energy&&!entry.location&&!entry.duration;
const plain=plainSession;

/** A dated record without details, for the last seven days. Training on the meeting day counts as joint. */
export function ping(state,{kind,type='strength',date,together=false,title='',by},today=localDate()) {
  if(!validKey(date)||date>today||date<addDays(today,-6))throw new Error('Pinknout jde dnes nebo za posledních sedm dní.');
  const cardio=kind==='cardio',option=PING_CARDIO.find(item=>item.type===type);
  if(cardio&&!option)throw new Error('Vyber druh kardia.');
  if(!cardio&&kind!=='training')throw new Error('Neznámé pinknutí.');
  const joint=!cardio&&together===true;
  const twin=(state.entries||[]).find(entry=>entry.date===date&&(cardio?entry.type===type&&entry.together!==true:isTraining(entry)&&(entry.together===true)===joint));
  if(twin)return {state,entry:twin,existing:true};
  const input={id:`ping-${date}-${Math.random().toString(36).slice(2,9)}`,type:cardio?type:'strength',date,together:joint,title:cardio?option.label:String(title||'').trim().slice(0,80)||(joint?'Společný trénink':'Trénink sám'),note:'',duration:0,durationUnknown:true,steps:0,distance:0,elevation:0,mood:null,createdAt:new Date().toISOString(),...(by?{by}:{})};
  const result=validateEntry(input,today);
  if(!result.valid)throw new Error(result.errors.join(' '));
  return {state:{...state,entries:[...state.entries,result.entry],onboardingComplete:true},entry:result.entry,existing:false};
}

/** Only a plain ping can be taken back here; anything with exercises or a note is edited in the diary. */
export function unping(state,id) {
  const entry=(state.entries||[]).find(item=>item.id===id);
  if(!entry)return state;
  if(!isPing(entry)||!plain(entry))throw new Error('Tento zápis už má podrobnosti. Uprav ho v Zápisech.');
  if(state.settings.jointTrainingAnchor?.entryId===id)throw new Error('Tento trénink určuje společné pořadí.');
  return {...state,entries:state.entries.filter(item=>item.id!==id),onboardingComplete:true};
}

/** What is already recorded for a day, so the buttons show it instead of doubling it. */
export function dayRecord(state,date) {
  const entries=(state.entries||[]).filter(entry=>entry.date===date);
  const training=entries.filter(isTraining),cardio=entries.filter(entry=>isCardio(entry)&&entry.together!==true);
  return {solo:training.filter(entry=>entry.together!==true),joint:training.filter(entry=>entry.together===true),cardio};
}

/** One-tap records made by one side of the shared diary ('owner' or 'coach'), newest first. */
export function recordsBy(state,by,{since='',today=localDate()}={}) {
  return (state.entries||[]).filter(entry=>entry.by===by&&entry.date<=today&&(!since||entry.date>=since))
    .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))||b.date.localeCompare(a.date));
}
// Keep the entire group, including warm-up sets, when the list is rearranged.
export function moveExercise(groups,from,to) {
  if(![from,to].every(n=>Number.isInteger(n)&&n>=0&&n<groups.length)||from===to)return groups;
  const next=groups.slice();
  next.splice(to,0,...next.splice(from,1));
  return next;
}

// Photos follow every tenth shared session. A solo visit never advances this counter.
export const photoDue=number=>Number.isSafeInteger(number)&&number>0&&number%10===0;

export function jointHighlights(state,today=localDate(),m=meeting(state,today)) {
  const sessions=state.entries.filter(e=>isJointTraining(e)&&e.date<=today).sort(byDate);
  const last=sessions.at(-1),prior=sessions.at(-2);
  const gap=last&&prior?Math.round((day(last.date)-day(prior.date))/86400000):0;
  // Only actual dated records can have an album card, even when the counter starts at an anchor.
  const milestones=sessions.filter(entry=>photoDue(m.ordinals.get(entry.id)))
    .reverse().map(entry=>({entry,number:m.ordinals.get(entry.id)}));
  const milestone=milestones[0]||null;
  const nextPhoto=m.count+10-m.count%10;
  const recent=last&&last.date>=addDays(today,-6);
  return {last,prior,gap,milestones,milestone,nextPhoto,untilPhoto:nextPhoto-m.count,
    returning:!!(recent&&gap>=21),celebrate:!!(recent&&last===milestone?.entry)};
}

// One row per exercise in the most recent session with details, compared to its last measured set.
export function sessionProgress(entries,today=localDate()) {
  const items=exerciseTimeline(entries,{today});
  const latest=entries.filter(e=>isTraining(e)&&e.date<=today&&e.workout?.exercises?.length).sort(byDate).at(-1);
  if(!latest)return null;
  const rows=performanceGroups(latest).map(group=>{
    const item=items.find(i=>i.key===group.key);
    if(!item)return null;
    const before=item.sessions.slice(0,-1).reverse().find(s=>s.top);
    return {name:item.name,now:item.last,previous:before||null};
  }).filter(Boolean);
  return {date:latest.date,together:!!latest.together,rows};
}
