import {canReadDigi,registerDigi} from './digi.mjs';
import {legendCard,legendActions} from './legend.mjs';
import {pickerField,bindPicker} from './picker.mjs';
import {splitKind,sideText,timedExercise,legendPlace,lookupExercise,exerciseOptions,searchExercises} from './exercise-index.mjs';
import {bindReorder} from './reorder.mjs';
import {journeyHero,progressPanel,privateWelcome,milestoneCard,photoChronicle,photoField,photoReminder,sessionChecks,soloOptions} from './journey.mjs';
import {moveExercise,plainSession,jointHighlights,photoDue,sessionProgress} from './week-log.mjs';
import {personalSettings} from './personal.mjs';
import {localDate,isTraining} from './domain.mjs';
import {weekGoal,weekSummary,seasonWeeks,seasonTotals,pendingWeeks,answerWeek,setCoachNote,setWeekGoal,meeting,exerciseTimeline,recordFor,lastTemplate,saveSession,sessionGroups,patternFor,mondayOf,addDays,normalizeName,ENERGY,PING_CARDIO,ping,unping,dayRecord,isPing,setMeetingTime,meetingCalendar,recordsBy} from './week-log.mjs';
import {trainingRoutineWeek,answerTraining} from './training-routine.mjs';
import {FIRST_WONDER,realm,raisesWonder,roman,medievalValue,hasColor} from './realm.mjs';
import {habitDefinitions,habitSettings,toggleHabit} from './habits.mjs';
import {AREAS,OWNERS,addQuest,updateQuest,removeQuest,quickRequest,questLists,addLog,removeLog,lastLogByArea,saveLink,removeLink,setGreeting,greetingFor,reviewYear,digitalWork,addCollabNote,removeCollabNote,yearReview} from './collab.mjs';
import {memberHome,deskLink,editableSolo,answerAttendance} from './member.mjs';
let memberDay=null;
const original=window.OldaOriginal;
// Presentation is deployment-owned. The public source contains only a template.
let presentationRequested=false;
async function loadPresentation(){
  if(presentationRequested)return;
  presentationRequested=true;
  try {
    const response=await fetch('/api/presentation',{cache:'no-store',signal:AbortSignal.timeout(4000)});
    if(response.ok&&api.getAccount().diary){
      const {profile}=await response.json();
      Object.assign(original.profile,profile);
      if(!document.querySelector('dialog[open]'))api.render();
    }
  }catch{presentationRequested=false;}
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Old links keep working; the five tabs are Středa, Týdny, Cviky, Spolu and Více.
const routes={home:'overview',streda:'overview',tyden:'overview',train:'lifts',cviky:'lifts',vahy:'lifts',zapisy:'diary',habits:'modules',progress:'stats',pokrok:'stats',tydny:'stats',spolu:'together',questy:'together',rok:'stats',kronika:'chronicle',vice:'more',settings:'settings',plan:'plan'};
const DAY_SHORT=['Po','Út','St','Čt','Pá','So','Ne'];
const DAY_NAME=['pondělí','úterý','středa','čtvrtek','pátek','sobota','neděle'];
const DAY_ON=['v pondělí','v úterý','ve středu','ve čtvrtek','v pátek','v sobotu','v neděli'];
const DAY_EVERY=['každé pondělí','každé úterý','každou středu','každý čtvrtek','každý pátek','každou sobotu','každou neděli'];
// The joint session is on Wednesday mornings; a time saved in the routine overrides this default.
const MEET_DEFAULT='08:00';
const meetTime=m=>m.time||MEET_DEFAULT,clock=time=>time.replace(/^0(?=\d)/,'');
// Olda owns the diary, Michal is the linked coach. One-tap records remember who made them.
const who=account=>account?.diary?.mode==='coach'?'coach':'owner';
const plainEntry=plainSession;

// --- Středověk: the default look; the classic one can be chosen per device ----------------------
// The regular stylesheets are re-read once and every colour is mapped by realm.mjs into one extra
// sheet; flow.css adds the serif type, frames and the castle. Nothing is stored in the diary.
// The styles are inlined in index.html and this module runs after them, so the first load maps all.
const SKIN_KEY='olda-skin',THEME=document.querySelector('meta[name="theme-color"]')?.getAttribute('content')||'#161914';
const medieval=()=>document.body.classList.contains('skin-medieval');
const say=(plain,old)=>medieval()?old:plain;
let skinSheet=null;
const COLOR_PROP=/^(color|background-(color|image)|border-(top|right|bottom|left)-color|outline-color|box-shadow|text-shadow|fill|stroke|text-decoration-color|caret-color|accent-color)$/;
function buildSkinSheet() {
  const out=[];
  const walk=(rules,into)=>{for(const rule of rules){
    if(rule instanceof CSSStyleRule){
      if(rule.selectorText.includes('skin-medieval'))continue;
      // Every colour declaration is repeated, mapped or not, so later rules still beat earlier ones.
      const decl=[];
      for(let i=0;i<rule.style.length;i++){
        const prop=rule.style.item(i),value=rule.style.getPropertyValue(prop);
        if(prop.startsWith('--')?!hasColor(value):!COLOR_PROP.test(prop))continue;
        decl.push(`${prop}:${hasColor(value)?medievalValue(value):value}${rule.style.getPropertyPriority(prop)?' !important':''}`);
      }
      if(decl.length)into.push(`${rule.selectorText}{${decl.join(';')}}`);
    } else if(rule instanceof CSSMediaRule||rule instanceof CSSSupportsRule){
      const inner=[];walk(rule.cssRules,inner);
      if(inner.length)into.push(`@${rule instanceof CSSMediaRule?'media':'supports'} ${rule.conditionText}{${inner.join('')}}`);
    }
  }};
  for(const sheet of document.styleSheets){if(sheet.ownerNode?.id==='olda-skin-map')continue;try{walk(sheet.cssRules,out);}catch{}}
  const style=document.createElement('style');style.id='olda-skin-map';style.textContent=out.join('\n');document.head.append(style);
  return style;
}
function applySkin(on) {
  document.body.classList.toggle('skin-medieval',on);
  if(on&&!skinSheet)skinSheet=buildSkinSheet();
  if(skinSheet)skinSheet.media=on?'all':'not all';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',on?'#17110b':THEME);
}
const skinChoice=()=>{try{return localStorage.getItem(SKIN_KEY);}catch{return null;}};
if(skinChoice()!=='classic')applySkin(true);
const glyph=path=>`<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const GLYPH={
  crown:glyph('<path d="M3 18h18M4 18 3 7l5 4 4-7 4 7 5-4-1 11"/>'),
  sword:glyph('<path d="M20 4 9.5 14.5M15 4h5v5M6.5 12.5l5 5M8.5 15.5 4 20"/>'),
  shield:glyph('<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="M12 3v18"/>'),
  scroll:glyph('<path d="M7 4h11a2 2 0 0 1 2 2v1h-4M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7M7 4a2 2 0 0 1 2 2v12M12 10h4M12 14h4"/>'),
};
const weekdayOf=date=>(new Date(date+'T12:00:00').getDay()+6)%7;
const stamp=date=>`${Number(date.slice(8,10))}. ${Number(date.slice(5,7))}.`;
const range=(start,end)=>start.slice(5,7)===end.slice(5,7)?`${Number(start.slice(8,10))}.–${stamp(end)}`:`${stamp(start)} – ${stamp(end)}`;
const word=(n,one,few,many)=>n===1?one:n>=2&&n<=4?few:many;
const num=value=>String(Math.round(Number(value)*100)/100).replace('.',',');
const kg=weight=>weight?`${num(weight)} kg`:'vlastní váha';
const rowText=row=>!row.sets||(!row.weight&&!row.reps)?'Bez zapsané váhy a opakování':
  `${row.sets}${row.reps?' × '+row.reps+(row.unit==='sec'?' s':''):' sér.'}${row.weight?' · '+num(row.weight)+' kg':''}${row.repsPerSide?' · '+sideText(row.repsPerSide):''}`;
const bestText=top=>top?kg(top.weight)+(top.reps?' × '+top.reps+(top.unit==='sec'?' s':''):''):'';
let offerId=null;

let api=null,openWeek=null,askWeek=null,pingWeek=0,pingDay=null,seenBefore=null;

// --- Small pieces --------------------------------------------------------------------------

function weekRing(week) {
  const n=Math.max(week.target,week.total,1),size=120,r=48,c=2*Math.PI*r,seg=c/n,gap=n>1?7:0;
  const parts=Array.from({length:n},(_,i)=>`<circle class="olda-ring-seg ${i<week.joint?'is-joint':i<week.total?'is-solo':'is-empty'}" r="${r}" cx="60" cy="60" stroke-dasharray="${(seg-gap).toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-i*seg).toFixed(2)}"/>`).join('');
  return `<div class="olda-ring" role="img" aria-label="Tento týden ${week.total} z ${week.target}: ${week.joint} s Michalem, ${week.solo} sám"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><g transform="rotate(-90 60 60)">${parts}</g></svg><span><b>${week.approx&&week.solo>week.soloDated?'≈':''}${week.total}</b><small>z ${week.target}</small></span></div>`;
}

function dots(week) {
  const n=Math.max(week.target,week.total);
  const list=Array.from({length:n},(_,i)=>`<i class="${i<week.joint?'is-joint':i<week.total?'is-solo':'is-empty'}"></i>`).join('');
  const cardio=week.cardio?`<i class="is-cardio" title="Kardio ${week.cardio}×"></i>${week.cardio>1?`<small>${week.cardio}</small>`:''}`:'';
  return `<span class="olda-dots" aria-label="${week.joint} s Michalem, ${week.solo} sám, kardio ${week.cardio}">${list}${cardio}</span>`;
}

function weekState(week) {
  if(week.future)return '<span class="olda-state is-next">Teprve přijde</span>';
  if(week.status==='sick')return '<span class="olda-state is-sick">Nemoc</span>';
  if(week.status==='rest')return '<span class="olda-state">Pauza</span>';
  if(week.met)return `<span class="olda-state is-yes">${week.total}× ✓</span>`;
  if(week.current)return '<span class="olda-state is-next">Běží</span>';
  if(!week.known)return '<span class="olda-state">Nevyplněno</span>';
  return `<span class="olda-state">${week.approx?'≈ ':''}${week.total}×</span>`;
}

function tally(week,ctx,{title=true}={}) {
  const r=week.report||{};
  const chip=(field,value,label,on,extra='')=>`<button type="button" class="olda-chip-btn ${on?'is-on':''}" data-action="olda-week" data-week="${week.start}" data-field="${field}" data-value="${value}" aria-pressed="${on}" ${extra}>${label}</button>`;
  const counter=(field,max,dated)=>Array.from({length:max+1},(_,n)=>chip(field,n,n===max?n+'+':String(n),(r[field]??null)===n||r[field]==null&&dated>0&&dated===n,n<dated?`disabled title="Už je zapsáno ${dated}× s datem"`:'')).join('');
  const facts=[week.joint?`s Michalem ${week.joint}×`:'',week.soloDated?`sám zapsáno ${week.soloDated}×`:'',week.cardioDated?`kardio zapsáno ${week.cardioDated}×`:''].filter(Boolean).join(' · ');
  if(!ctx.canWrite)return `<div class="olda-tally is-read">${title?`<h3>Týden ${range(week.start,week.end)}</h3>`:''}<p>${week.status==='sick'?'Nemoc. ':''}S Michalem ${week.joint}× · sám ${week.approx?'≈':''}${week.solo}× · kardio ${week.cardio}×</p>${week.said?`<p class="olda-said">„${esc(week.said)}“</p>`:''}</div>`;
  return `<div class="olda-tally">${title?`<h3>Týden ${range(week.start,week.end)}${week.current?' · tento týden':''}</h3>`:''}${facts?`<p class="olda-hint">Zapsané: ${facts}.</p>`:''}
    <div class="olda-tally-row"><span>Sám</span><div>${counter('solo',5,week.soloDated)}</div></div>
    <div class="olda-tally-row"><span>Kardio</span><div>${counter('cardio',3,week.cardioDated)}</div></div>
    <div class="olda-tally-row"><span>Navíc</span><div>${chip('status','sick','Nemoc',week.status==='sick')}${chip('status','rest','Pauza',week.status==='rest')}${chip('approx','1','≈ přesně neví',week.approx)}</div></div>
    <label class="olda-said-field">Co říkal Olda<input data-olda-said="${week.start}" maxlength="500" value="${esc(week.said)}" placeholder="Např. byl 2× v Legendu, jednou jen kolo"></label></div>`;
}

function spark(values,{w=160,h=40}={}) {
  if(values.length<2)return '';
  const max=Math.max(...values),min=Math.min(...values),span=max-min||1;
  const points=values.map((v,i)=>[i*(w-8)/(values.length-1)+4,h-6-(v-min)/span*(h-12)]);
  return `<svg class="olda-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${points.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')}"/><circle cx="${points.at(-1)[0].toFixed(1)}" cy="${points.at(-1)[1].toFixed(1)}" r="3.5"/></svg>`;
}

function letter(profile) {
  return `<button class="olda-letter" popovertarget="olda-letter-sheet"><span class="olda-seal">40</span><span><strong>Vzkaz k narozeninám</strong><small>${esc(profile.signature)} · otevřeš kdykoliv</small></span></button><div id="olda-letter-sheet" class="olda-sheet" popover><p class="eyebrow">OLDA 4.0</p><h2>Vzkaz k narozeninám</h2><p class="olda-letter-body">${esc(profile.dedication)}</p><p class="signature">${esc(profile.signature)}</p><button class="button secondary" popovertarget="olda-letter-sheet" popovertargetaction="hide">Zavřít</button></div>`;
}

const profileOf=state=>{
  const profile={...original.profile,...(personalSettings(state.settings).personalProfile||{})};
  // The offline template starts with a generic greeting until the private profile arrives.
  if(!profile.salutation||profile.salutation==='Ahoj')profile.salutation='Oldo';
  return profile;
};
const lockNote=ctx=>ctx.member||ctx.canWrite?'':`<p class="olda-readnote">${ctx.icon('shield')}<span>${ctx.signedIn?'Zápis odemkneš tlačítkem <b>Jen čtení</b> nahoře.':'Zapisujeme spolu s Michalem. Pro zápis se přihlas tlačítkem nahoře.'}</span></p>`;

function sessionCard(entry,state,ctx,m,records) {
  const groups=sessionGroups(entry).filter(group=>group.name),ordinal=entry.together?m.ordinals.get(entry.id):null;
  const tag=entry.together?`<span class="olda-tag is-joint">Spolu${ordinal?' #'+ordinal:''}</span>`:'<span class="olda-tag">Sám</span>';
  const list=groups.length?`<ul class="olda-ex-summary">${groups.map(group=>{const record=records?.get(entry.id+'|'+group.key);return `<li><span>${esc(group.name)}${record?' <b class="olda-star" title="Rekord">★</b>':''}</span><small>${group.rows.map(rowText).join(', ')}</small></li>`;}).join('')}</ul>`:`<p class="olda-hint">Bez zapsaných cviků.${ctx.canWrite?' Můžeš je doplnit.':''}</p>`;
  return `<article class="olda-session-card"><header><span class="olda-when">${DAY_SHORT[weekdayOf(entry.date)]} ${stamp(entry.date)}${entry.date.slice(0,4)!==ctx.today.slice(0,4)?' '+entry.date.slice(0,4):''}</span>${tag}${entry.energy?`<span class="olda-energy-tag">${ENERGY[entry.energy]}</span>`:''}${ctx.canWrite?`<button class="olda-link" data-action="olda-session" data-id="${esc(entry.id)}">${groups.length?'Upravit':'Doplnit cviky'}</button>`:ctx.member&&editableSolo(entry)?`<button class="olda-link" data-action="olda-extra" data-id="${esc(entry.id)}">${groups.length?'Moje cviky':'Doplnit cviky'}</button>`:''}</header>${sessionChecks(entry)}${list}${entry.note?`<p class="olda-said">${esc(entry.note)}</p>`:''}</article>`;
}

function recordIndex(entries,today) {
  const map=new Map();
  for(const item of exerciseTimeline(entries,{today}))for(const session of item.sessions)if(session.record==='weight'||session.record==='reps')map.set(session.entryId+'|'+item.key,session.record);
  return map;
}

// --- Odškrtni týden: Olda's own one-tap records ---------------------------------------------

// Monday, Wednesday and Friday are ticked off as tiles. Olda ticks his own days; Michal ticks
// the joint Wednesday when they meet. Extra days, cardio and habits go to the day picked below.
const byName=entry=>entry?.by==='owner'?'Olda':entry?.by==='coach'?'Michal':'';
const daysFrom=(from,to)=>Math.round((new Date(to+'T12:00:00')-new Date(from+'T12:00:00'))/864e5);
function pingCard(state,account,ctx,m,goal) {
  if(!ctx.signedIn||account.readOnly)return '';
  const today=ctx.today,me=who(account),floor=addDays(today,-6),thisMonday=mondayOf(today),hasLast=addDays(thisMonday,-1)>=floor;
  if(!hasLast)pingWeek=0;
  const start=pingWeek?addDays(thisMonday,-7):thisMonday,end=addDays(start,6),open=day=>day<=today&&day>=floor;
  const date=pingDate(today);
  const rec=dayRecord(state,date),week=weekSummary(state,start,today,goal),routine=trainingRoutineWeek(state,new Date(start+'T12:00:00'),today);
  const slotAttrs=slot=>`data-slot="${esc(slot.id)}" data-date="${slot.date}"`;
  const tiles=routine.slots.map(slot=>{
    const joint=slot.together,mine=!joint||me==='coach',entry=slot.entry;
    const head=`<span class="olda-plan-day"><b>${DAY_SHORT[slot.weekday]} ${stamp(slot.date)}</b>${joint?`<i>${clock(meetTime(m))}</i>`:''}</span><small>${esc(joint?'s Michalem':slot.label)}</small>`;
    let body,kind;
    if(slot.status==='done'){
      kind='done';
      const undo=mine&&entry&&plainEntry(entry)&&(isPing(entry)||entry.id===`${slot.id}-${slot.date}`);
      body=`<span class="olda-plan-state">${ctx.icon('check')}${joint?`Spolu${slot.jointOrdinal?' #'+slot.jointOrdinal:''}`:'Byl'}${byName(entry)?` · ${byName(entry)}`:''}</span>${undo?`<button type="button" class="olda-link" data-action="olda-plan-undo" data-id="${esc(entry.id)}" ${slotAttrs(slot)}>Zpět</button>`:''}`;
      if(!joint&&entry&&!entry.workout?.exercises?.length&&entry.id!==offerId){
        body+=`<button type="button" class="olda-link" data-action="olda-extra" data-id="${esc(entry.id)}">Doplnit cviky</button>`;
      }
    } else if(slot.status==='missed'){
      kind='missed';
      body=`<span class="olda-plan-state">✗ ${joint?'Nesešli jsme se':'Nebyl'}</span>${mine?`<button type="button" class="olda-link" data-action="olda-plan" data-answer="reset" ${slotAttrs(slot)}>Zpět</button>`:''}`;
    } else if(slot.future){
      kind='ahead';const n=daysFrom(today,slot.date);
      body=`<span class="olda-plan-state">${n===1?'zítra':`za ${n} ${word(n,'den','dny','dní')}`}</span>`;
    } else if(slot.date<floor){
      kind='ahead';body=`<span class="olda-plan-state">${week.report?'v součtu týdne':'nevyplněno'}</span>`;
    } else if(!mine){
      kind='wait';body='<span class="olda-plan-state">odškrtne Michal</span>';
    } else {
      kind='open';
      body=`<button type="button" class="olda-tick" data-action="olda-plan" data-answer="yes" ${slotAttrs(slot)}>${ctx.icon('check')}${joint?'Byli jsme':'Byl jsem'}</button><button type="button" class="olda-link olda-tick-no" data-action="olda-plan" data-answer="no" ${slotAttrs(slot)}>${joint?'Nesešli jsme se':'Nebyl'}</button>`;
    }
    return `<div class="olda-plan-tile is-${kind}${joint?' is-joint':''}">${head}${body}</div>`;
  }).join('');
  const seg=hasLast?`<div class="olda-seg" role="group" aria-label="Týden"><button type="button" data-action="olda-ping-week" data-week="0" aria-pressed="${!pingWeek}">Tento týden</button><button type="button" data-action="olda-ping-week" data-week="1" aria-pressed="${!!pingWeek}">Minulý týden</button></div>`:'';
  const chips=Array.from({length:7},(_,i)=>{const day=addDays(start,i),ok=open(day);return `<button type="button" class="olda-day-chip" data-action="olda-ping-day" data-date="${day}" aria-pressed="${day===date}"${ok?'':' disabled'}><b>${DAY_SHORT[i]}</b><small>${Number(day.slice(8,10))}.</small></button>`;}).join('');
  const routineDay=routine.slots.some(slot=>slot.date===date),extra=rec.solo.find(entry=>isPing(entry)&&plainEntry(entry));
  const addLater=!routineDay&&rec.solo.find(e=>e.id!==offerId&&!e.workout?.exercises?.length);
  const extraLink=addLater?`<button type="button" class="olda-link" data-action="olda-extra" data-id="${esc(addLater.id)}">Doplnit cviky</button>`:'';
  const trainingChip=routineDay?'':rec.solo.length?`<button type="button" class="olda-chip-btn is-on" ${extra?`data-action="olda-unping" data-id="${esc(extra.id)}"`:'data-action="olda-ping-locked"'} aria-pressed="true">✓ Trénoval</button>`:'<button type="button" class="olda-chip-btn" data-action="olda-ping" data-kind="training" data-together="false" aria-pressed="false">Trénoval jsem</button>';
  const cardio=PING_CARDIO.map(option=>{const on=rec.cardio.some(entry=>entry.type===option.type);return `<button type="button" class="olda-chip-btn ${on?'is-on':''}" data-action="olda-ping-cardio" data-type="${option.type}" aria-pressed="${on}">${on?'✓ ':''}${option.label}</button>`;}).join('');
  const {habits,habitChecks}=habitSettings(state.settings,today);
  const defs=habitDefinitions(state.settings).filter(habit=>habits.includes(habit.id)&&!habit.archived),checked=new Set(habitChecks.filter(check=>check.date===date).map(check=>check.habitId));
  const habitRow=defs.length?`<div class="olda-ping-row"><span class="olda-ping-label">Návyky ${checked.size}/${defs.length}</span><div class="olda-ping-chips">${defs.map(habit=>`<button type="button" class="olda-chip-btn ${checked.has(habit.id)?'is-on':''}" data-action="olda-ping-habit" data-habit-id="${esc(habit.id)}" aria-pressed="${checked.has(habit.id)}">${checked.has(habit.id)?'✓ ':''}${esc(habit.label)}</button>`).join('')}</div></div>`:ctx.canWrite?'<p class="olda-hint">Denní návyky zapneš ve Více → Návyky a moduly. Pak je tady Olda odškrtne jedním klepnutím.</p>':'';
  const dayName=date===today?'dnes':date===addDays(today,-1)?'včera':DAY_ON[weekdayOf(date)];
  const eyebrow=pingWeek?`MINULÝ TÝDEN · ${week.total} Z ${week.target}${week.met?' ★':''}`:week.met?say('★ QUEST TÝDNE SPLNĚN','★ TÝDENNÍ VÝPRAVA SPLNĚNA'):`${say('QUEST TÝDNE','TÝDENNÍ VÝPRAVA')} · ${week.total} Z ${week.target}`;
  // Medieval nod: a routine day that has passed without an answer.
  const idleSlot=medieval()&&me==='owner'?routine.slots.find(slot=>slot.status==='pending'&&!slot.future&&slot.date<today&&slot.date>=floor&&!slot.together):null;
  const idle=idleSlot?`<p class="olda-idle">⚑ <span><b>Byl jsi v posilovně?</b> ${DAY_SHORT[idleSlot.weekday]} ${stamp(idleSlot.date)} stačí odškrtnout.</span></p>`:'';
  const offered=state.entries.find(e=>e.id===offerId&&!e.together&&isTraining(e)&&!e.workout?.exercises?.length);
  const template=offered&&lastTemplate(state.entries,{together:false,before:offered.date,excludeId:offered.id});
  const hint=me==='coach'?'Olda si své dny odškrtává sám. Ty tu odškrtneš středu a cokoli, co ti řekl.':'Odškrtni, co jsi stihl. Michal to uvidí, jakmile otevře appku. Středu odškrtne on.';
  return `<section class="olda-card olda-ping ${week.met?'is-met':''}" aria-label="Odškrtni týden"><div class="olda-card-head"><div><p class="eyebrow">${eyebrow}</p><h2>${pingWeek?`Týden ${range(start,end)}`:say('Odškrtni týden.','Rozkazy na týden.')}</h2></div><div class="olda-quest-bar" role="img" aria-label="Týden ${week.total} z ${week.target}"><span style="width:${Math.round(Math.min(1,week.total/week.target)*100)}%"></span></div></div>
    ${seg}${idle}<div class="olda-plan-row">${tiles||'<p class="olda-hint">Týdenní plán zatím nemá žádné dny.</p>'}</div>
    ${offered?soloOptions(offered,template):''}
    <div class="olda-ping-more"><p class="olda-ping-label">Navíc ${dayName}</p><div class="olda-days" role="group" aria-label="Den">${chips}</div>
    <div class="olda-ping-row"><span class="olda-ping-label">${routineDay?'Kardio':'Trénink a kardio'}</span><div class="olda-ping-chips">${trainingChip}${extraLink}${cardio}</div></div>${habitRow}</div>
    <p class="olda-hint">${hint}</p></section>`;
}

// Michal's view: what Olda ticked off himself, with what is new since Michal last opened the app.
function ownFeed(state,account,ctx) {
  if(!ctx.signedIn||who(account)!=='coach')return '';
  if(seenBefore===null){try{seenBefore=localStorage.getItem('olda-own-seen')||'';localStorage.setItem('olda-own-seen',new Date().toISOString());}catch{seenBefore='';}}
  const today=ctx.today,own=recordsBy(state,'owner',{since:addDays(today,-13),today}),fresh=own.filter(entry=>String(entry.createdAt||'')>seenBefore).length;
  const at=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'':`${DAY_SHORT[(d.getDay()+6)%7].toLowerCase()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;};
  const {habitChecks}=habitSettings(state.settings,today),habitWeek=habitChecks.filter(check=>check.date>=mondayOf(today)&&check.date<=today).length;
  const rows=own.slice(0,8).map(entry=>`<li class="${String(entry.createdAt||'')>seenBefore?'is-new':''}">${ctx.icon(isTraining(entry)?'dumbbell':'heart')}<span><b>${esc(entry.title||'Trénink')}</b><small>${DAY_SHORT[weekdayOf(entry.date)]} ${stamp(entry.date)}</small></span><small class="olda-feed-at">${at(entry.createdAt)}</small></li>`).join('');
  return `<section class="olda-card olda-feed"><div class="olda-card-head"><div><p class="eyebrow">${say('OLDA SI ODŠKRTL SÁM','HLÁŠENÍ OD OLDY')}${fresh?` · ${fresh} ${word(fresh,'NOVÝ','NOVÉ','NOVÝCH')}`:''}</p><h2>${own.length?`${own.length} ${word(own.length,'zápis','zápisy','zápisů')} za 14 dní`:'Zatím nic.'}</h2></div>${habitWeek?`<span class="olda-badge">Návyky ${habitWeek}× tento týden</span>`:''}</div>${rows?`<ul class="olda-feed-list">${rows}</ul>`:'<p class="olda-hint">Až si Olda něco odškrtne, uvidíš to tady i s časem zápisu.</p>'}</section>`;
}

