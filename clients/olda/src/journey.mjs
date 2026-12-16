import {sideText} from '../../../exercise-index.mjs';
import {FIRST_WONDER,raisesWonder,realm,roman} from '../../../realm.mjs';
import {isTraining} from '../../../domain.mjs';
import {exerciseTimeline,jointHighlights,sessionGroups} from '../../../week-log.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=date=>`${+date.slice(8)}. ${+date.slice(5,7)}.`;
const amount=value=>Number(value).toLocaleString('cs-CZ',{maximumFractionDigits:2});
const word=(n,one,few,many)=>n===1?one:n>=2&&n<=4?few:many;
const heading=n=>word(n,'trénink','tréninky','tréninků');

export function privateWelcome(account){
  const different=!!account.user;
  return `<section class="citadel welcome">
    <div class="citadel-inner"><div class="journey-rule">ITFIT <i>✦</i> OLDA 4.0</div>
    <h1>Oldo, vítej<br>zpátky.</h1>
    <p>${different?'Tenhle účet nemá přístup k deníku. Přihlas se účtem, který používáš s Michalem.':'Tvoje tréninky, osobní rekordy a společné vzpomínky s Michalem.'}</p>
    <button class="button primary" data-action="open-account">${different?'Změnit účet':'Přihlásit se'} <span aria-hidden="true">→</span></button>
    <small>Soukromý deník pro tebe a Michala.${different?'':' Na vlastním zařízení zůstaneš přihlášený až 14 dní.'}</small></div></section>`;
}

export function sessionChecks(entry) {
  if(!entry.didMobility&&!entry.didYtwl)return '';
  return `<div class="session-done">${entry.didMobility?'<span>✓ Mobilita</span>':''}${entry.didYtwl?'<span>✓ YTWL</span>':''}</div>`;
}

export function soloOptions(entry,template){
  const id=esc(entry.id);
  return `<section class="solo-options">
    <div role="status"><b>✓ Účast zapsaná</b> · ${stamp(entry.date)}</div>
    <p>${esc(entry.title||'Samostatný trénink')} už se počítá. Cviky můžeš přidat i později.</p>
    <div><button class="button secondary" data-action="olda-extra" data-id="${id}">Doplnit cviky</button>
    ${template?.groups.length?`<button class="button secondary" data-action="olda-extra" data-repeat="yes" data-id="${id}">${template.together?'Převzít cviky ze společného':'Zopakovat minulý trénink'}</button>`:''}
    <button class="olda-link" data-action="olda-enough">Hotovo, dnes stačí účast</button></div>
  </section>`;
}

export function journeyHero(highlights,m,medieval){
  const {last,gap,returning,celebrate}=highlights;
  if(!celebrate&&!returning)return '';
  const count=m.ordinals.get(last.id)||m.count;
  const {left,goal}=realm(count);
  const title=celebrate?(medieval&&raisesWonder(count)?'Div světa stojí!':count===10?'První desítka!':'Další desítka!'):(medieval?'Návrat do říše':'Zase spolu');
  const message=celebrate?`Oldo, tohle je náš ${count}. společný trénink.${returning?' Po '+gap+' dnech zase spolu.':''}`:`Po ${gap} dnech zase spolu.${goal==='Div světa'?' Do Divu světa '+(left===1?'zbývá':left<=4?'zbývají':'zbývá')+' '+left+' '+heading(left)+'.':''}`;
  return `<div class="olda-hero-copy celebration"><p class="journey-rule">${stamp(last.date)} <i>✦</i> SPOLEČNÝ TRÉNINK</p>
    <h1 class="olda-hero-title"><span>${title}</span><strong>#${count}</strong>${medieval?`<small class="olda-roman" aria-hidden="true">${roman(count)}</small>`:''}</h1>
    <p class="olda-hero-sub">${message}</p>${sessionChecks(last)}</div>`;
}

const setLabel=top=>top?`${top.weight?amount(top.weight)+' kg':'vlastní váha'}${top.reps?' × '+top.reps+(top.unit==='sec'?' s':''):''}${top.repsPerSide?'<small>'+sideText(top.repsPerSide)+'</small>':''}`:'—';
export function progressPanel(progress,today){
  if(!progress?.rows.length)return '';
  const {rows,date,together}=progress;
  const renderRow=({name,now,previous})=>{
    const record=now.record==='weight'||now.record==='reps';
    const current=now.top,prev=previous?.top;
    const weight=current&&prev?current.weight-prev.weight:0;
    const reps=current&&prev?current.reps-prev.reps:0;
    const gain=weight>0?'+'+amount(weight)+' kg':!weight&&reps>0?'+'+reps+' opak.':'';
    return `<tr><th scope="row">${esc(name)}${record?'<span class="olda-star" aria-label="Osobní rekord"> ★</span>':''}</th>
      <td>${setLabel(prev)}${prev?`<small>${stamp(previous.date)}</small>`:''}</td>
      <td>${current?setLabel(current):'<small>Bez údajů</small>'}${gain?`<small class="progress-gain">${gain}</small>`:current&&!prev?'<small>První měření</small>':''}</td></tr>`;
  };
  return `<section class="olda-card lift-progress"><div class="olda-card-head">
    <div><p class="eyebrow">${together?'SPOLU':'SÁM'} · ${stamp(date)}</p><h2>Jak se daří ve cvicích</h2></div>
    <a class="olda-link" href="#lifts">Historie ›</a></div>
    <table><thead><tr><th>Cvik</th><th>Minule</th><th>${date===today?'Dnes':'Naposledy'}</th></tr></thead>
    <tbody>${rows.map(renderRow).join('')}</tbody></table>
    <p class="olda-hint">Nejtěžší série v každém tréninku. ★ označuje osobní rekord.</p></section>`;
}

