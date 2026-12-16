// The member has only a dated solo check-in. Never infer a joint session from a tap.
import {isTraining} from '../../../domain.mjs';
import {trainingRoutineWeek,answerTraining} from '../../../training-routine.mjs';
import {addDays,mondayOf,dayRecord,ping,isPing,unping,plainSession,jointHighlights,seasonWeeks,seasonTotals,exerciseTimeline} from '../../../week-log.mjs';
import {realm} from '../../../realm.mjs';
import {digitalWork} from '../../../collab.mjs';

export const editableSolo=e=>!!e&&e.by==='owner'&&isTraining(e)&&!e.together;
export function attendanceDays(state,today){
  const monday=mondayOf(today);
  const slots=[monday,addDays(monday,-7)].flatMap(day=>trainingRoutineWeek(state,new Date(day+'T12:00:00'),today).slots);
  const days=[];
  for(let i=0;i<7;i++){
    const date=addDays(today,-i),found=dayRecord(state,date);
    const plan=slots.filter(s=>s.date===date),slot=plan.find(s=>!s.together);
    const entry=found.solo[0];
    if(!entry&&(found.joint.length||plan.some(s=>s.together)))continue;
    days.push({date,slot,entry,status:entry?'done':slot?.status||'pending'});
  }
  return days;
}

export function answerAttendance(state,date,answer,today){
  const day=attendanceDays(state,today).find(d=>d.date===date);
  if(!day)throw new Error('Zvol den svého samostatného tréninku.');
  const {entry,slot,status}=day;
  if(answer==='undo'&&editableSolo(entry)&&isPing(entry)&&plainSession(entry))return unping(state,entry.id);
  if(entry)throw new Error('Tento trénink už je zapsaný.');
  if(answer==='yes'&&status==='pending')return ping(state,{date,kind:'training',title:slot?.label||'Legend Gym',by:'owner'},today).state;
  if(slot&&((answer==='no'&&status==='pending')||(answer==='reset'&&status==='missed')))return answerTraining(state,slot.id,date,answer,today);
  throw new Error('Odpověď se změnila. Zkontroluj prosím vybraný den.');
}

function attendance(state,today,selected,{esc,stamp,dayLabel}){
  const days=attendanceDays(state,today);
  const day=days.find(d=>d.date===selected)||days.find(d=>d.slot||d.entry)||days[0];
  if(!day)return '';
  const {entry,status,slot,date}=day;
  const options=days.map(d=>`<option value="${d.date}" ${d===day?'selected':''}>${dayLabel(d.date)} ${stamp(d.date)}${today===d.date?' · dnes':''}${d.status==='done'?' ✓':d.status==='missed'?' · nebyl':d.slot?' · v plánu':''}</option>`).join('');
  const button=(label,answer,cls='olda-link')=>`<button class="${cls}" data-action="olda-attend" data-date="${date}" data-answer="${answer}">${label}</button>`;
  let content='';
  if(status==='done'){
    const own=editableSolo(entry);
    content=`<div class="member-result"><b>✓ Účast zapsaná</b>${own&&isPing(entry)&&plainSession(entry)?button('Vzít zpět','undo'):''}</div>
    ${own?`<button class="button secondary" data-action="olda-extra" data-id="${esc(entry.id)}">${entry.workout?.exercises?.length?'Moje cviky':'Doplnit cviky'} ›</button>`:''}`;
  }else if(status==='missed'){
    content=`<div class="member-result"><b>Tentokrát ne</b>${button('Změnit odpověď','reset')}</div>`;
  }else{
    content=`<div class="member-choice">${button('Byl jsem','yes','button primary')}\n      ${slot?button('Nebyl jsem','no','button secondary'):''}</div>`;
  }
  return `<section class="olda-card member-attend"><div><p class="eyebrow">MŮJ TRÉNINK</p><h2>${esc(slot?.label||entry?.title||'Legend Gym')}</h2></div>
    <select aria-label="Den samostatného tréninku" data-legend-day>${options}</select>${content}</section>`;
}

