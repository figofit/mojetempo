// The bridge has a small shared vocabulary. Never spread a source record into
// the other app: titles, private notes, photos, locations and plans stay local.
import {validateEntry,jointTrainingHistory} from '../domain.mjs';
import {LEGEND,JOINT} from './legend-link.mjs';
import {legendPlace,lookupExercise,timedExercise,fold} from '../exercise-index.mjs';
import {PROGRAMS} from '../program.mjs';

const sides=new Set(['bulgarian-squat','split-squat','reverse-lunge','forward-lunge','step-up','cossack-squat','single-leg-rdl',
  'single-leg-press','standing-leg-curl','single-leg-extension','dumbbell-row','one-cable-row','one-pulldown','iso-chest-press',
  'db-snatch','side-plank','suitcase-carry','pallof-press','woodchop','cable-woodchop','rotary-torso','turkish-get-up',
  'kb-around-body','side-bend']);
const number=n=>Number(String(n||0).replace(',','.'));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const eligible=(date,since,today)=>date>=since&&date<=today;
const ensure=ok=>{if(!ok)throw new RangeError('Výkon vyžaduje ruční kontrolu.');};
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))).slice(0,16).map(n=>n.toString(16).padStart(2,'0')).join('');

// Only needed if a first-ever Síla visit comes from the coached diary.
function initialState(today){
  const plans=PROGRAMS.map(p=>({id:p.id,name:p.name,frequency:p.freq,days:p.days.map(d=>({id:d.key,name:d.name,
    items:d.slots.map(s=>({ex:s.exercise,target:s.reps}))}))}));
  plans.push({id:'ppl',name:'Push / pull / legs',frequency:'Střídání tří tréninků',days:[
    ['push','Push · tlaky',['bench-press','incline-machine','db-lateral','triceps-pushdown']],
    ['pull','Pull · tahy',['lat-pulldown','seated-row-machine','reverse-pec-deck','biceps-curl']],
    ['legs','Legs · nohy',['leg-press','romanian-deadlift','seated-leg-curl','standing-calf']]
  ].map(([id,name,ids])=>({id,name,items:ids.map((ex,i)=>({ex,target:['6–10','8–12','10–15','10–15'][i]}))}))});
  return {version:1,active:null,plans:plans.map(p=>({...p,mode:'rotate',since:today,week:[0,2,4]})),custom:[],stars:[],later:[],sessions:[],draft:null};
}

// Canonical working sets, in order. Síla counts repetitions or seconds per side.
// Olda records a total. A confirmed visit may legitimately contain no exercises.
function activity(date,minutes,mobility,ytwl){
  return {date,minutes:Number(minutes||0),mobility:!!mobility,ytwl:!!ytwl,rows:[]};
}
function append(data,ex,name,sec,count,qty,kg){
  const known=lookupExercise(name,ex);
  const title=known?.name||name.trim();
  ensure(title&&title.length<=120&&Number.isInteger(count)&&count>=0&&count<=100&&
    Number.isInteger(qty)&&qty>=0&&qty<=10000&&Number.isFinite(kg)&&kg>=0&&kg<=1500);
  const key=known?.id||title;
  const last=data.rows.at(-1);
  if(last&&last.key===key&&last.sec===sec&&last.qty===qty&&last.kg===kg&&last.count+count<=100)last.count+=count;
  else data.rows.push({key,name:title,sec,count,qty,kg});
}
function fromDiary(e){
  const data=activity(e.date,e.duration,e.didMobility,e.didYtwl);
  for(const r of e.workout?.exercises||[]){
    append(data,r.exerciseId,r.name,r.unit==='sec'||timedExercise(r.name),r.sets,r.reps||0,r.weight||0);
  }
  return data;
}
function fromStrength(v){
  const data=activity(v.date,v.duration,v.mobility,v.ytwl);
  for(const r of v.rows){
    if(!r.sets.length)append(data,r.ex,r.name,r.unit==='sec',0,0,0);
    for(const s of r.sets){
      if(s.warm||s.suggested)continue;
      append(data,r.ex,r.name,r.unit==='sec',1,number(s.qty)*(sides.has(r.ex)?2:1),number(s.kg));
    }
  }
  return data;
}

function intoDiary(data,prior,id,today){
  const exercises=data.rows.map(r=>{
    const ex=lookupExercise(r.name);
    const out={name:r.name,pattern:ex?.pattern||'other',sets:r.count};
    if(ex)out.exerciseId=ex.id;
    if(r.sec)out.unit='sec';
    if(!r.count)out.setsUnknown=true;
    else {
      out.reps=r.qty;out.weight=r.kg;
      if(r.qty&&sides.has(ex?.id))out.repsPerSide=r.qty/2;
    }
    return out;
  });
  const result={...(prior||{id,title:'Legend Gym',type:'strength',together:false,by:'owner',note:'',createdAt:new Date().toISOString()}),
    date:data.date,legendGym:true,duration:data.minutes,didMobility:data.mobility,didYtwl:data.ytwl};
  if(data.minutes)delete result.durationUnknown;else result.durationUnknown=true;
  if(exercises.length||prior?.workout)result.workout={...(prior?.workout||{focus:'unspecified',splitName:''}),exercises};
  const checked=validateEntry(result,today);
  ensure(checked.valid);
  return checked.entry;
}