const camera='<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/><path d="M18 9h1"/></svg>';

export function photoReminder({nextPhoto,untilPhoto},link=true){
  const soon=untilPhoto===1;
  const when=soon?'Příště se spolu vyfoťte':`Za ${untilPhoto} ${word(untilPhoto,'společný trénink','společné tréninky','společných tréninků')}`;
  const content=`${camera}<span><b>Další společná fotka #${nextPhoto}</b><small>${when}</small></span>`;
  return link?`<a class="photo-reminder${soon?' photo-soon':''}" href="#chronicle">${content}<strong>Kronika ›</strong></a>`:
    `<div class="photo-reminder${soon?' photo-soon':''}">${content}</div>`;
}

export function photoField(number,file,photoId){
  const label=file?esc(file.name):photoId?'Fotka je uložená':'Vyfotit se nebo vybrat fotku';
  return `<label class="session-photo">
    ${camera}<span>Společná fotka k #${number}<small>${label}</small></span>
    <b>${file||photoId?'Změnit':'Přidat'}</b>
    <input type="file" accept="image/jpeg,image/png,image/webp" data-session-photo aria-label="Společná fotka k #${number}">
  </label>`;
}

export function milestoneCard({entry,number},state,ctx,{inAlbum=false}={}){
  const since=state.settings.trainingHistory?.startDate?.slice(0,4);
  const wonder=raisesWonder(number);
  const sets=sessionGroups(entry).flatMap(g=>g.rows).reduce((n,r)=>n+Number(r.sets||0),0);
  let recap='';
  if(wonder&&!inAlbum){
    const timeline=exerciseTimeline(state.entries,{today:entry.date});
    const records=timeline.reduce((n,i)=>n+i.records,0);
    recap=`<div class="wonder-numbers"><span><b>${timeline.length}</b>${word(timeline.length,'cvik','cviky','cviků')} v deníku</span><span><b>${records}</b>${word(records,'rekord','rekordy','rekordů')} do #${number}</span><span><b>${sets||'—'}</b>${word(sets,'série','série','sérií')} při #${number}</span></div>`;
  }
  const action=isTraining(entry)?'olda-session':'edit';
  return `<section class="olda-card wonder-card${inAlbum?' photo-memory':''}${wonder?' is-wonder':''}">
    <div class="journey-rule">${since&&!inAlbum?'SPOLU OD ROKU '+since+' <i>✦</i> ':''}${stamp(entry.date)} ${entry.date.slice(0,4)}</div>
    <h2>${inAlbum?'Spolu #'+number:number+' společných tréninků'}</h2>
    ${wonder?`<p>${number===FIRST_WONDER?'První Div světa je postavený. Vítej v Království, Oldo!':'Další Div světa stojí!'}</p>`:''}
    ${entry.photoId?`<img data-photo="${esc(entry.photoId)}" alt="Olda a Michal při ${number}. tréninku">`:
      `<div class="photo-space">${camera} <span>${ctx.canWrite?'Společnou fotku můžete doplnit i později.':'Místo pro společnou fotku'}</span></div>`}
    ${entry.note?`<blockquote>${esc(entry.note)}</blockquote>`:''}
    ${inAlbum?sessionChecks(entry):recap}
    <div class="wonder-buttons">
      ${!inAlbum?'<a class="olda-link" href="#chronicle">Naše fotky v kronice ›</a>':''}
      ${wonder?'<a class="olda-link" href="#stats">Naše cesta po letech ›</a>':''}
      ${ctx.canWrite?`<button type="button" class="button secondary" data-action="${action}" data-id="${esc(entry.id)}">Fotka a vzkaz k #${number}</button>`:''}
    </div>
  </section>`;
}

export function photoChronicle(state,ctx){
  const highlights=jointHighlights(state,ctx.today);
  const ids=new Set(highlights.milestones.map(m=>m.entry.id));
  const cards=highlights.milestones.map(m=>milestoneCard(m,state,ctx,{inAlbum:true})).join('');
  return {ids,html:`<section class="photo-album" aria-label="Naše desítky">
    <div class="photo-intro"><div><h2>Naše desítky</h2><p>Jedna společná fotka po každých deseti trénincích.</p></div>
    ${photoReminder(highlights,false)}</div>
    ${cards?`<div class="photo-grid">${cards}</div>`:''}
  </section>`};
}
