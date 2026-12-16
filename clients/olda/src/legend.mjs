// Account setting, deliberately outside the shared and offline-editable diary.
const owner=account=>account?.diary?.mode==='owner'&&account.user?.id===account.diary.ownerId;
const day=value=>new Date(value+'T12:00:00').toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric',year:'numeric'});
const time=value=>new Date(value).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
const unavailable='<p role="status">Propojení se teď nedá ověřit.</p><button class="olda-link" data-action="olda-legend-retry">Zkusit znovu</button>';
function controls(status){
  const on=status.enabled;
  const message=on?(status.last?'Naposledy zkontrolováno '+time(status.last)+'.':'Pro první přenos otevři Sílu a přihlas se stejným účtem ITFIT.'):'';
  const gym=!on||status.legend;
  return `<div class="legend-heading"><h2>Propojení tréninků</h2><span class="olda-tag">${on?'Propojeno':'Vypnuto'}</span></div>
    <p>Vyber si, které tréninky chceš mít v Síle pod stejným účtem ITFIT.</p>
    <label class="sila-option"><input type="checkbox" data-link-legend ${gym?'checked':''}>
      <span><b>Legend Gym</b><small>${on&&status.legend?'Od '+day(status.since):'Od zapnutí'} oběma směry. Tady stačí odškrtnout „Byl jsem“. V Síle vyplň místo Legend nebo Legend Gym.</small></span></label>
    <label class="sila-option"><input type="checkbox" data-link-joint ${status.joint?'checked':''}>
      <span><b>S Michalem</b><small>Do Síly se zkopírují i dřívější společné tréninky s cviky. Michal je dál zapisuje tady. Úpravy ze Síly společný deník nezmění.</small></span></label>
    <p>Propojení přenáší datum, délku, cviky, série, opakování, váhy, mobilitu a YTWL. U Legendu tyto údaje uvidí i Michal. Poznámky, fotky a pracovní úkoly zůstávají v původní aplikaci.</p>
    ${on?`<p role="status">${message}</p>`:''}
    ${status.problems?'<p role="alert">Některé záznamy se nepodařilo propojit. Porovnej cviky v obou denících, včetně součtu opakování na obě strany. Obě verze zůstaly uložené.</p>':''}
    <div class="legend-actions">
      <button type="button" class="button ${on?'secondary':'primary'}" data-action="olda-legend-switch" data-enable="true">${on?'Uložit výběr':'Propojit se Sílou'}</button>
      ${on?'<a class="button primary" href="https://sila.itfit.cz/" target="_blank" rel="noopener noreferrer">Otevřít Sílu ↗</a><button type="button" class="olda-link" data-action="olda-legend-retry">Ověřit stav</button><button type="button" class="olda-link" data-action="olda-legend-switch" data-enable="false">Vypnout propojení</button>':''}
    </div><small>Smazání platí jen v jedné aplikaci. Vypnutím propojení o tréninky nepřijdeš.</small>`;
}
async function refresh(api,enabled){
  const account=api.getAccount(),node=document.querySelector('[data-legend-status]');
  if(!node||!owner(account))return;
  const id=account.user.id;
  const legend=!!node.querySelector('[data-link-legend]')?.checked;
  const joint=!!node.querySelector('[data-link-joint]')?.checked;
  if(enabled&&!legend&&!joint){api.notify('Vyber Legend Gym nebo S Michalem.',true);return;}
  node.setAttribute('aria-busy','true');
  node.querySelectorAll('button,input').forEach(el=>{el.disabled=true;});
  try{
    const headers={'X-Tempo-Account':id,'X-Tempo-Diary':'olda','Content-Type':'application/json'};
    const response=await fetch('/api/legend-link',{headers,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000),
      ...(enabled===undefined?{}:{method:'POST',body:JSON.stringify({enabled,legend,joint})})});
    if(!response.ok)throw Error();
    const status=await response.json();
    if(!node.isConnected||api.getAccount().user?.id!==id||!owner(api.getAccount()))return;
    if(typeof status.enabled!=='boolean'||(status.enabled&&!/^\d{4}-\d{2}-\d{2}$/.test(status.since)))throw Error();
    node.innerHTML=controls(status);
    if(enabled!==undefined)api.notify(status.enabled?'Výběr tréninků pro Sílu je uložený.':'Propojení vypnuto. Tréninky zůstávají.');
  }catch{node.innerHTML=unavailable;}
  finally{node.removeAttribute('aria-busy');}
}
export function legendCard(api,account){
  if(!owner(account))return '';
  queueMicrotask(()=>refresh(api));
  return `<section class="olda-card legend-panel" aria-label="Propojení s ITFIT Síla">
    <p class="eyebrow">ITFIT SÍLA</p><div data-legend-status aria-live="polite">Ověřuji propojení…</div>
  </section>`;
}
export const legendActions=api=>({
  'olda-legend-switch':element=>refresh(api(),element.dataset.enable==='true'),
  'olda-legend-retry':()=>refresh(api())
});