function intoStrength(data,prior,id,custom,jointName=''){
  const label=jointName?{name:jointName}:{name:'Trénink v Legendu',place:'Legend Gym'};
  const out={...(prior||{id,...label,created:new Date().toISOString(),note:'',plan:'',day:'',rows:[]}),
    date:data.date,mobility:data.mobility,ytwl:data.ytwl};
  if(data.minutes)out.duration=String(data.minutes);else delete out.duration;
  if(prior&&same(fromStrength(prior).rows,data.rows))return out;
  const rows=[],available=[...(prior?.rows||[])];
  for(const r of data.rows){
    let ex=lookupExercise(r.name)||custom.find(e=>fold(e.name)===fold(r.name));
    if(!ex){
      ensure(r.name.length<=100&&custom.length<1000);
      ex={id:crypto.randomUUID(),name:r.name,part:'Celé tělo',pattern:'other',equipment:['free'],unit:r.sec?'sec':'rep',load:'kg'};
      custom.push(ex);
    }
    const qty=r.qty/(sides.has(ex.id)?2:1);
    ensure(Number.isInteger(qty));
    let row=rows.at(-1);
    if(!row||row.ex!==ex.id||row.sets.length+r.count>100){
      const index=available.findIndex(x=>x.ex===ex.id);
      const old=index<0?null:available.splice(index,1)[0];
      const load=ex.load||(['assisted-pull-up','assisted-dip'].includes(ex.id)?'assist':ex.equipment.includes('bw')?'body':'kg');
      row={...(old||{id:crypto.randomUUID(),ex:ex.id,name:r.name,unit:r.sec?'sec':'rep',load,machine:'',target:''}),sets:[],priorSets:old?.sets||[]};
      rows.push(row);
    }
    for(let i=0;i<r.count;i++){
      const kg=r.kg?String(r.kg):'';
      ensure(kg.length<=12);
      row.sets.push({qty:qty?String(qty):'',kg,rir:'',warm:false,...(!qty&&!kg?{logged:true}:{})});
    }
  }
  // An edit to the totals must not erase a warm-up, RIR, or machine annotations.
  ensure(rows.length<=100&&available.every(r=>!r.summary&&!r.machine&&!r.sets.some(s=>s.warm||s.rir)));
  for(const row of rows){
    const working=row.sets,sets=[];
    let i=0;
    for(const set of row.priorSets){
      if(set.warm){sets.push(set);continue;}
      if(i<working.length)sets.push({...set,...working[i++],rir:set.rir});
      else ensure(!set.rir);
    }
    row.sets=sets.concat(working.slice(i));delete row.priorSets;
    ensure(row.sets.length<=100);
  }
  out.rows=rows;
  ensure(same(fromStrength(out),data));
  return out;
}

