import {realm,roman} from '../../../realm.mjs';
import {exerciseTimeline,sessionGroups} from '../../../week-log.mjs';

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
    <small>Soukromý deník pro tebe a Michala</small></div></section>`;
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
  const title=celebrate?(medieval?'Div světa stojí!':'Máme jich 150!'):(medieval?'Návrat do říše':'Zase spolu');
  const message=celebrate?'Oldo, tohle je náš 150. společný trénink.':`Po ${gap} dnech zase spolu.${goal==='Div světa'?' Do Divu světa '+(left===1?'zbývá':left<=4?'zbývají':'zbývá')+' '+left+' '+heading(left)+'.':''}`;
  return `<div class="olda-hero-copy celebration"><p class="journey-rule">${stamp(last.date)} <i>✦</i> SPOLEČNÝ TRÉNINK</p>
    <h1 class="olda-hero-title"><span>${title}</span><strong>#${count}</strong>${medieval?`<small class="olda-roman" aria-hidden="true">${roman(count)}</small>`:''}</h1>
    <p class="olda-hero-sub">${message}</p>${sessionChecks(last)}</div>`;
}

const setLabel=top=>top?`${top.weight?amount(top.weight)+' kg':'vlastní váha'}${top.reps?' × '+top.reps:''}`:'—';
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

export function milestoneCard(entry,state,ctx){
  const since=state.settings.trainingHistory?.startDate?.slice(0,4);
  const timeline=exerciseTimeline(state.entries,{today:entry.date});
  const records=timeline.reduce((n,i)=>n+i.records,0);
  const sets=sessionGroups(entry).flatMap(g=>g.rows).reduce((n,r)=>n+Number(r.sets||0),0);
  return `<section class="olda-card wonder-card">
    <div class="journey-rule">${since?'SPOLU OD ROKU '+since+' <i>✦</i> ':''}${stamp(entry.date)} ${entry.date.slice(0,4)}</div>
    <h2>150 společných tréninků</h2>
    <p>První Div světa je postavený. Vítej v Království, Oldo!</p>
    ${entry.photoId?`<img data-photo="${esc(entry.photoId)}" alt="Olda a Michal při 150. tréninku">`:''}
    ${entry.note?`<blockquote>${esc(entry.note)}</blockquote>`:''}
    <div class="wonder-numbers"><span><b>${timeline.length}</b>${word(timeline.length,'cvik','cviky','cviků')} v deníku</span><span><b>${records}</b>${word(records,'rekord','rekordy','rekordů')} do #150</span><span><b>${sets||'—'}</b>${word(sets,'série','série','sérií')} při #150</span></div>
    <div class="wonder-buttons"><a class="olda-link" href="#stats">Naše cesta po letech ›</a>${ctx.canWrite?`<button type="button" class="button secondary" data-action="olda-session" data-id="${esc(entry.id)}">Fotka a vzkaz k #150</button>`:''}</div>
  </section>`;
}