function questOfWeek(state,ctx) {
  const today=ctx.today,goal=weekGoal(state.settings,today),week=weekSummary(state,mondayOf(today),today,goal);
  const cardioTarget=state.settings.weeklyCardio?.target||0,totals=seasonTotals(seasonWeeks(state,today));
  return `<section class="olda-card olda-week-quest ${week.met?'is-met':''}"><div class="olda-card-head"><div><p class="eyebrow">${say('QUEST TÝDNE','TÝDENNÍ VÝPRAVA')}${week.met?' · ★ SPLNĚNO':''}</p><h2>${week.total} z ${week.target} tréninků</h2></div><span class="olda-badge">★ ${totals.weeksMet} ${word(totals.weeksMet,'týden','týdny','týdnů')}</span></div><div class="olda-quest-bar"><span style="width:${Math.round(Math.min(1,week.total/week.target)*100)}%"></span></div><p class="olda-hint">Plní se samo: společný trénink, co si Olda odškrtne, a jeho týdenní odpovědi.${cardioTarget?` Vedlejší quest kardio ${week.cardio} z ${cardioTarget}${week.cardio>=cardioTarget?' ★':''}.`:''}</p></section>`;
}

// Eras follow the joint sessions; resources are honest totals that already exist elsewhere.
function realmBar(state,m,ctx) {
  if(!medieval())return '';
  const r=realm(m.count),today=ctx.today,totals=seasonTotals(seasonWeeks(state,today));
  const records=exerciseTimeline(state.entries,{today}).reduce((n,item)=>n+item.records,0);
  const sessions=n=>`${n} ${word(n,'společný trénink','společné tréninky','společných tréninků')}`;
  const goal=r.next?(r.goal==='Div světa'?`Ještě ${sessions(r.left)} a stojí Div světa.`:`Ještě ${sessions(r.left)} do éry ${r.goal}.`):`Divy světa: ${r.wonders} ✦ · další za ${sessions(r.left)}.`;
  const res=[['crown',m.count,'Sláva','tréninky spolu'],['sword',records,'Síla','rekordy'],['shield',totals.cardio,'Výdrž','kardio'],['scroll',totals.weeksMet,'Kázeň','týdny 3× ★']];
  return `<section class="olda-realm" aria-label="Říše"><div class="olda-era"><span class="olda-era-badge" aria-hidden="true">${roman(r.index+1)}</span><div class="olda-era-text"><b>Éra: ${r.era}</b><small>${goal}</small></div></div><div class="olda-era-bar" role="img" aria-label="Cesta k cíli: ${Math.round(r.progress*100)} %"><span style="width:${Math.round(r.progress*100)}%"></span></div><div class="olda-res">${res.map(([icon,value,name,hint])=>`<div title="${name}: ${value} · ${hint}">${GLYPH[icon]}<span><b>${value}</b><small>${name}</small><small>${hint}</small></span></div>`).join('')}</div></section>`;
}