const symbols={
  crown:'M10 15l6 5 5-9 5 9 6-5-3 12H13zM14 30h14',
  star:'M21 10l3 7 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1z',
  check:'M11 21l7 7 13-14'
};
function medal(symbol,value,title,href){
  return `<a class="member-medal is-${symbol}" href="${href}"><svg viewBox="0 0 42 48" aria-hidden="true">
    <path d="M2 7L21 1 40 7V22Q40 36 21 46 2 36 2 22Z" fill="currentColor" stroke="currentColor"/>
    <path d="M5 9L21 4 37 9V22Q37 34 21 43 5 34 5 22Z" fill="#211c20"/>
    <path d="M21 5L36 10V22Q36 33 21 42" fill="currentColor" opacity=".14"/>
    <path d="${symbols[symbol]}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>
    <span><b>${value}</b><small>${title}</small></span></a>`;
}

export function deskLink(state,today,{esc,icon,word}){
  const {open,notes,pinned}=digitalWork(state,today),latest=notes[0];
  const sub=latest?`${latest.author==='olda'?'Olda':'Michal'} · ${esc(latest.text.slice(0,100))}`:pinned[0]?`Příště · ${esc(pinned[0].title)}`:'Web, sítě a prezentace';
  return `<a href="#together" class="olda-card member-desk"><span class="desk-emblem">${icon('sparkles')}</span><span><small>SPOLU · ${open.length} ${word(open.length,'BOD','BODY','BODŮ')}</small><b>Náš digitální prostor</b><span>${sub}</span></span><i aria-hidden="true">›</i></a>`;
}

export function memberHome(state,m,week,ctx,ui){
  const {today}=ctx,{esc,stamp,word,dayLabel,selected,salutation,time}=ui;
  const r=realm(m.count),h=jointHighlights(state,today,m);
  const trophies=seasonTotals(seasonWeeks(state,today)).weeksMet;
  const records=exerciseTimeline(state.entries,{today}).reduce((n,item)=>n+item.records,0);
  const since=state.settings.trainingHistory?.startDate?.slice(0,4);
  const meeting=m.todayEntry?'Dnes máme odtrénováno':`${m.daysUntil===0?'Dnes':dayLabel(m.date).replace(/^./,c=>c.toUpperCase())} ${stamp(m.date)} v ${time}`;
  const hero=`<section class="member-castle citadel"><div class="member-hello"><p class="eyebrow">${esc(r.era.toUpperCase())} · ${h.celebrate?'MILNÍK':h.returning?'VÍTEJ ZPÁTKY':'TVŮJ PŘEHLED'}</p>
    <h1>Ahoj, ${esc(salutation)}!</h1><strong>${m.count}</strong>
    <p>${word(m.count,'společný trénink','společné tréninky','společných tréninků')}${since?' od roku '+esc(since):''}</p></div>
    <div class="member-goal"><div><b>${r.goal} · #${r.goalAt}</b><span>Zbývá ${r.left}</span></div>
    <progress aria-label="Cesta k další metě" max="1" value="${r.progress}"></progress>
    <a href="#chronicle">${ctx.icon('image')} Další fotka do kroniky při #${h.nextPhoto} <span>›</span></a></div>
    <div class="member-week"><a href="#stats">Tento týden <b>${week.approx&&week.solo>week.soloDated?'≈ ':''}${week.total} z ${week.target}${week.met?' ★':''}</b></a><span>${meeting}</span></div></section>`;
  const honors=`<section class="member-awards" aria-label="Ocenění">
    ${medal('crown',r.era,'Dosažená éra','#chronicle')}
    ${medal('star',records,word(records,'Osobní rekord','Osobní rekordy','Osobních rekordů'),'#lifts')}
    ${medal('check',trophies,word(trophies,'Splněný týden','Splněné týdny','Splněných týdnů'),'#stats')}</section>`;
  return `<div class="member-overview">${hero}${honors}<div class="member-actions">${attendance(state,today,selected,ui)}${deskLink(state,today,{...ui,icon:ctx.icon})}</div></div>`;
}