// IDs stay paired across corrections. A same-day match is only made when the
// performance is identical or one side is still just attendance. A deletion
// never deletes the other copy or causes a later silent re-import.
export async function planLegend(diary,strength,link,today){
  const state=strength||initialState(today);
  if(state.version!==1||!Array.isArray(state.sessions)||!Array.isArray(state.custom))throw new Error('Unsupported strength diary');
  const entries=new Map(diary.entries.map(e=>[e.id,e])),visits=new Map(state.sessions.map(v=>[v.id,v]));
  const modes=link.enabled??LEGEND;
  const own=e=>(modes&LEGEND)&&e&&e.type==='strength'&&!e.together&&(e.legendGym??legendPlace(e.title))&&eligible(e.date,link.since,today);
  const gym=v=>(modes&LEGEND)&&v&&!v.id.startsWith('joint-')&&legendPlace(v.place)&&eligible(v.date,link.since,today);
  const pairs=JSON.parse(link.pairs),usedA=new Set(pairs.map(p=>p.a)),usedB=new Set(pairs.map(p=>p.b));
  let diaryChanged=false,strengthChanged=false,problems=0,custom=[...state.custom];
  async function pair(e,v,previous){
    try{
      const a=e&&fromDiary(e),b=v&&fromStrength(v);
      const item=previous||{a:e?.id||'legend-'+await hash(v.id),b:v?.id||'legend-'+await hash(e.id)};
      if(!e)ensure(!entries.has(item.a)&&entries.size<10000);
      if(!v)ensure(!visits.has(item.b)&&visits.size<12000);
      let value=a||b;
      if(a&&b&&!same(a,b)){
        if(previous){
          const aSame=previous.last===await hash(a),bSame=previous.last===await hash(b);
          ensure(aSame!==bSame);
          value=aSame?b:a;
        }else{
          ensure(!a.rows.length||!b.rows.length||same(a.rows,b.rows));
          ensure(!a.minutes||!b.minutes||a.minutes===b.minutes);
          value={...a,rows:a.rows.length?a.rows:b.rows,minutes:a.minutes||b.minutes,mobility:a.mobility||b.mobility,ytwl:a.ytwl||b.ytwl};
        }
      }
      const nextCustom=[...custom];
      const nextA=same(value,a)?e:intoDiary(value,e,item.a,today);
      const nextB=same(value,b)?v:intoStrength(value,v,item.b,nextCustom);
      ensure(same(fromDiary(nextA),value));
      item.last=await hash(value);
      if(!v&&!value.rows.length)item.placeholder=await hash(nextB);
      else if(value.rows.length||item.placeholder&&item.placeholder!==await hash(nextB))delete item.placeholder;
      if(!previous)pairs.push(item);
      if(nextA!==e){entries.set(item.a,nextA);diaryChanged=true;}
      if(nextB!==v){visits.set(item.b,nextB);custom=nextCustom;strengthChanged=true;}
      return true;
    }catch(error){if(!(error instanceof RangeError))throw error;problems++;return false;}
  }
  // Coached visits are published from the shared diary only. Never infer a
  // joint workout from a weekday, create missing history or pair by date alone.
  if(modes&JOINT){
    const history=jointTrainingHistory(diary.entries,diary.settings,new Date(today+'T12:00:00Z'));
    const assigned=new Map(pairs.filter(p=>p.joint).map(p=>[p.a,p]));
    for(const entry of diary.entries){
      const ordinal=history.ordinals.get(entry.id);
      if(!ordinal||entry.together!==true||!['strength','home'].includes(entry.type)||!entry.workout?.exercises?.length)continue;
      try{
        const prior=assigned.get(entry.id);
        if(prior?.manual)continue;
        const id=prior?.b||'joint-'+await hash(entry.id);
        const visit=visits.get(id);
        if(prior&&!visit)continue; // respect a deletion in Síla
        if(!prior&&usedA.has(entry.id))continue;
        const data=fromDiary(entry),fingerprint=await hash(data);
        const title=`S Michalem #${ordinal}`;
        if(visit){
          const remote=await hash(fromStrength(visit));
          // Never overwrite a separate correction from the owner.
          if(remote!==fingerprint&&remote!==prior?.last){problems++;continue;}
        }else{
          ensure(visits.size<12000);
          // A manually recorded equivalent on this date must not count twice.
          const existing=state.sessions.find(v=>v.date===entry.date&&!legendPlace(v.place)&&!usedB.has(v.id)&&!v.id.startsWith('joint-')&&
            v.rows.length&&same(fromStrength(v).rows,data.rows));
          if(existing){pairs.push({a:entry.id,b:existing.id,joint:true,manual:true,last:fingerprint});usedB.add(existing.id);continue;}
        }
        if(!visit||!same(fromStrength(visit),data)){
          const nextCustom=[...custom];
          const next=intoStrength(data,visit,id,nextCustom,title);
          visits.set(id,next);custom=nextCustom;strengthChanged=true;
        }
        const item=prior||{a:entry.id,b:id,joint:true};
        item.last=fingerprint;
        if(!prior)pairs.push(item);
        usedB.add(id);
      }catch(error){if(!(error instanceof RangeError))throw error;problems++;}
    }
  }
  for(const item of pairs){
    if(item.joint)continue;
    const e=entries.get(item.a),v=visits.get(item.b);
    if(!own(e)||!gym(v))continue;
    // A one-tap check-in may already be visible in Síla when the owner logs
    // the real workout from scratch. Retire only our own untouched placeholder.
    if(item.placeholder&&item.placeholder===await hash(v)&&!e.workout?.exercises?.length&&e.date===v.date){
      const recorded=state.sessions.filter(x=>gym(x)&&x.date===v.date&&!usedB.has(x.id)&&x.rows.length);
      const onlyTick=diary.entries.filter(x=>own(x)&&x.date===v.date).length===1;
      if(onlyTick&&recorded.length===1){
        const replacement=recorded[0];
        if(await pair(e,replacement,item)){
          visits.delete(v.id);strengthChanged=true;
          item.b=replacement.id;delete item.placeholder;usedB.add(replacement.id);
        }else usedB.add(replacement.id);
        continue;
      }
    }
    await pair(e,v,item);
  }
  const left=diary.entries.filter(e=>own(e)&&!usedA.has(e.id));
  const right=state.sessions.filter(v=>gym(v)&&!usedB.has(v.id));
  for(const date of new Set([...left,...right].map(x=>x.date))){
    const a=left.filter(x=>x.date===date),b=right.filter(x=>x.date===date);
    if(a.length&&b.length){
      if(a.length===1&&b.length===1)await pair(a[0],b[0]);
      else problems++;
    }else{
      for(const entry of a)await pair(entry,null);
      for(const visit of b)await pair(null,visit);
    }
  }
  return {diary:diaryChanged?{...diary,entries:[...entries.values()]}:null,
    strength:strengthChanged?{...state,custom,sessions:[...visits.values()]}:null,pairs:JSON.stringify(pairs),problems};
}