// --- Středa -------------------------------------------------------------------------------

function renderStreda(state,account,ctx) {
  if(ctx.signedIn)void loadPresentation();
  const today=ctx.today,profile=profileOf(state),m=meeting(state,today),goal=weekGoal(state.settings,today);
  const week=weekSummary(state,mondayOf(today),today,goal),pending=pendingWeeks(state,today);
  const dayName=DAY_NAME[m.weekday],todayOrdinal=m.todayEntry?m.ordinals.get(m.todayEntry.id):null;
  const time=clock(meetTime(m));
  const soon=m.daysUntil===1?'ZÍTRA':'ZA '+m.daysUntil+' '+word(m.daysUntil,'DEN','DNY','DNÍ');
  const when=m.todayEntry?say('DNES JSME TRÉNOVALI SPOLU','DNEŠNÍ BITVA JE VYBOJOVÁNA'):m.daysUntil===0?say(`DNES V ${time} · TRÉNUJEME SPOLU`,`SHROMÁŽDĚNÍ DNES V ${time}`):say(`${dayName.toUpperCase()} ${stamp(m.date)} V ${time} · ${soon}`,`SHROMÁŽDĚNÍ ${DAY_ON[m.weekday].toUpperCase()} ${stamp(m.date)} V ${time} · ${soon}`);
  const since=state.settings.trainingHistory?.startDate?.slice(0,4);
  const note=state.settings.coachNote,greeting=greetingFor(state,today);
  const agendaLine=ctx.member?'':deskLink(state,today,{esc,word,icon:ctx.icon});
  const wish=greeting?`<section class="olda-card olda-greeting"><p class="eyebrow">OD MICHALA</p><blockquote class="olda-wish">${esc(greeting.text)}</blockquote><a class="button secondary" href="#stats">Náš rok ${reviewYear(today)} ›</a></section>`:'';
  const noteBlock=note?`<figure class="olda-note"><figcaption>Vzkaz do ${DAY_NAME[m.weekday]==='středa'?'středy':'příště'}</figcaption><blockquote>${esc(note.text)}</blockquote><p>Michal · ${stamp(note.date)}${ctx.canWrite?` · <button class="olda-link" popovertarget="olda-note-sheet">Změnit</button>`:''}</p></figure>`
    :ctx.canWrite?`<button class="olda-note is-empty" popovertarget="olda-note-sheet">${ctx.icon('plus')}<span>Napsat Oldovi vzkaz do příští středy</span></button>`:'';
  const noteSheet=ctx.canWrite?`<div id="olda-note-sheet" class="olda-sheet" popover><p class="eyebrow">VZKAZ PRO OLDU</p><h2>Co má Olda stihnout do středy?</h2><textarea id="olda-note-text" maxlength="500" rows="4" placeholder="Např. 2× sám: dřep, přítahy, 20 minut kolo.">${esc(note?.text||'')}</textarea><p class="olda-hint">Uvidí ho nahoře na Středě. Prázdný vzkaz se smaže.</p><div class="olda-sheet-actions"><button class="button secondary" popovertarget="olda-note-sheet" popovertargetaction="hide">Zavřít</button><button class="button primary" data-action="olda-note-save">Uložit vzkaz</button></div></div>`:'';
  const primary=m.todayEntry?`<button class="button primary olda-cta" data-action="olda-session" data-id="${esc(m.todayEntry.id)}">${ctx.icon('dumbbell')}${m.todayEntry.workout?.exercises?.length?'Upravit':'Doplnit'} dnešní trénink${todayOrdinal?' #'+todayOrdinal:''}</button>`
    :`<button class="button primary olda-cta" data-action="olda-session" data-mode="joint">${ctx.icon('dumbbell')}${m.daysUntil===0?'Zapsat dnešní trénink #'+m.next:'Zapsat společný trénink'}</button>`;
  const actions=ctx.canWrite?`<div class="olda-hero-actions">${primary}<button class="button secondary" data-action="olda-session" data-mode="solo">Olda trénoval sám</button><button class="olda-link" data-action="add">Jiná aktivita</button></div>`:ctx.signedIn&&!account.readOnly?'':lockNote(ctx);
  const meetRow=`<p class="olda-meet-row">${ctx.icon('calendar')}<span>Setkání ${DAY_EVERY[m.weekday]} v ${time}</span><button class="olda-link" data-action="olda-ics">Do kalendáře</button>${ctx.canWrite?'<button class="olda-link" popovertarget="olda-time-sheet">Změnit čas</button>':''}</p>`;
  const timeSheet=ctx.canWrite?`<div id="olda-time-sheet" class="olda-sheet" popover><p class="eyebrow">SPOLEČNÝ TRÉNINK</p><h2>V kolik se vídáte?</h2><form class="olda-form"><label>Čas ${DAY_NAME[m.weekday]==='středa'?'ve středu':DAY_ON[m.weekday]}<input type="time" name="time" value="${meetTime(m)}" required></label><p class="olda-hint">Čas se ukáže v odpočtu i v kalendáři. Den se mění v týdenním plánu.</p><div class="olda-sheet-actions"><button type="button" class="button secondary" popovertarget="olda-time-sheet" popovertargetaction="hide">Zavřít</button><button type="button" class="button primary" data-action="olda-time-save">Uložit čas</button></div></form></div>`:'';
  const highlights=jointHighlights(state,today,m);
  const eventCopy=journeyHero(highlights,m,medieval());
  const hero=`<section class="olda-hero citadel ${eventCopy?'is-celebrating':''}">${eventCopy||`<div class="olda-hero-copy"><p class="eyebrow">${esc(when)}</p><p class="olda-hero-hi">${say('Ahoj','Buď zdráv,')} ${esc(profile.salutation||'Oldo')}.</p><h1 class="olda-hero-title"><span>Společný trénink</span><strong>#${todayOrdinal||m.next}</strong>${medieval()?`<small class="olda-roman" aria-hidden="true">${roman(todayOrdinal||m.next)}</small>`:''}</h1><p class="olda-hero-sub">${m.count?`${m.count} ${word(m.count,'společný trénink','společné tréninky','společných tréninků')}${since?' od roku '+since:''}. `:''}${m.todayEntry?'Dnešek je zapsaný.':m.daysUntil===0?`Dnes se vidíme v ${time}.`:`Další se počítá ${DAY_ON[m.weekday]} v ${time}.`}</p></div>`}
    <div class="olda-hero-week">${weekRing(week)}<div><strong>Tento týden ${week.approx&&week.solo>week.soloDated?'≈':''}${week.total} z ${week.target}${week.met?' ★':''}</strong><p class="olda-legend"><span><i class="is-joint"></i>se mnou ${week.joint}×</span><span><i class="is-solo"></i>sám ${week.approx&&week.solo>week.soloDated?'≈':''}${week.solo}×</span>${week.cardio?`<span><i class="is-cardio"></i>kardio ${week.cardio}×</span>`:''}</p>${week.status==='sick'?'<p class="olda-hint">Tento týden nemoc. Nic se nedohání.</p>':''}</div></div>
    ${meetRow}${!highlights.celebrate?photoReminder(highlights,state.settings.modules.includes('chronicle')):''}${noteBlock}${actions}</section>${noteSheet}${timeSheet}`;

  // The week being answered stays on screen until Michal moves on, even after the first tap.
  const sticky=askWeek&&askWeek<mondayOf(today)?weekSummary(state,askWeek,today,goal):null;
  const ask=sticky||pending.at(-1)||null,waiting=pending.filter(w=>w.start!==ask?.start).length;
  const askBlock=ask?`<section class="olda-card olda-ask"><p class="eyebrow">CO ŘÍKAL OLDA?${waiting?' · ČEKÁ JEŠTĚ '+waiting+' '+word(waiting,'TÝDEN','TÝDNY','TÝDNŮ'):''}</p><h2>Jak šel týden ${range(ask.start,ask.end)}?</h2>${tally(ask,ctx,{title:false})}${sticky&&ctx.canWrite?`<button class="button secondary olda-next-week" data-action="olda-ask-next">${waiting?'Hotovo, další týden ›':'Hotovo'}</button>`:waiting?'<a class="olda-link" href="#stats">Všechny týdny najdeš v Týdnech ›</a>':''}</section>`
    :`<section class="olda-card olda-ask is-calm"><p class="eyebrow">TENTO TÝDEN PODLE OLDY</p>${tally(week,ctx,{title:false})}</section>`;

  const sessions=state.entries.filter(entry=>isTraining(entry)&&entry.date<=today).sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const lastWithExercises=sessions.find(entry=>entry.workout?.exercises?.length);
  const lastBlock=lastWithExercises?`<section class="olda-card"><div class="olda-card-head"><h2>Poslední trénink s cviky</h2><a class="olda-link" href="#lifts">Všechny cviky ›</a></div>${sessionCard(lastWithExercises,state,ctx,m,recordIndex(state.entries,today))}</section>`:'';

  const liftBlock=progressPanel(sessionProgress(state.entries,today),today);

  const recent=seasonWeeks(state,today).slice(-8);
  const strip=`<a class="olda-card olda-strip-weeks" href="#stats"><div class="olda-card-head"><h2>Posledních ${recent.length} ${word(recent.length,'týden','týdny','týdnů')}</h2><span class="olda-link">Týdny ›</span></div><div class="olda-week-strip">${recent.map(w=>`<div class="${w.current?'is-current':''} ${w.status?'is-'+w.status:''}">${w.status==='sick'?'<span class="olda-sick-mark">nemoc</span>':dots(w)}<small>${stamp(w.start)}</small></div>`).join('')}</div></a>`;

  const summary=highlights.celebrate?milestoneCard(highlights.milestone,state,ctx):'';
  if(ctx.member){
    const home=memberHome(state,m,week,ctx,{esc,stamp,word,dayLabel:date=>DAY_NAME[weekdayOf(date)],time,selected:memberDay,salutation:profile.salutation||'Oldo'});
    return home+noteBlock+summary+wish+lastBlock;
  }
  return hero+summary+realmBar(state,m,ctx)+pingCard(state,account,ctx,m,goal)+agendaLine+liftBlock+ownFeed(state,account,ctx)+wish+`<div class="olda-columns">${lastBlock}${askBlock}${strip}</div>`+letter(profile);
}

// --- Týdny ---------------------------------------------------------------------------------

function renderWeeks(state,account,ctx) {
  const today=ctx.today,goal=weekGoal(state.settings,today),weeks=seasonWeeks(state,today),t=seasonTotals(weeks);
  const tile=(value,label,cls='')=>`<div class="olda-tile ${cls}"><b>${value}</b><span>${label}</span></div>`;
  const tiles=`<div class="olda-tiles">${tile(t.joint+'×','s Michalem','is-joint')}${tile((t.approx?'≈':'')+t.solo+'×','sám')}${tile(t.weeksMet+'/'+t.weeksJudged,`týdnů ${goal.target}×`)}${tile(t.cardio+'×','kardio','is-cardio')}</div>`;
  const notes=[t.sick?`${t.sick} ${word(t.sick,'týden','týdny','týdnů')} nemoc`:'',t.rest?`${t.rest}× pauza`:'',t.unknown?`${t.unknown} ${word(t.unknown,'týden','týdny','týdnů')} zatím nevyplněno`:''].filter(Boolean).join(' · ');
  const rows=[...weeks].reverse().map(week=>{
    const open=openWeek===week.start;
    return `<div class="olda-week-row ${open?'is-open':''} ${week.current?'is-current':''}"><button class="olda-week-line" data-action="olda-week-open" data-week="${week.start}" aria-expanded="${open}"><span class="olda-when">${range(week.start,week.end)}</span>${week.status==='sick'&&!week.total?'<span class="olda-dots"></span>':dots(week)}${weekState(week)}</button>${open?tally(week,ctx,{title:false}):''}</div>`;
  }).join('');
  const goalForm=ctx.canWrite?`<details class="olda-goal"><summary>Začátek mapy a týdenní cíl</summary><form id="olda-goal-form"><label class="form-field">Počítáme od<input type="date" name="since" value="${goal.since}" max="${today}"></label><label class="form-field">Cíl tréninků za týden<input type="number" name="target" min="1" max="14" step="1" value="${goal.target}"></label><p class="olda-hint">Mapa začne pondělím zvoleného týdne. Starší historie zůstává níže beze změny.</p><button type="button" class="button primary" data-action="olda-goal-save">Uložit</button></form></details>`:'';
  const story=ctx.history()||'';
  return `<div class="olda-hello"><p class="eyebrow">OD ${stamp(goal.since).toUpperCase()} ${goal.since.slice(0,4)} · CÍL ${goal.target}× TÝDNĚ</p><h1>Týden po týdnu.</h1><p class="olda-hello-sub">${ctx.member?'Společné tréninky zapisuje Michal.':'Středu zapisujeme přesně, zbytek týdne podle toho, co Olda řekne.'} Nemoc se nepočítá jako neúspěch.</p></div>
    ${tiles}${notes?`<p class="olda-hint olda-tiles-note">${notes}</p>`:''}
    <p class="olda-legend"><span><i class="is-joint"></i>s Michalem</span><span><i class="is-solo"></i>sám</span><span><i class="is-empty"></i>chybí do cíle</span><span><i class="is-cardio"></i>kardio</span></p>
    <section class="olda-card olda-weeks">${ctx.canWrite?'<p class="olda-hint">Klepni na týden a doplň, co Olda říkal.</p>':''}${rows||'<p class="olda-hint">Mapa začne prvním týdnem.</p>'}</section>
    ${goalForm}${annual(state,ctx)}
    <div class="olda-story"><p class="eyebrow">NÁŠ PŘÍBĚH${state.settings.trainingHistory?.startDate?' OD '+state.settings.trainingHistory.startDate.slice(0,4):''}</p>${ctx.summary()}${story}</div>`;
}

// --- Cviky ---------------------------------------------------------------------------------

function renderLifts(state,account,ctx) {
  const today=ctx.today,m=meeting(state,today),items=exerciseTimeline(state.entries,{today}),records=recordIndex(state.entries,today);
  const cards=items.map(item=>{
    const measured=item.sessions.filter(s=>s.top);
    const values=measured.map(s=>item.best?.weight?s.top.weight:s.top.reps);
    const change=measured.length?measured.at(-1).top.weight-measured[0].top.weight:0;
    const history=`<details class="olda-lift-history"><summary>${esc(item.name)} · celá historie</summary><table class="olda-table"><thead><tr><th>Den</th><th>Série</th><th></th></tr></thead><tbody>${[...item.sessions].reverse().map(s=>`<tr><td>${stamp(s.date)}${s.date.slice(0,4)!==today.slice(0,4)?s.date.slice(0,4):''}${s.together?' · spolu':' · sám'}</td><td>${s.rows.map(rowText).join(', ')}</td><td>${s.record==='weight'||s.record==='reps'?'<b class="olda-star">★</b>':''}</td></tr>`).join('')}</tbody></table></details>`;
    return `<article class="olda-lift"><div class="olda-lift-head"><h3>${esc(item.name)}</h3>${item.records?`<span class="olda-badge">★ ${item.records}</span>`:''}</div>${item.last.top?`<p class="olda-lift-now"><b>${kg(item.last.top.weight)}</b><small>${item.last.top.reps?'× '+item.last.top.reps:''}${item.last.top.repsPerSide?' · '+sideText(item.last.top.repsPerSide):''}</small></p>`:'<p class="olda-hint">Bez zapsané váhy a opakování</p>'}${values.length>1?spark(values):''}${item.best?`<p class="olda-lift-meta">${change?`${change>0?'+':''}${num(change)} kg od ${stamp(measured[0].date)}`:`${measured.length}× změřeno`} · nejvíc ${bestText(item.best)}</p>`:''}${history}</article>`;
  }).join('');
  const sessions=state.entries.filter(entry=>isTraining(entry)&&entry.date<=today).sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,30);
  const actions=ctx.canWrite?`<div class="olda-hero-actions"><button class="button primary" data-action="olda-session" data-mode="joint">${ctx.icon('dumbbell')}Společný trénink</button><button class="button secondary" data-action="olda-session" data-mode="solo">Olda sám</button></div>`:lockNote(ctx);
  return `<div class="olda-hello"><p class="eyebrow">CVIKY A VÁHY</p><h1>Jak to roste.</h1><p class="olda-hello-sub">U každého cviku nejtěžší série z tréninku. Hvězda ★ je nový rekord: víc kil, nebo víc opakování se stejnou vahou.</p></div>${actions}
    ${cards?`<div class="olda-lifts">${cards}</div>`:'<section class="olda-card"><h2>Zatím bez cviků</h2><p class="olda-hint">První společný trénink s cviky založí historii vah. Příště stačí „Zopakovat minulý společný trénink“.</p></section>'}
    <section class="olda-card"><div class="olda-card-head"><h2>Tréninky</h2><a class="olda-link" href="#diary">Všechny zápisy ›</a></div><div class="olda-session-list">${sessions.map(entry=>sessionCard(entry,state,ctx,m,records)).join('')||'<p class="olda-hint">Zatím žádný silový trénink.</p>'}</div></section>`;
}

// --- Spolu --------------------------------------------------------------------------------------

const AREA_ICON={trenink:'dumbbell',web:'grid',site:'heart',google:'target',prezentace:'chart',jine:'sparkles'};
const areaOptions=(selected,other=true)=>Object.entries(AREAS).filter(([id])=>id!=='trenink'&&(other||id!=='jine')).map(([id,label])=>`<option value="${id}" ${id===selected?'selected':''}>${label}</option>`).join('');
const ownerPill=owner=>`<span class="olda-owner is-${owner}">${OWNERS[owner]}</span>`;
const ownerRadios=(selected,name='owner')=>`<div class="olda-seg olda-radios" role="radiogroup" aria-label="Kdo">${Object.entries(OWNERS).map(([id,label])=>`<label><input type="radio" name="${name}" value="${id}" ${id===selected?'checked':''}><span>${label}</span></label>`).join('')}</div>`;

function questRow(q,ctx) {
  const done=q.status==='done',late=!done&&q.due&&q.due<ctx.today;
  const toggle=ctx.canWrite?`<button class="olda-check ${done?'is-done':''}" data-action="olda-quest-done" data-id="${esc(q.id)}" aria-pressed="${done}" aria-label="${done?'Vrátit mezi otevřené':'Splněno'}: ${esc(q.title)}">${done?'★':''}</button>`:`<span class="olda-check ${done?'is-done':''}" aria-hidden="true">${done?'★':'•'}</span>`;
  const tools=ctx.canWrite&&!done?`<button class="olda-pin" data-action="olda-quest-agenda" data-id="${esc(q.id)}" aria-pressed="${q.agenda}" aria-label="${q.agenda?'Odebrat z příštího setkání':'Probrat na příštím setkání'}" title="${q.agenda?'Na příštím setkání':'Probrat na příštím setkání'}">${ctx.icon('calendar')}</button><button class="olda-x" data-action="olda-quest-remove" data-id="${esc(q.id)}" aria-label="Smazat úkol ${esc(q.title)}">×</button>`:'';
  const meta=[ownerPill(q.owner),`<span class="olda-tag">${AREAS[q.area]}</span>`,q.due?`<span class="olda-due ${late?'is-late':''}">do ${stamp(q.due)}</span>`:'',done&&q.doneAt?`<span class="olda-due">splněno ${stamp(q.doneAt)}</span>`:''].join('');
  return `<li class="olda-quest ${done?'is-done':''}">${toggle}<span class="olda-quest-text"><span>${esc(q.title)}</span><small>${meta}</small>${q.note?`<small class="olda-quest-note">${esc(q.note)}</small>`:''}</span>${tools}</li>`;
}

function yearSheet(state,year,today,greeting) {
  const r=yearReview(state,year,today),tile=(value,label,cls='')=>`<div class="olda-tile ${cls}"><b>${value}</b><span>${label}</span></div>`;
  const weeks=r.weeks.judged?`<p>Od ${stamp(r.weeks.since)} jsme splnili ${r.weeks.met} z ${r.weeks.judged} hodnocených týdnů${r.weeks.sick?`; ${r.weeks.sick} ${word(r.weeks.sick,'týden nemoci se nepočítá','týdny nemoci se nepočítají','týdnů nemoci se nepočítá')}`:''}. Olda k tomu trénoval sám ${r.weeks.approx?'zhruba ':''}${r.weeks.solo}×.</p>`:'';
  return `<div id="olda-year-sheet" class="olda-sheet olda-year" popover><p class="eyebrow">OLDA × MICHAL</p><h2>Náš rok ${r.year}</h2>${greeting?`<blockquote class="olda-wish">${esc(greeting.text)}</blockquote><p class="signature">Michal</p>`:''}
    <div class="olda-tiles">${tile(r.joint+'×','společných tréninků','is-joint')}${tile('#'+r.total,'spolu od začátku')}${tile(r.records+' ★','rekordů ve vahách')}${tile(r.quests.count+' ★','splněných questů')}</div>${weeks}
    ${r.lifts.length?`<h3>Nejvíc šly nahoru</h3><ul class="olda-year-list">${r.lifts.map(l=>`<li><span>${esc(l.name)}</span><b>${kg(l.from.weight)} → ${kg(l.best.weight)}</b></li>`).join('')}</ul>`:''}
    ${r.care.count?`<h3>Web a digitál</h3><p>${r.care.count} ${word(r.care.count,'záznam','záznamy','záznamů')} údržby: ${r.care.areas.map(a=>`${AREAS[a.area]} ${a.count}×`).join(', ')}.</p>`:''}
    ${r.quests.latest.length?`<h3>Splněné questy</h3><ul class="olda-year-list">${r.quests.latest.map(title=>`<li><span>★ ${esc(title)}</span></li>`).join('')}</ul>`:''}
    <button class="button secondary" popovertarget="olda-year-sheet" popovertargetaction="hide">Zavřít</button></div>`;
}

function annual(state,ctx){
  const today=ctx.today,year=reviewYear(today),greeting=greetingFor(state,today);
  const draftFrom=today>`${today.slice(0,4)}-12-15`||today.slice(5,7)!=='12'?today:`${today.slice(0,4)}-12-15`;
  const wish=state.settings.greeting;
  const greetingEditor=ctx.canWrite?`<details class="olda-greeting-editor"><summary>${wish?'Upravit přání':'Napsat Oldovi přání'}</summary><p class="olda-hint">Ukáže se nahoře na Středě a v roční kartě. Prázdný text přání smaže.</p><form class="olda-form" data-olda-form="greeting"><label class="form-field">Přání<textarea name="text" maxlength="1500" rows="6" placeholder="Oldo, …">${esc(wish?.text)}</textarea></label><label class="form-field">Ukázat od<input type="date" name="from" value="${wish?.from||draftFrom}"></label><label class="form-field">Do<input type="date" name="until" value="${wish?.until||`${Number(draftFrom.slice(0,4))+1}-01-06`}"></label><button type="button" class="button primary" data-action="olda-greeting-save">Uložit přání</button></form></details>`:'';
  const gifts=`<section class="olda-card"><p class="eyebrow">OD MICHALA</p><nav class="olda-list" aria-label="Od Michala"><button class="olda-row" popovertarget="olda-year-sheet"><span class="olda-row-icon">${ctx.icon('sparkles')}</span><span>Náš rok ${year}<small>Tréninky, rekordy, úkoly a web</small></span><span class="olda-chev">›</span></button><a class="olda-row" href="https://mobilita.itfit.cz/" target="_blank" rel="noopener"><span class="olda-row-icon">${ctx.icon('movement')}</span><span>Atlas mobility<small>Cviky na rozhýbání a hotové sestavy · zdarma</small></span><span class="olda-chev" aria-hidden="true">↗</span></a></nav>${greetingEditor?`<div class="olda-sheet-row">${greetingEditor}</div>`:''}</section>`;
  const highlights=jointHighlights(state,today);
  const album=highlights.milestones.filter((m,index)=>index===0||m.number===FIRST_WONDER)
    .map(m=>milestoneCard(m,state,ctx)).join('');
  const lists=questLists(state,today),training=[...lists.open,...lists.done].filter(q=>q.area==='trenink');
  const goals=training.length?`<section class="olda-card"><h2>Tréninkové cíle</h2><ul class="olda-quests">${training.map(q=>questRow(q,ctx)).join('')}</ul></section>`:'';
  return questOfWeek(state,ctx)+goals+album+gifts+yearSheet(state,year,today,greeting);
}

function renderSpolu(state,account,ctx) {
  const today=ctx.today,lists=digitalWork(state,today);
  const pinned=new Set(lists.pinned.map(q=>q.id));
  const section=(title,items,symbol,cls='')=>items.length?`<section class="desk-group ${cls}">
    <h3>${ctx.icon(symbol)}${esc(title)}<span>${items.length}</span></h3>
    <ul class="olda-quests">${items.map(q=>questRow(q,ctx)).join('')}</ul></section>`:'';
  const next=section('Na příští setkání',lists.pinned,'calendar','desk-next');
  const groups=['web','site','prezentace','google','jine'].map(key=>section(key==='site'?'Instagram a sítě':AREAS[key],lists.open.filter(q=>q.area===key&&!pinned.has(q.id)),AREA_ICON[key])).join('');
  const head=`<header class="desk-head"><a href="#overview">‹ Zpět na přehled</a>
    <p class="eyebrow">OLDA × MICHAL &nbsp; / &nbsp; SPOLU</p><h1>Náš digitální prostor</h1>
    <p>Web, sociální sítě a prezentace</p></header>`;
  const author=ctx.member?'olda':'michal';
  const draft=document.querySelector('.desk-note[data-author="'+author+'"]');
  const noteRow=n=>`<article class="desk-message"><header><b>${OWNERS[n.author]}</b><span>${n.area==='jine'?'':AREAS[n.area]+' · '}${stamp(n.date)} ${n.date.slice(0,4)}</span>
    ${n.author===author?`<button class="olda-link" data-action="olda-remove-note" data-id="${esc(n.id)}" aria-label="Odebrat vlastní poznámku">Odebrat</button>`:''}</header><p>${esc(n.text)}</p></article>`;
  const notes=`<section class="olda-card desk-notes"><h2 id="desk-notes-title" tabindex="-1">Poznámky</h2>
    <form class="olda-form desk-note" data-author="${author}">
      <label for="desk-text">Vzkaz pro ${ctx.member?'Michala':'Oldu'}</label>
      <textarea id="desk-text" name="text" rows="3" maxlength="1000" required placeholder="Co tě napadlo?">${esc(draft?.elements.text.value)}</textarea>
      <div><select name="area" aria-label="Téma poznámky"><option value="jine">Obecně</option>${areaOptions(draft?.elements.area.value||'jine',false)}</select>
      <button type="button" class="button primary" data-action="olda-post">Přidat poznámku</button></div>
    </form>
    <div aria-live="polite">${lists.notes.slice(0,4).map(noteRow).join('')}</div>
    ${lists.notes.length>4?`<details><summary>Starší poznámky (${lists.notes.length-4})</summary>${lists.notes.slice(4).map(noteRow).join('')}</details>`:''}</section>`;

  const sheet=(id,title,hint,fields,kind)=>`<div id="olda-req-${id}" class="olda-sheet" popover><p class="eyebrow">OLDA POTŘEBUJE</p><h2>${title}</h2><p class="olda-hint">${hint}</p><form class="olda-form" data-olda-form="${kind}">${fields}<button type="button" class="button primary" data-action="olda-request" data-kind="${kind}">Zapsat pro Michala</button></form><button class="button secondary" popovertarget="olda-req-${id}" popovertargetaction="hide">Zavřít</button></div>`;
  const requests=ctx.canWrite?`<section class="olda-requests" aria-label="Rychlé požadavky"><p class="eyebrow">OLDA POTŘEBUJE</p><div class="olda-req-grid">
      <button class="olda-req" popovertarget="olda-req-away">${ctx.icon('calendar')}<span>Dovolená a hodiny</span></button>
      <button class="olda-req" popovertarget="olda-req-idea">${ctx.icon('heart')}<span>Nápad na příspěvek</span></button>
      <button class="olda-req" popovertarget="olda-req-deck">${ctx.icon('chart')}<span>Prezentace</span></button></div>
    ${sheet('away','Dovolená nebo změna hodin','Michal to přepíše na webu, v Google profilu i ve Firmách.',`<label class="form-field">Od<input type="date" name="from" value="${today}" required></label><label class="form-field">Do<input type="date" name="to" value="${today}"></label><label class="form-field">Poznámka<input name="note" maxlength="300" placeholder="Např. zástup, jen dopoledne"></label>`,'away')}
    ${sheet('idea','Nápad na příspěvek','Stačí jedna věta. Michal z ní udělá článek na web a příspěvky na sítě.',`<label class="form-field">O čem to má být<textarea name="text" maxlength="300" rows="3" placeholder="Např. proč chodit i v zimě ven"></textarea></label>`,'idea')}
    ${sheet('deck','Prezentace','Téma a termín. Michal připraví podklady na šabloně.',`<label class="form-field">Téma<input name="topic" maxlength="120" placeholder="Např. přednáška pro seniory"></label><label class="form-field">Kdy je potřeba<input type="date" name="due" min="${today}"></label>`,'deck')}</section>`:'';

  const addForm=ctx.canWrite?`<form class="olda-form olda-quest-add" data-olda-form="quest"><input name="title" maxlength="140" placeholder="Přidat nový úkol" aria-label="Nový úkol"><div class="olda-quest-opts">${ownerRadios('spolu')}<select name="area" aria-label="Oblast">${areaOptions('web')}</select><label class="olda-inline-check"><input type="checkbox" name="agenda" checked>Na příští setkání</label><button class="button secondary" type="button" data-action="olda-quest-add">Přidat</button></div></form>`:'';
  const tasks=`<section class="olda-card desk-tasks"><div class="olda-card-head"><h2>Na čem pracujeme</h2>
    <button class="olda-link desk-jump" data-action="olda-notes-jump" aria-controls="desk-notes-title">Poznámky${lists.notes.length?' ('+lists.notes.length+')':''} ↓</button>
    ${ctx.canWrite&&next?'<button class="button secondary" data-action="olda-walk">Projít spolu</button>':''}</div>
    ${next}${groups}${!lists.open.length?'<p class="olda-hint">Pro tuto chvíli máme hotovo.</p>':''}
    ${lists.done.length?`<details><summary>Dokončeno (${lists.done.length})</summary><ul class="olda-quests">${lists.done.map(q=>questRow(q,ctx)).join('')}</ul></details>`:''}
    ${addForm}</section>`;

  const links=(state.settings.collabLinks||[]).filter(link=>link.area!=='trenink'),last=lastLogByArea(state),log=[...(state.settings.workLog||[])].filter(item=>item.area!=='trenink').reverse();
  const linkRows=links.map(link=>{
    const recent=last.get(link.area),sub=recent?`${esc(recent.text)} · ${stamp(recent.date)}`:esc(link.note||AREAS[link.area]);
    const inner=`<span class="olda-row-icon">${ctx.icon(AREA_ICON[link.area])}</span><span>${esc(link.label)}<small>${sub}</small></span>`;
    return link.url?`<a class="olda-row" href="${esc(link.url)}" target="_blank" rel="noopener">${inner}<span class="olda-chev" aria-hidden="true">↗</span></a>`:`<div class="olda-row">${inner}</div>`;
  }).join('');
  const logList=items=>`<ul class="olda-log">${items.map(item=>`<li><span class="olda-when">${stamp(item.date)}${item.date.slice(0,4)!==today.slice(0,4)?item.date.slice(0,4):''}</span><span class="olda-tag">${AREAS[item.area]}</span><span>${esc(item.text)}</span>${ctx.canWrite?`<button class="olda-x" data-action="olda-log-remove" data-id="${esc(item.id)}" aria-label="Smazat záznam">×</button>`:''}</li>`).join('')}</ul>`;
  const linkEditor=ctx.canWrite?`<details class="olda-links-editor"><summary>Upravit odkazy</summary><p class="olda-hint">Jen veřejné adresy. Hesla a přístupy sem nepatří.</p>${links.length?`<ul class="olda-log">${links.map(link=>`<li><span>${esc(link.label)}</span><span class="olda-tag">${AREAS[link.area]}</span><button class="olda-x" data-action="olda-link-remove" data-id="${esc(link.id)}" aria-label="Odebrat ${esc(link.label)}">×</button></li>`).join('')}</ul>`:''}<form class="olda-form" data-olda-form="link"><label class="form-field">Název<input name="label" maxlength="60" placeholder="Např. Web ordinace"></label><label class="form-field">Oblast<select name="area">${areaOptions('web')}</select></label><label class="form-field">Adresa (nepovinná)<input name="url" type="url" maxlength="300" placeholder="https://"></label><label class="form-field">Popis<input name="note" maxlength="140" placeholder="Např. Instagram a Facebook"></label><button type="button" class="button primary" data-action="olda-link-add">Přidat odkaz</button></form></details>`:'';
  const logEditor=ctx.canWrite?`<details class="olda-log-editor"><summary>Zapsat údržbu</summary><form class="olda-form" data-olda-form="log"><label class="form-field">Den<input type="date" name="date" value="${today}" max="${today}"></label><label class="form-field">Oblast<select name="area">${areaOptions('web')}</select></label><label class="form-field">Co se udělalo<input name="text" maxlength="200" placeholder="Např. aktualizace a záloha webu"></label><button type="button" class="button primary" data-action="olda-log-add">Zapsat</button></form>${log.length?logList(log.slice(0,12)):''}</details>`:'';
  const digital=`<section class="olda-card olda-digital"><div class="olda-card-head"><h2>Odkazy a údržba</h2></div>
    ${linkRows?`<nav class="olda-list" aria-label="Společné odkazy">${linkRows}</nav>`:`<p class="olda-hint">${ctx.canWrite?'Přidej web, sítě a Google profil. Olda pak všechno najde na jednom místě.':'Michal sem doplní web, sítě a Google profil.'}</p>`}
    ${log.length?`<p class="eyebrow">CO MICHAL NAPOSLEDY UDĚLAL</p>${logList(log.slice(0,4))}`:''}
    ${ctx.canWrite?`<div class="olda-sheet-row">${logEditor}${linkEditor}</div>`:''}</section>`;

  return `<div class="digital-page">${head}<div class="desk-layout">${tasks}<div class="desk-side">${notes}${links.length||log.length||ctx.canWrite?digital:''}</div></div>${requests}</div>`;
}

// --- Projít spolu (dialog) ----------------------------------------------------------------------

const walk=document.createElement('dialog');
walk.id='olda-walk';walk.className='olda-session-dialog olda-walk';walk.setAttribute('aria-label','Projít spolu');
document.body.append(walk);
let walkSteps=[],walkIndex=0,walkDone=0;

function openWalk() {
  if(!api.canWrite()){api.notify('Zápis odemkneš tlačítkem „Jen čtení“ nahoře.',true);return;}
  walkSteps=digitalWork(api.getState(),localDate()).pinned.map(q=>({type:'quest',id:q.id}));
  walkIndex=0;walkDone=0;renderWalk();walk.showModal();
}
function renderWalk() {
  const state=api.getState(),today=localDate(),step=walkSteps[walkIndex];
  const progress=`<div class="olda-walk-progress" aria-label="${Math.min(walkIndex+1,walkSteps.length)} z ${walkSteps.length}">${walkSteps.map((_,i)=>`<i class="${i<walkIndex?'is-done':i===walkIndex?'is-now':''}"></i>`).join('')}</div>`;
  let body,foot;
  if(step?.type==='quest') {
    const q=(state.settings.quests||[]).find(item=>item.id===step.id);
    if(!q||q.status!=='open'){walkIndex++;renderWalk();return;}
    body=`<p class="eyebrow">${walkIndex+1} Z ${walkSteps.length} · ${AREAS[q.area].toUpperCase()}</p><h2 class="olda-walk-title">${esc(q.title)}</h2><p class="olda-walk-meta">${ownerPill(q.owner)}${q.due?`<span class="olda-due ${q.due<today?'is-late':''}">do ${stamp(q.due)}</span>`:''}</p>${q.note?`<p class="olda-said">${esc(q.note)}</p>`:''}`;
    foot=`<div class="olda-walk-choices"><button class="button primary" data-action="olda-walk-step" data-move="done">Hotovo ★</button><button class="button secondary" data-action="olda-walk-step" data-move="later">Příště</button><button class="button secondary" data-action="olda-walk-step" data-move="someday">Až někdy</button><button class="olda-link" data-action="olda-walk-step" data-move="drop">Zahodit</button></div>`;
  } else {
    const left=digitalWork(state,today).pinned.length;
    body=`<p class="eyebrow">HOTOVO</p><h2 class="olda-walk-title">${walkDone?`${walkDone} ${word(walkDone,'úkol splněn','úkoly splněny','úkolů splněno')} ★`:'Prošli jsme to.'}</h2><p class="olda-hint">Na příští setkání ${left?`${word(left,'zůstává','zůstávají','zůstává')} ${left} ${word(left,'věc','věci','věcí')}`:'zatím nic nezůstává'}.</p><form class="olda-form" data-olda-form="walk-add"><label class="form-field">Co do příště?<input name="title" maxlength="140" placeholder="Např. vybrat téma videa"></label>${ownerRadios('spolu','walk-owner')}<button type="button" class="button secondary" data-action="olda-walk-add">Přidat na příště</button></form>`;
    foot=`<button class="button primary" data-action="olda-walk-close">Zavřít</button>`;
  }
  walk.innerHTML=`<div class="olda-session-form"><header class="olda-session-head"><div><p class="eyebrow">PROJÍT SPOLU</p>${progress}</div><button type="button" class="olda-round" data-action="olda-walk-close" aria-label="Zavřít">×</button></header><div class="olda-session-body olda-walk-body">${body}</div><footer class="olda-session-foot">${foot}</footer></div>`;
}
walk.addEventListener('cancel',()=>api?.render());

function pingNotice(date,what,existing,{tick=false}={}) {
  const state=api.getState(),today=localDate(),week=weekSummary(state,mondayOf(date),today,weekGoal(state.settings,today));
  const day=date===today?'dnes':date===addDays(today,-1)?'včera':stamp(date),label=(tick?`${DAY_NAME[weekdayOf(date)]} ${stamp(date)}`:`${what} ${day}`).replace(/\.$/,'');
  const seen=who(api.getAccount())==='owner'?' Michal to uvidí.':'';
  api.notify(existing?`Už bylo zapsané: ${label}.`:`${tick?say('Odškrtnuto','Hlášení přijato'):'Zapsáno'}: ${label}. Týden ${week.total} z ${week.target}${week.met?say(' · ★ Quest týdne splněn',' · ★ Výprava splněna'):''}.${seen}`);
}
/** The day the extra, cardio and habit buttons write to: picked in the card, otherwise today. */
function pingDate(today=localDate()) {
  const floor=addDays(today,-6),thisMonday=mondayOf(today),start=pingWeek&&addDays(thisMonday,-1)>=floor?addDays(thisMonday,-7):thisMonday,end=addDays(start,6);
  return pingDay&&pingDay>=start&&pingDay<=end&&pingDay<=today&&pingDay>=floor?pingDay:end<today?end:today;
}
const formValues=element=>{const form=element.closest('form');return form?Object.fromEntries(new FormData(form)):{};};
// Editors inside sheets stay open after saving, so several links or care notes can go in one after another.
const reopen=selector=>requestAnimationFrame(()=>document.querySelector(selector)?.showPopover?.());

// --- Zápis tréninku (sheet) ------------------------------------------------------------------

let draft=null,dirty=false,previous=new Map(),quickSolo=false,photoFile=null;
const dialog=document.createElement('dialog');
dialog.id='olda-session-dialog';dialog.className='olda-session-dialog';dialog.setAttribute('aria-labelledby','olda-session-title');
document.body.append(dialog);

function refreshPrevious() {
  const state=api.getState();
  previous=new Map(exerciseTimeline(state.entries,{before:draft.date,excludeId:draft.id,today:localDate()}).map(item=>[item.key,item]));
}
const badge=group=>{
  const prev=previous.get(normalizeName(group.name)),kind=group.name.trim()?recordFor(prev,group.rows):'';
  if(kind==='weight')return `<span class="olda-badge is-record">★ rekord +${num(Math.max(...group.rows.map(r=>Number(r.weight)||0))-prev.best.weight)} kg</span>`;
  if(kind==='reps')return '<span class="olda-badge is-record">★ víc opakování</span>';
  if(kind==='same')return '<span class="olda-badge">= minule</span>';
  if(kind==='first')return '<span class="olda-badge">nový cvik</span>';
  return '';
};
const totals=()=>{const named=draft.groups.filter(g=>g.name.trim());return {exercises:named.length,sets:named.reduce((n,g)=>n+g.rows.reduce((m,r)=>m+(Number(r.sets)||0),0),0)};};
const saveLabel=()=>{const t=totals();return t.exercises?`Uložit · ${t.exercises} ${word(t.exercises,'cvik','cviky','cviků')} · ${t.sets} ${word(t.sets,'série','série','sérií')}`:'Uložit trénink';};

function stepper(g,r,key,label,value) {
  return `<span class="olda-step"><button type="button" data-olda="step" data-g="${g}" data-r="${r}" data-k="${key}" data-d="-1" aria-label="Méně: ${label}">−</button><input inputmode="decimal" data-olda-num data-g="${g}" data-r="${r}" data-k="${key}" value="${value==null?'':esc(num(value))}" placeholder="–" aria-label="${label}"><button type="button" data-olda="step" data-g="${g}" data-r="${r}" data-k="${key}" data-d="1" aria-label="Víc: ${label}">+</button><small>${label}</small></span>`;
}
function splitButton(group,g,r){
  const row=group.rows[r];
  if(!splitKind(group.name)&&!row.repsPerSide)return '';
  const count=Number(row.reps),ok=Number.isInteger(count)&&count>0&&count%2===0;
  return `<button type="button" class="side-split" data-olda="sides" data-g="${g}" data-r="${r}" aria-pressed="${!!row.repsPerSide}" ${ok?'':'disabled'}>${ok?(row.repsPerSide?'✓ ':'')+sideText(count/2)+' · '+count+' celkem':'Pro rozdělení zadej sudý počet opakování'}</button>`;
}
function updateSplit(g,r,input=null){
  const row=draft.groups[g].rows[r];
  // Temporarily clearing the field while typing e.g. 12 → 14 keeps the choice.
  if(row.repsPerSide||input?.dataset.split){
    if(input)input.dataset.split='1';
    if(row.reps>0&&Number.isInteger(row.reps/2))row.repsPerSide=row.reps/2;
    else delete row.repsPerSide;
  }
  const holder=dialog.querySelector(`[data-side-row="${g}-${r}"]`);
  if(holder)holder.innerHTML=splitButton(draft.groups[g],g,r);
}
function exerciseCard(group,g) {
  const prev=previous.get(normalizeName(group.name));
  const hint=!group.name.trim()?'Napiš nebo vyber cvik.':prev?`Minule ${stamp(prev.last.date)} · ${prev.last.rows.map(rowText).join(', ')}${prev.best?' · nejvíc '+bestText(prev.best):''}`:'Poprvé v deníku.';
  const sort=draft.groups.length<2?'':`<div class="session-order">
    <button type="button" class="order-grip" data-grip="${g}" aria-label="Přesunout ${esc(group.name)}, pozice ${g+1}. Táhni nebo použij šipky." aria-keyshortcuts="ArrowUp ArrowDown"><svg aria-hidden="true" viewBox="0 0 16 22" width="16" height="22" fill="currentColor"><path d="M4 3h3v3H4zm6 0h3v3h-3zM4 10h3v3H4zm6 0h3v3h-3zM4 17h3v3H4zm6 0h3v3h-3z"/></svg>${g+1}. cvik</button>
    <button type="button" data-olda="up" data-g="${g}" aria-label="Posunout ${esc(group.name)} nahoru" ${g===0?'disabled':''}>↑</button>
    <button type="button" data-olda="down" data-g="${g}" aria-label="Posunout ${esc(group.name)} dolů" ${g===draft.groups.length-1?'disabled':''}>↓</button>
  </div>`;
  return `<article class="olda-ex" data-g="${g}">${sort}<div class="olda-ex-head"><button type="button" class="olda-ex-name" data-replace="${g}" aria-label="Změnit cvik ${esc(group.name)}"><span>${esc(group.name)}</span><i aria-hidden="true">✎</i></button><span data-badge="${g}">${badge(group)}</span><button type="button" class="olda-x" data-olda="remove" data-g="${g}" aria-label="Odebrat cvik">×</button></div><p class="olda-ex-prev">${esc(hint)}</p>${group.rows.map((row,r)=>`<div class="olda-ex-row">${stepper(g,r,'sets','série',row.sets)}<span class="olda-times">×</span>${stepper(g,r,'reps',row.unit==='sec'||timedExercise(group.name)?'sekundy':'opak.',row.reps)}${stepper(g,r,'weight','kg',row.weight)}${group.rows.length>1?`<button type="button" class="olda-x" data-olda="remove-row" data-g="${g}" data-r="${r}" aria-label="Odebrat řádek">×</button>`:''}</div><div class="side-slot" data-side-row="${g}-${r}">${splitButton(group,g,r)}</div>`).join('')}<button type="button" class="olda-link" data-olda="add-row" data-g="${g}">+ další série s jinou vahou</button></article>`;
}

function reposition(from,to){
  const next=moveExercise(draft.groups,from,to);
  if(next===draft.groups)return;
  closePicker();draft.groups=next;dirty=true;
  const list=dialog.querySelector('.olda-ex-list');
  list.innerHTML=next.map(exerciseCard).join('');
  const handle=list.querySelector(`[data-grip="${to}"]`);
  handle?.focus({preventScroll:true});
  handle?.closest('.olda-ex').scrollIntoView({block:'nearest'});
  dialog.querySelector('.order-status').textContent=`${next[to].name} je na pozici ${to+1} z ${next.length}.`;
}
bindReorder(dialog,reposition);
const closePicker=bindPicker(dialog,{
  settings:()=>api.getState().settings,previous:()=>previous,groups:()=>draft.groups,
  describe:last=>stamp(last.date)+' · '+last.rows.map(rowText).join(', '),
  choose:(item,index)=>{
    if(index<0)return addGroup(item.name);
    const group=draft.groups[index];
    if(!group||draft.groups.some((g,i)=>i!==index&&normalizeName(g.name)===normalizeName(item.name)))return;
    if(splitKind(group.name)!==splitKind(item.name))group.rows.forEach(row=>delete row.repsPerSide);
    for(const row of group.rows){if(timedExercise(item.name))row.unit='sec';else delete row.unit;}
    group.name=item.name;group.pattern=item.pattern||patternFor(item.name,api.getState().entries,api.getState().settings);
    dirty=true;renderComposer();
    dialog.querySelector(`[data-replace="${index}"]`)?.focus({preventScroll:true});
  }
});

function renderComposer() {
  closePicker();
  const offset=dialog.querySelector('.olda-session-body')?.scrollTop||0;
  const state=api.getState(),today=localDate(),m=meeting(state,today);
  const ordinal=draft.id?m.ordinals.get(draft.id):null;
  const template=!draft.groups.length?lastTemplate(state.entries,{together:draft.together,before:draft.date,excludeId:draft.id}):null;
  const number=ordinal??(!draft.id&&draft.date>=(m.last?.date||'')?m.next:null);
  const isMilestone=draft.together&&photoDue(number);
  const used=new Set(draft.groups.map(g=>normalizeName(g.name)));
  const frequent=exerciseTimeline(state.entries,{today}).sort((a,b)=>b.sessions.length-a.sessions.length).filter(item=>!used.has(item.key)).slice(0,8);
  dialog.innerHTML=`<form class="olda-session-form"><header class="olda-session-head"><div><p class="eyebrow">${DAY_NAME[weekdayOf(draft.date)].toUpperCase()} ${stamp(draft.date)}${draft.date===today?' · DNES':''}</p><h2 id="olda-session-title">${draft.together?(ordinal?`Společný trénink #${ordinal}`:!draft.id&&draft.date>=(m.last?.date||'')?`Společný trénink #${m.next}`:'Společný trénink'):'Trénink bez Michala'}</h2></div><button type="button" class="olda-round" data-olda="close" aria-label="Zavřít">×</button></header>
    <div class="olda-session-body"><div class="olda-session-meta">${quickSolo?'<span class="olda-tag">Účast potvrzená</span>':`<div class="olda-seg" role="group" aria-label="S kým"><button type="button" data-olda="together" data-value="1" aria-pressed="${draft.together}">S Michalem</button><button type="button" data-olda="together" data-value="0" aria-pressed="${!draft.together}">Sám</button></div>`}<label class="olda-date">Den<input type="date" ${quickSolo?'disabled':''} data-olda-field="date" value="${draft.date}" max="${today}"></label></div>
    ${quickSolo||draft.together?'':`<div class="session-checks legend-choice"><label><input type="checkbox" data-session-check="legendGym" ${draft.legendGym?'checked':''}><span>Legend Gym</span></label><small>Pro propojení se Sílou. U cviků na jednu stranu zadej součet za obě.</small></div>`}
    ${quickSolo?'':`<div class="session-checks" role="group" aria-label="Součást tréninku">${[['didMobility','Mobilita'],['didYtwl','YTWL']].map(([key,title])=>`<label><input type="checkbox" data-session-check="${key}" ${draft[key]?'checked':''}><span>${title}</span></label>`).join('')}</div>`}
    ${isMilestone?photoField(number,photoFile,draft.photoId):''}
    ${template?.groups.length?`<button type="button" class="olda-template" data-olda="template"><b>↺ ${template.together?(draft.together?'Zopakovat minulý společný trénink':'Převzít cviky ze společného tréninku'):'Převzít minulý samostatný trénink'}</b><small>${DAY_SHORT[weekdayOf(template.date)]} ${stamp(template.date)} · ${template.groups.map(g=>esc(g.name)).slice(0,4).join(', ')}${template.groups.length>4?'…':''}</small></button>`:''}
    <span class="order-status" role="status" aria-live="polite"></span><div class="olda-ex-list">${draft.groups.map(exerciseCard).join('')}</div>
    ${pickerField()}
    ${frequent.length?`<div class="olda-quick">${frequent.map(item=>`<button type="button" class="olda-chip-btn" data-olda="add-name" data-name="${esc(item.name)}">+ ${esc(item.name)}</button>`).join('')}</div>`:''}
    ${quickSolo?'':`<fieldset class="olda-energy"><legend>Jak se Olda cítil</legend>${[1,2,3,4,5].map(n=>`<button type="button" data-olda="energy" data-value="${n}" aria-pressed="${draft.energy===n}"><b>${'●'.repeat(n)}</b><span>${ENERGY[n]}</span></button>`).join('')}</fieldset>
    <label class="olda-note-field">${isMilestone?`Vzkaz k ${number}. tréninku`:'Poznámka'}<textarea data-olda-field="note" maxlength="4000" rows="3" placeholder="Co jsme řešili, co šlo dobře, na co příště">${esc(draft.note)}</textarea></label>`}
    <p class="olda-mini-link">Na rozcvičení nebo protažení: <a href="https://mobilita.itfit.cz/" target="_blank" rel="noopener">Atlas mobility ↗</a></p>
    <p class="inline-error" id="olda-session-error" role="alert"></p></div>
    <footer class="olda-session-foot"><button type="button" class="button secondary" data-olda="close">Zrušit</button><button type="button" class="button primary" data-olda="save" id="olda-session-save">${saveLabel()}</button></footer></form>`;
  dialog.querySelector('.olda-session-body').scrollTop=offset;
}

// A historic name-only exercise stays blank until somebody enters the numbers.
const editableRow=r=>r.sets?{sets:r.sets,...(r.unit==='sec'?{unit:'sec'}:{}),reps:r.reps??0,weight:r.weight??0,...(r.repsPerSide?{repsPerSide:r.repsPerSide}:{})}:{sets:null,reps:null,weight:null};
function openSession({id=null,together=true,soloOnly=false,repeat=false}={}) {
  const account=api.getAccount();
  quickSolo=!!(soloOnly&&id&&account.diary&&!account.readOnly);
  if(!quickSolo&&!api.canWrite()){api.notify(account.diary?'Zápis odemkneš tlačítkem „Jen čtení“ nahoře.':'Pro zápis se přihlas tlačítkem nahoře.',true);return;}
  const state=api.getState(),today=localDate();
  let entry=id?state.entries.find(item=>item.id===id):null;
  if(id&&!entry){api.notify('Trénink už v deníku není.',true);return;}
  if(!entry) {
    let date=today;
    if(together){
      const m=meeting(state,today),lastMeet=addDays(today,-((weekdayOf(today)-m.weekday+7)%7));
      if(!state.entries.some(item=>isTraining(item)&&item.together===true&&item.date===lastMeet&&item.workout?.exercises?.length))date=lastMeet;
    }
    entry=state.entries.filter(item=>isTraining(item)&&item.date===date&&(item.together===true)===together).at(-1)||null;
    if(!entry)draft={id:null,date,together,groups:[],energy:null,note:''};
  }
  if(quickSolo&&((account.diary.mode==='owner'&&!editableSolo(entry))||!entry||entry.together||!isTraining(entry)))return;
  photoFile=null;
  if(entry)draft={id:entry.id,date:entry.date,legendGym:entry.legendGym??legendPlace(entry.title),didMobility:!!entry.didMobility,didYtwl:!!entry.didYtwl,photoId:entry.photoId,together:entry.together===true,groups:sessionGroups(entry).filter(g=>g.name).map(g=>({name:g.name,pattern:g.pattern,rows:g.rows.map(editableRow)})),energy:entry.energy??null,note:entry.note||''};
  dirty=false;refreshPrevious();renderComposer();dialog.showModal();
  dialog.querySelector('.olda-session-body').scrollTop=0;
  if(repeat)dialog.querySelector('[data-olda="template"]')?.click();
}

function addGroup(name) {
  name=String(name||'').trim();if(!name)return;
  const key=normalizeName(name);
  if(draft.groups.some(g=>normalizeName(g.name)===key)){api.notify(`${name} už v tréninku je.`);return;}
  const prev=previous.get(key);
  const known=lookupExercise(name),state=api.getState();
  draft.groups.push({name:known?.name||prev?.name||name,pattern:patternFor(name,state.entries,state.settings),rows:prev?prev.last.rows.map(editableRow):[{sets:3,reps:10,weight:0,...(timedExercise(name)?{unit:'sec'}:{})}]});
  dirty=true;renderComposer();
  dialog.querySelector(`.olda-ex[data-g="${draft.groups.length-1}"]`)?.scrollIntoView({block:'nearest'});
}
function updateLive(g) {
  const holder=dialog.querySelector(`[data-badge="${g}"]`);if(holder)holder.innerHTML=badge(draft.groups[g]);
  const save=dialog.querySelector('#olda-session-save');if(save)save.textContent=saveLabel();
}
function closeComposer(force=false) {
  if(!force&&dirty&&!confirm('Zahodit rozepsaný trénink?'))return;
  dirty=false;dialog.close();photoFile=null;dialog.replaceChildren();
}
async function saveComposer(button) {
  const error=dialog.querySelector('#olda-session-error');error.textContent='';button.disabled=true;
  const records=draft.groups.filter(g=>g.name.trim()&&['weight','reps'].includes(recordFor(previous.get(normalizeName(g.name)),g.rows))).length;
  try {
    let saved=null;
    if(photoFile&&draft.together&&dialog.querySelector('[data-session-photo]')){
      const blob=await api.compressPhoto(photoFile);
      const id=crypto.randomUUID();await api.savePhoto(id,blob);
      draft.photoId=id;photoFile=null;
    }
    await api.persist(current=>{
      if(quickSolo&&!current.entries.some(e=>e.id===draft.id&&(api.getAccount().diary?.mode!=='owner'||editableSolo(e))&&isTraining(e)&&!e.together&&!draft.together&&e.date===draft.date))throw new Error('Zápis se změnil. Otevři trénink znovu.');
      const result=saveSession(current,draft,localDate());saved=result.entry;return result.state;
    },{quick:quickSolo});
    offerId=null;
    const m=meeting(api.getState(),localDate()),ordinal=saved.together?m.ordinals.get(saved.id):null;
    const showCelebration=ordinal&&!draft.id;
    closeComposer(true);api.render();
    if(showCelebration)document.querySelector('.olda-hero.is-celebrating')?.scrollIntoView({block:'start'});
    const found=records?say(` · ${records} ${word(records,'rekord','rekordy','rekordů')} ★`,` · Vyzkoumáno: ${records} ${word(records,'rekord','rekordy','rekordů')} ★`):'';
    const wonder=medieval()&&raisesWonder(ordinal)?' · ✦ Div světa postaven!':'';
    api.notify(quickSolo&&api.getAccount().diary?.mode==='owner'?'Tvoje cviky jsou uložené.':`${saved.together?`Zapsáno: společný trénink${ordinal?' #'+ordinal:''}`:'Zapsáno: Olda trénoval sám'}${found}${wonder}`);
  }catch(problem){error.textContent=problem.message;button.disabled=false;}
}

dialog.addEventListener('click',event=>{
  const el=event.target.closest('[data-olda]');if(!el)return;
  const g=Number(el.dataset.g),r=Number(el.dataset.r),kind=el.dataset.olda;
  if(kind==='up'||kind==='down')return reposition(g,g+(kind==='up'?-1:1));
  if(kind==='close')return closeComposer();
  if(kind==='save')return void saveComposer(el);
  if(kind==='together'){draft.together=el.dataset.value==='1';dirty=true;refreshPrevious();renderComposer();return;}
  if(kind==='energy'){const n=Number(el.dataset.value);draft.energy=draft.energy===n?null:n;dirty=true;dialog.querySelectorAll('[data-olda="energy"]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.value)===draft.energy)));return;}
  if(kind==='template'){const t=lastTemplate(api.getState().entries,{together:draft.together,before:draft.date,excludeId:draft.id});if(t){draft.groups=t.groups.map(group=>({name:group.name,pattern:group.pattern,rows:quickSolo&&t.together?[editableRow({})]:group.rows.map(editableRow)}));dirty=true;renderComposer();}return;}
  if(kind==='sides'){
    const row=draft.groups[g].rows[r];
    if(row.repsPerSide)delete row.repsPerSide;
    else if(row.reps>0&&Number.isInteger(row.reps/2))row.repsPerSide=row.reps/2;
    dirty=true;updateSplit(g,r);
    dialog.querySelector(`[data-side-row="${g}-${r}"] button`)?.focus({preventScroll:true});
    return;
  }
  if(kind==='add-name')return addGroup(el.dataset.name);
  if(kind==='remove'){draft.groups.splice(g,1);dirty=true;renderComposer();return;}
  if(kind==='add-row'){const last=draft.groups[g].rows.at(-1);draft.groups[g].rows.push({...last,sets:1});dirty=true;renderComposer();return;}
  if(kind==='remove-row'){draft.groups[g].rows.splice(r,1);dirty=true;renderComposer();return;}
  if(kind==='step'){
    const row=draft.groups[g].rows[r],key=el.dataset.k,d=Number(el.dataset.d),value=Number(row[key])||0;
    const step=key==='weight'?(value+(d>0?0:-0.01)<20?1:2.5):key==='reps'&&row.repsPerSide?2:1,min=key==='sets'?1:0;
    row[key]=Math.max(min,Math.round((value+d*step)*100)/100);dirty=true;
    const input=dialog.querySelector(`[data-olda-num][data-g="${g}"][data-r="${r}"][data-k="${key}"]`);if(input)input.value=num(row[key]);
    if(key==='reps')updateSplit(g,r);
    updateLive(g);
  }
});
dialog.addEventListener('input',event=>{
  const el=event.target;
  if(el.matches('[data-olda-num]')){const value=Number(el.value.replace(',','.'));if(Number.isFinite(value)){draft.groups[el.dataset.g].rows[el.dataset.r][el.dataset.k]=value;dirty=true;if(el.dataset.k==='reps')updateSplit(Number(el.dataset.g),Number(el.dataset.r),el);updateLive(Number(el.dataset.g));}return;}
  if(el.matches('[data-olda-field="note"]')){draft.note=el.value;dirty=true;}
});
dialog.addEventListener('change',event=>{
  const el=event.target;
  if(el.matches('[data-olda-num]')){delete el.dataset.split;return;}
  if(el.matches('[data-session-check]')){draft[el.dataset.sessionCheck]=el.checked;dirty=true;return;}
  if(el.matches('[data-session-photo]')){
    photoFile=el.files[0]||null;dirty=true;
    const label=el.closest('label');
    label.querySelector('small').textContent=photoFile?.name||(draft.photoId?'Fotka je uložená':'Vyfotit se nebo vybrat fotku');
    label.querySelector('b').textContent=photoFile||draft.photoId?'Změnit':'Přidat';
    return;
  }
  if(el.matches('[data-olda-field="date"]')&&el.value){draft.date=el.value;dirty=true;refreshPrevious();renderComposer();return;}
});
dialog.addEventListener('cancel',event=>{event.preventDefault();closeComposer();});
dialog.addEventListener('submit',event=>event.preventDefault());
document.addEventListener('submit',event=>{
  const form=event.target;if(form.id!=='olda-goal-form'&&!form.classList?.contains('olda-form'))return;
  event.preventDefault();form.querySelector('button[data-action]')?.click();
});

// Free text about a week is saved when the field is left.
document.addEventListener('change',async event=>{
  if(event.target.matches?.('[data-legend-day]')){memberDay=event.target.value;api.render();return;}
  const el=event.target;if(!el.matches?.('[data-olda-said]')||!api)return;
  try{await api.persist(current=>answerWeek(current,el.dataset.oldaSaid,{said:el.value},localDate()));if(el.closest('.olda-ask'))askWeek=el.dataset.oldaSaid;api.notify('Uloženo k týdnu '+stamp(el.dataset.oldaSaid)+'.');api.render();}catch(error){api.notify(error.message,true);}
});

const actions={
  ...legendActions(()=>api),
  'olda-attend':async element=>{
    const {date,answer}=element.dataset;
    if(api.getAccount().diary?.mode!=='owner')return;
    element.disabled=true;
    try{
      await api.persist(current=>answerAttendance(current,date,answer,localDate()),{quick:true});
      memberDay=date;api.render();
      api.notify(answer==='yes'?'Hotovo, účast je zapsaná.':answer==='no'?'Tentokrát ne. Trénink se nepočítá.':'Odpověď je zrušená.');
    }finally{element.disabled=false;}
  },
  'olda-notes-jump':async()=>{
    const title=document.querySelector('#desk-notes-title');
    title?.focus({preventScroll:true});
    title?.scrollIntoView({block:'start'});
  },
  'olda-post':async element=>{
    const form=element.closest('form'),{text,area}=formValues(element),mode=api.getAccount().diary?.mode;
    if(!text.trim()){form.elements.text.focus();api.notify('Nejdřív napiš poznámku.',true);return;}
    element.disabled=true;
    try{
      await api.persist(current=>addCollabNote(current,{text,area},mode),{quick:true});
      form.elements.text.value='';form.elements.area.value='jine';
      api.render();api.notify('Poznámka je uložená.');
    }finally{element.disabled=false;}
  },
  'olda-remove-note':async element=>{
    const mode=api.getAccount().diary?.mode;
    if(!confirm('Odebrat tuto poznámku pro oba?'))return;
    await api.persist(current=>removeCollabNote(current,element.dataset.id,mode),{quick:true});
    api.render();api.notify('Poznámka je odebraná.');
  },
  'olda-extra':async element=>openSession({id:element.dataset.id,together:false,soloOnly:true,repeat:element.dataset.repeat==='yes'}),
  'olda-enough':async()=>{offerId=null;api.render();},
  'olda-session':async element=>openSession({id:element.dataset.id||null,together:element.dataset.mode!=='solo'}),
  'olda-ask-next':async()=>{askWeek=null;api.render();},
  'olda-week-open':async element=>{openWeek=openWeek===element.dataset.week?null:element.dataset.week;api.render();},
  'olda-week':async element=>{
    const {week,field}=element.dataset,state=api.getState(),report=(state.settings.weekReports||[]).find(item=>item.week===week)||{};
    const patch=field==='status'?{status:report.status===element.dataset.value?'':element.dataset.value}:field==='approx'?{approx:!report.approx}:{[field]:report[field]===Number(element.dataset.value)?null:Number(element.dataset.value)};
    await api.persist(current=>answerWeek(current,week,patch,localDate()));
    if(element.closest('.olda-ask'))askWeek=week;
    api.render();if(walk.open)renderWalk();
  },
  'olda-note-save':async()=>{
    const text=document.querySelector('#olda-note-text')?.value||'';
    await api.persist(current=>setCoachNote(current,text,localDate()));
    document.querySelector('#olda-note-sheet')?.hidePopover?.();
    api.render();api.notify(text.trim()?'Vzkaz je uložený. Olda ho uvidí nahoře na Středě.':'Vzkaz je smazaný.');
  },
  'olda-ping-week':async element=>{pingWeek=Number(element.dataset.week)||0;pingDay=null;api.render();},
  'olda-ping-day':async element=>{pingDay=element.dataset.date||null;api.render();},
  'olda-ping':async element=>{
    const today=localDate(),date=pingDate(today),together=element.dataset.together==='true',by=who(api.getAccount());
    let result=null;
    await api.persist(current=>{result=ping(current,{kind:'training',date,together,by},today);return result.state;},{quick:true});
    offerId=together?null:result.entry.id;
    api.render();pingNotice(date,together?'společný trénink':'trénink',result.existing);
  },
  'olda-ping-locked':async()=>api.notify('Tento trénink má podrobnosti. Uprav ho v Zápisech.'),
  // A routine day: "yes" is a dated one-tap record, "no" and "reset" are the routine's own answers.
  'olda-plan':async element=>{
    const {slot:slotId,date,answer}=element.dataset,today=localDate(),by=who(api.getAccount());
    if(answer==='yes'){
      let result=null;
      await api.persist(current=>{
        const slot=(current.settings.trainingRoutine||[]).find(item=>item.id===slotId);
        if(!slot)throw new Error('Tento den už v týdenním plánu není.');
        result=ping(current,{kind:'training',date,together:slot.together,title:slot.together?'':slot.label,by},today);return result.state;
      },{quick:true});
      offerId=result.entry.together?null:result.entry.id;
      api.render();pingNotice(date,'',result.existing,{tick:true});return;
    }
    await api.persist(current=>answerTraining(current,slotId,date,answer,today),{quick:true});
    api.render();api.notify(answer==='no'?`Zapsáno: ${DAY_NAME[weekdayOf(date)]} ${stamp(date)} tentokrát ne. Nic se tím nekazí.`:'Vráceno zpět.');
  },
  'olda-plan-undo':async element=>{
    const {id,slot,date}=element.dataset;
    await api.persist(current=>{const entry=current.entries.find(item=>item.id===id);return entry&&isPing(entry)?unping(current,id):answerTraining(current,slot,date,'reset',localDate());},{quick:true});
    api.render();api.notify('Vráceno zpět.');
  },
  'olda-skin':async()=>{
    const on=!medieval();
    try{localStorage.setItem(SKIN_KEY,on?'medieval':'classic');}catch{}
    applySkin(on);api.render();
    api.notify(on?'Středověk zapnut. Vzhled patří tomuto zařízení, data se nemění.':'Zpět na klasický vzhled.');
  },
  'olda-ics':async()=>{
    const m=meeting(api.getState(),localDate());
    const url=URL.createObjectURL(new Blob([meetingCalendar({weekday:m.weekday,time:meetTime(m),title:'Trénink Olda × Michal'})],{type:'text/calendar;charset=utf-8'}));
    const link=Object.assign(document.createElement('a'),{href:url,download:'trenink-olda-michal.ics'});
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
    api.notify(`Otevři stažený soubor a kalendář přidá opakovanou událost: ${DAY_EVERY[m.weekday]} v ${clock(meetTime(m))}.`);
  },
  'olda-time-save':async element=>{
    const {time}=formValues(element),m=meeting(api.getState(),localDate());
    await api.persist(current=>setMeetingTime(current,time));
    document.querySelector('#olda-time-sheet')?.hidePopover?.();api.render();api.notify(`Uloženo: ${DAY_EVERY[m.weekday]} v ${clock(time)}.`);
  },
  'olda-ping-cardio':async element=>{
    const today=localDate(),date=pingDate(today),type=element.dataset.type,label=PING_CARDIO.find(item=>item.type===type)?.label||'Kardio';
    const existing=dayRecord(api.getState(),date).cardio.filter(entry=>entry.type===type);
    if(existing.length){
      const own=existing.find(isPing);
      if(!own){api.notify(`${label} je zapsané s podrobnostmi. Uprav ho v Zápisech.`);return;}
      await api.persist(current=>unping(current,own.id),{quick:true});api.render();api.notify(`${label} odebráno.`);return;
    }
    await api.persist(current=>ping(current,{kind:'cardio',type,date,by:who(api.getAccount())},today).state,{quick:true});
    api.render();pingNotice(date,label.toLowerCase(),false);
  },
  'olda-unping':async element=>{await api.persist(current=>unping(current,element.dataset.id),{quick:true});api.render();api.notify('Vráceno zpět.');},
  'olda-ping-habit':async element=>{
    const today=localDate(),date=pingDate(today);
    await api.persist(current=>({...current,settings:{...current.settings,...toggleHabit(current.settings,element.dataset.habitId,date,today)},onboardingComplete:true}),{quick:true});
    api.render();
  },
  'olda-walk':async()=>openWalk(),
  'olda-walk-step':async element=>{
    const step=walkSteps[walkIndex],move=element.dataset.move;
    if(step?.type==='quest'&&move!=='next'){
      const patch=move==='done'?{status:'done'}:move==='drop'?{status:'dropped'}:{agenda:move==='later'};
      await api.persist(current=>updateQuest(current,step.id,patch,localDate()));
      if(move==='done')walkDone++;
    }
    walkIndex++;renderWalk();api.render();
  },
  'olda-walk-add':async element=>{
    const {title,'walk-owner':owner}=formValues(element);
    if(!String(title||'').trim()){api.notify('Napiš, co má být do příště.',true);return;}
    await api.persist(current=>addQuest(current,{title,owner:owner||'spolu',area:'jine',agenda:true},localDate()).state);
    renderWalk();api.render();api.notify('Přidáno na příští setkání.');
  },
  'olda-walk-close':async()=>{walk.close();api.render();},
  'olda-quest-add':async element=>{
    const {title,owner,area,agenda:onAgenda}=formValues(element);
    if(!String(title||'').trim()){api.notify('Napiš název úkolu.',true);return;}
    await api.persist(current=>addQuest(current,{title,owner,area,agenda:onAgenda==='on'},localDate()).state);
    api.render();api.notify(onAgenda==='on'?'Úkol je na příštím setkání.':'Úkol je v seznamu.');
    document.querySelector('.olda-quest-add input[name="title"]')?.focus();
  },
  'olda-quest-done':async element=>{
    const q=(api.getState().settings.quests||[]).find(item=>item.id===element.dataset.id);if(!q)return;
    const done=q.status!=='done';
    await api.persist(current=>updateQuest(current,q.id,{status:done?'done':'open'},localDate()));
    api.render();if(done)api.notify(`★ Splněno: ${q.title}`);
  },
  'olda-quest-agenda':async element=>{
    const q=(api.getState().settings.quests||[]).find(item=>item.id===element.dataset.id);if(!q)return;
    await api.persist(current=>updateQuest(current,q.id,{agenda:!q.agenda},localDate()));api.render();
  },
  'olda-quest-remove':async element=>{
    const q=(api.getState().settings.quests||[]).find(item=>item.id===element.dataset.id);
    if(!q||!confirm(`Smazat úkol „${q.title}“?`))return;
    await api.persist(current=>removeQuest(current,q.id));api.render();
  },
  'olda-request':async element=>{
    let quest=null;
    await api.persist(current=>{const result=quickRequest(current,element.dataset.kind,formValues(element),localDate());quest=result.quest;return result.state;});
    api.render();api.notify(`Zapsáno pro Michala: ${quest.title}`);
  },
  'olda-log-add':async element=>{
    await api.persist(current=>addLog(current,formValues(element),localDate()));
    api.render();reopen('.olda-sheet.olda-log-editor');api.notify('Údržba je zapsaná.');
  },
  'olda-log-remove':async element=>{
    if(!confirm('Smazat tento záznam údržby?'))return;
    const inSheet=!!element.closest('.olda-log-editor');
    await api.persist(current=>removeLog(current,element.dataset.id));api.render();if(inSheet)reopen('.olda-sheet.olda-log-editor');
  },
  'olda-link-add':async element=>{
    await api.persist(current=>saveLink(current,formValues(element)));
    api.render();reopen('.olda-sheet.olda-links-editor');api.notify('Odkaz je přidaný.');
  },
  'olda-link-remove':async element=>{
    if(!confirm('Odebrat tento odkaz?'))return;
    await api.persist(current=>removeLink(current,element.dataset.id));api.render();reopen('.olda-sheet.olda-links-editor');
  },
  'olda-greeting-save':async element=>{
    const values=formValues(element);
    await api.persist(current=>setGreeting(current,values,localDate()));
    api.render();api.notify(String(values.text||'').trim()?'Přání je uložené.':'Přání je smazané.');
  },
  'olda-goal-save':async element=>{
    const form=element.closest('form');
    await api.persist(current=>setWeekGoal(current,{since:form.since.value,target:Number(form.target.value)},localDate()));
    api.render();api.notify('Mapa týdnů je nastavená.');
  },
};

window.ITFIT_ORIGINAL={
  routes,
  photoChronicle,
  catalog:settings=>exerciseOptions(settings),
  searchExercises,
  views:{lifts:'Cviky',together:'Spolu','it-digi':'IT – Digi'},
  allowView:(view,account)=>view!=='it-digi'||canReadDigi(account),
  keepView:(view,account)=>view==='it-digi'&&document.querySelector('#view-content itfit-digi')?.matchesAccount(account),
  moreViews:['plan','modules','settings','diary','chronicle'],
  nav:{overview:'flame',stats:'calendar',lifts:'dumbbell',together:'sparkles','it-digi':'shield',more:'layers'},
  labels:{overview:'Středa',stats:'Týdny',lifts:'Cviky',together:'Spolu',diary:'Zápisy',chronicle:'Kronika',more:'Více',plan:'Tvůj plán',modules:'Návyky a moduly',settings:'Cíle a nastavení'},
  render:{overview:renderStreda,stats:renderWeeks,lifts:renderLifts,together:renderSpolu,
    'it-digi':(_,account)=>canReadDigi(account)?'<itfit-digi></itfit-digi>':''},
  actions,
  connect(value){api=value;registerDigi(api);},
  overview(state,account) {
    presentationRequested=false;offerId=null;memberDay=null;
    return privateWelcome(account);
  },
  more(state,account,ctx) {
    const item=(href,symbol,title,text)=>`<a class="olda-row" href="${href}"><span class="olda-row-icon">${ctx.icon(symbol)}</span><span>${title}<small>${text}</small></span><span class="olda-chev">›</span></a>`;
    if(account.diary?.mode==='owner')return `<div class="olda-hello"><p class="eyebrow">MŮJ DENÍK</p><h1>Více</h1></div>
      <nav class="olda-list" aria-label="Deník">${item('#chronicle','image','Kronika','Fotky a společné milníky')}${item('#diary','book','Všechny zápisy','Aktivity podle data')}${item('#together','sparkles','Spolu','Náš digitální prostor')}</nav>
      ${legendCard(api,account)}
      <nav class="olda-list" aria-label="Účet a aplikace"><button class="olda-row" data-action="install-app"><span class="olda-row-icon">${ctx.icon('download')}</span>Přidat na plochu mobilu</button><button class="olda-row" data-action="logout-account"><span class="olda-row-icon">${ctx.icon('shield')}</span>Odhlásit se</button></nav>`;
    return `<div class="olda-hello"><p class="eyebrow">NASTAVENÍ A NÁSTROJE</p><h1>Více</h1></div>
      ${legendCard(api,account)}
      <nav class="olda-list" aria-label="Deník">${item('#diary','book','Všechny zápisy','Každý pohyb podle data, kardio, kolo, chůze')}${item('#chronicle','image','Kronika','Každý desátý společný trénink, fotky a další vzpomínky')}</nav>
      <nav class="olda-list" aria-label="Od Michala"><a class="olda-row" href="https://mobilita.itfit.cz/" target="_blank" rel="noopener"><span class="olda-row-icon">${ctx.icon('movement')}</span><span>Atlas mobility<small>Cviky na rozhýbání a hotové sestavy · zdarma</small></span><span class="olda-chev" aria-hidden="true">↗</span></a></nav>
      <nav class="olda-list" aria-label="Plán a návyky">${item('#plan','calendar','Tvůj plán','Týdenní rytmus, osobní plán s Michalem')}${item('#modules','layers','Návyky a moduly','Pohyb, regenerace, kroky, vlastní údaje')}${item('#settings','target','Cíle a nastavení','Cíle, volnější režim, poměry sérií')}</nav>
      <nav class="olda-list" aria-label="Vzhled"><button class="olda-row" data-action="olda-skin" aria-pressed="${medieval()}"><span class="olda-row-icon">${ctx.icon('shield')}</span><span>Vzhled: ${medieval()?'Středověk':'Klasický'}<small>${medieval()?'Hrad, éry, suroviny a Div světa. Klepnutím zpět na klasický.':'Zpět na středověký: éry podle společných tréninků, suroviny a Div světa'}</small></span><span class="olda-chev" aria-hidden="true">${medieval()?'✦':'›'}</span></button></nav>
      <nav class="olda-list" aria-label="Účet a aplikace">${item('#settings','shield','Účet a data','Přihlášení, záloha, historie změn')}<button class="olda-row" data-action="install-app"><span class="olda-row-icon">${ctx.icon('download')}</span><span>Do mobilu<small>Přidat Oldův deník na plochu</small></span><span class="olda-chev">›</span></button></nav>
      <p class="olda-hint">ITFIT · Olda 4.0 · Píšeme to spolu.</p>`;
  }
};

document.querySelector('#app').innerHTML=`<div class="shell"><aside class="sidebar"><a class="brand" href="#overview" aria-label="ITFIT, Oldova středa"><svg class="mark" viewBox="0 0 30 30" aria-hidden="true"><path stroke="currentColor" stroke-width="4" d="M4 25V5h21M4 15h16"/></svg><span>IT<b>FIT</b></span></a><p class="sidebar-label">TVŮJ OSOBNÍ PROSTOR</p><nav class="nav" id="main-nav" aria-label="Hlavní navigace"></nav><div class="sidebar-bottom"><button id="settings-nav" class="nav-item" data-view="settings" hidden></button><button id="demo-toggle" hidden></button><div class="client-chip sidebar-profile"><span class="avatar">O</span><div><strong>Olda 4.0</strong><small id="account-profile">Píšeme to spolu.</small></div></div></div></aside><div class="main-wrap"><header class="topbar"><a class="brand olda-topbrand" href="#overview" aria-label="ITFIT, Oldova středa"><svg class="mark" viewBox="0 0 30 30" aria-hidden="true"><path stroke="currentColor" stroke-width="4" d="M4 25V5h21M4 15h16"/></svg><span>IT<b>FIT</b></span></a><div class="crumb">${original.icon('spark')}<strong>Olda 4.0</strong><span>/</span><span id="breadcrumb-current">Středa</span></div><div class="top-actions"><span class="badge" id="privacy-label" hidden>JEN TVOJE KAPITOLA</span><button id="install-app" class="small-btn" data-action="install-app" hidden>${original.icon('mobile')}Do mobilu</button><button class="coach-entry olda-mode" data-action="open-account" aria-pressed="false"><span class="olda-dot"></span><span class="olda-mode-label">Přihlásit k zápisu</span></button></div></header><div id="pwa-status"></div><div id="pwa-update"></div><div id="account-status"></div><div id="demo-banner" hidden></div><main id="main" class="page"><div id="view-content"></div></main><footer class="footer"><span>ITFIT · Olda 4.0<br>Píšeme to spolu.</span></footer></div></div><button class="olda-fab" data-action="add"><span aria-hidden="true">+</span><span>Zapsat</span></button>`;
document.querySelector('#toast').className='toast hidden';

// One clear switch replaces the old arrow: signed in = toggle shared writing, signed out = log in.
document.addEventListener('click',event=>{
  const entry=event.target.closest('.coach-entry');
  if(entry&&api.getAccount().diary?.mode==='coach'&&document.querySelector('#account-profile').dataset.signedIn==='true') {
    event.stopImmediatePropagation();document.body.classList.toggle('olda-editing');
    window.dispatchEvent(new Event('olda-editing'));
  }
});

// Step-by-step entry for other activities: what, when and with whom, then optional details.
const entryDialog=document.querySelector('#entry-dialog'),form=document.querySelector('#entry-form');
if(entryDialog&&form){
  const steps=document.createElement('div');steps.className='olda-steps';
  steps.innerHTML=['Co','Kdy a s kým','Podrobnosti'].map((label,index)=>`<button type="button" data-olda-step="${index+1}"><i></i><span>${label}</span></button>`).join('');
  const kinds=document.createElement('div');kinds.className='olda-kinds';
  form.prepend(steps,kinds);
  const actionsBar=form.querySelector('.form-actions');
  const back=document.createElement('button');back.type='button';back.className='button secondary olda-back';back.textContent='Zpět';
  const more=document.createElement('button');more.type='button';more.className='button secondary olda-more';more.textContent='Podrobnosti';
  actionsBar.prepend(back);actionsBar.querySelector('#save-entry').before(more);
  const type=form.querySelector('#entry-type');
  const setStep=step=>{
    form.dataset.step=String(step);
    steps.querySelectorAll('button').forEach(button=>button.classList.toggle('is-on',Number(button.dataset.oldaStep)<=step));
    if(step===3){form.querySelector('#entry-details').open=true;form.querySelectorAll('.exercise-library, #mobility-fields>details').forEach(details=>details.open=true);}
    if(step===1){
      kinds.innerHTML=[...type.options].filter(option=>option.value).map(option=>`<button type="button" data-olda-kind="${esc(option.value)}" aria-pressed="${option.value===type.value}">${esc(option.textContent)}</button>`).join('');
    }
    entryDialog.querySelector('.dialog-body')?.scrollTo?.(0,0);
  };
  steps.addEventListener('click',event=>{const button=event.target.closest('[data-olda-step]');if(button&&type.value)setStep(Number(button.dataset.oldaStep));});
  kinds.addEventListener('click',event=>{
    const button=event.target.closest('[data-olda-kind]');if(!button)return;
    type.value=button.dataset.oldaKind;type.dispatchEvent(new Event('change',{bubbles:true}));setStep(2);
  });
  back.addEventListener('click',()=>setStep(Math.max(1,Number(form.dataset.step)-1)));
  more.addEventListener('click',()=>setStep(3));
  // A new entry starts at the first step; an existing one opens on its date and company.
  new MutationObserver(()=>{if(entryDialog.open)setStep(/upravit/i.test(entryDialog.querySelector('#entry-heading')?.textContent||'')?2:1);}).observe(entryDialog,{attributes:true,attributeFilter:['open']});
}
await import('./tempo-app.js');
