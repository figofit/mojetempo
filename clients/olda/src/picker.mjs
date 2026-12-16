import {parts,exerciseOptions,searchExercises,exerciseKey,lookupExercise} from '../../../exercise-index.mjs';
import {EXERCISE_CATALOG} from '../../../domain.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tabs=['Vše','Moje',...parts];
const searchIcon='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5"/></svg>';

export function pickerField(index=-1){
  const adding=index<0;
  return `<div class="exercise-finder" data-finder="${index}">
    <div class="finder-bar">
      <label>${searchIcon}<input type="search" data-find aria-label="${adding?'Hledat cvik':'Hledat náhradní cvik'}" autocomplete="off" maxlength="120" placeholder="${adding?'Hledat cvik…':'Nahradit cvik…'}"></label>
      <button type="button" class="finder-browse" data-browse aria-expanded="false">Knihovna <span>${EXERCISE_CATALOG.length}</span></button>
    </div>
    <div class="finder-panel" hidden>
      <div class="finder-tabs" role="group" aria-label="Výběr cviků">${tabs.map((tab,i)=>`<button type="button" data-part="${tab}" aria-pressed="${i===0}">${tab}</button>`).join('')}</div>
      <div class="finder-count" role="status"></div>
      <div class="finder-list"></div>
      <div class="finder-own"></div>
    </div>
  </div>`;
}

// Display actual suggested buttons on touch screens too. Typing or leaving the
// input cannot silently add a half-written name to the workout.
export function bindPicker(dialog,{settings,previous,groups,choose,describe}){
  let active=null,options=[],shown=[],part='Vše',originalButton=null;
  function close(focus=false){
    if(!active)return;
    const finder=active;
    active=null;
    finder.querySelector('.finder-panel').hidden=true;
    const button=finder.querySelector('[data-browse]');
    button.setAttribute('aria-expanded','false');
    button.innerHTML=originalButton;
    finder.querySelector('[data-find]').value='';
    if(Number(finder.dataset.finder)>=0)finder.remove();
    if(focus)(finder.isConnected?button:dialog.querySelector(`[data-replace="${finder.dataset.finder}"]`))?.focus({preventScroll:true});
  }
  function draw(){
    const input=active.querySelector('[data-find]'),query=input.value.trim();
    const index=Number(active.dataset.finder);
    const used=new Set(groups().map(g=>exerciseKey(g.name)));
    const hits=searchExercises(options,query,part);
    const keys=new Set(hits.map(item=>item.key));
    const exact=options.find(item=>item.key===exerciseKey(query));
    shown=hits.filter(item=>!used.has(item.key));
    const list=active.querySelector('.finder-list');
    const count=active.querySelector('.finder-count');
    count.textContent=shown.length?`${part==='Moje'?'Z historie a oblíbených':'K výběru'} · ${shown.length}`:
      hits.length?'Už je v tréninku.':part==='Moje'&&!query?'Tady najdeš svoje uložené cviky.':'Žádná shoda v tomto výběru.';
    list.innerHTML=shown.map((item,i)=>{
      const last=item.history?.last;
      const hint=[item.variant,last?`Minule · ${describe(last)}`:item.part].filter(Boolean).join(' · ');
      return `<button type="button" class="finder-choice" data-choice="${i}">
        <span><b>${item.favorite?'★ ':''}${escape(item.name)}</b><small>${escape(hint)}</small></span><i aria-hidden="true">${index>=0?'↺':'+'}</i>
      </button>`;
    }).join('');
    list.scrollTop=0;
    const own=active.querySelector('.finder-own');
    if(exact&&!keys.has(exact.key))own.innerHTML='<button type="button" data-part="Vše">Hledat ve všech cvicích</button>';
    else own.innerHTML=query&&!exact&&!used.has(exerciseKey(query))?`<button type="button" data-own>${index>=0?'Přejmenovat na':'Přidat vlastní cvik'} „${escape(query)}“</button>`:'';
    active.querySelectorAll('.finder-tabs [data-part]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.part===part)));
  }
  function open(finder){
    if(active===finder)return;
    close();
    active=finder;part='Vše';
    options=exerciseOptions(settings(),[...previous().values()]);
    const button=finder.querySelector('[data-browse]');
    originalButton=button.innerHTML;button.textContent='Zavřít';button.setAttribute('aria-expanded','true');
    finder.querySelector('.finder-panel').hidden=false;
    draw();
    finder.scrollIntoView({block:'start'});
  }
  function pick(item){
    const index=Number(active.dataset.finder);
    close();choose(item,index);
  }
  dialog.addEventListener('focusin',event=>{
    if(event.target.matches('[data-find]'))open(event.target.closest('[data-finder]'));
  });
  dialog.addEventListener('input',event=>{
    if(!event.target.matches('[data-find]'))return;
    open(event.target.closest('[data-finder]'));draw();
  });
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-replace')){
      const index=Number(button.dataset.replace);
      const closing=active?.isConnected&&active.dataset.finder===String(index);
      close();
      if(closing)return;
      const header=button.closest('.olda-ex-head');
      header.insertAdjacentHTML('afterend',pickerField(index));
      const finder=header.nextElementSibling;
      open(finder);finder.querySelector('input').focus({preventScroll:true});return;
    }
    const finder=button.closest('[data-finder]');
    if(!finder)return;
    if(button.hasAttribute('data-browse')){
      if(active===finder)close(true);
      else open(finder);
      return;
    }
    if(finder!==active)return;
    if(button.dataset.part){part=button.dataset.part;draw();return;}
    if(button.hasAttribute('data-choice'))return pick(shown[Number(button.dataset.choice)]);
    if(button.hasAttribute('data-own')){
      const name=finder.querySelector('input').value.trim();
      if(name)pick(lookupExercise(name)||{name});
    }
  });
  dialog.addEventListener('keydown',event=>{
    if(!active?.isConnected||!active.contains(event.target))return;
    if(event.key==='Escape'){event.preventDefault();close(true);return;}
    const input=active.querySelector('input');
    const choices=[...active.querySelectorAll('[data-choice],.finder-own button')];
    if(event.key==='Enter'&&event.target===input){
      event.preventDefault();
      if(!input.value.trim())return;
      // Enter confirms a known name. For ambiguous queries, offer the first
      // suggestion for review before changing a workout.
      if(shown[0]?.key===exerciseKey(input.value))choices[0].click();
      else choices[0]?.focus();
    }
    if(['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();
      const next=choices.indexOf(event.target)+(event.key==='ArrowDown'?1:-1);
      (next<0?input:choices[next])?.focus();
    }
  });
  dialog.addEventListener('close',()=>{active=null;options=[];shown=[];});
  return close;
}
