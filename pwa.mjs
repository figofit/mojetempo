/** Optional install/offline shell. Private diary data never enter the shell cache. */
let deferredPrompt;
let waitingWorker;
let updateAccepted = false;
let report = () => {};

function updateConnectionStatus() {
  const target = document.querySelector('#pwa-status');
  if (!target) return;
  target.innerHTML = navigator.onLine ? '' : '<div class="demo-banner connection-banner"><span>Jsi bez připojení. Deník i uložené fotky můžeš používat dál v tomto prohlížeči.</span></div>';
}

const openedAt = Date.now();
let registrationRef;
// All tabs on the personal site must switch versions, including an older idle tab.
// Never discard an exercise editor or another open form on an update.
const personalShell=()=>document.querySelector('meta[name="tempo-diary"]')?.content==='olda';
let pendingReload=false;
function refreshWhenIdle(){
  if(!personalShell()||hasUnsavedForm())return;
  if(pendingReload)location.reload();
  else if(waitingWorker&&!updateAccepted)applyUpdate();
}

// New versions install themselves: right after opening, or quietly while the app is in the background.
// Only someone in the middle of a form sees a note, so nothing they typed is lost by a reload.
function showUpdate(worker) {
  waitingWorker = worker;
  if (!hasUnsavedForm() && (personalShell() || document.hidden || Date.now() - openedAt < 15000)) {
    applyUpdate();
    return;
  }
  if (!hasUnsavedForm()) return;
  const target = document.querySelector('#pwa-update');
  if (target) target.innerHTML = '<div class="demo-banner update-banner"><span><strong>Nová verze je připravená.</strong> Načte se sama, až aplikaci příště otevřeš.</span><button class="button secondary small" data-action="update-app">Načíst hned</button></div>';
}

function applyUpdate() {
  if (!waitingWorker || hasUnsavedForm()) return false;
  updateAccepted = true;
  waitingWorker.postMessage({type:'SKIP_WAITING'});
  return true;
}

function hasUnsavedForm() {
  if (document.querySelector('dialog[open]')) return true;
  if(personalShell()&&CSS.supports('selector(:popover-open)')&&document.querySelector('.olda-sheet:popover-open'))return true;
  const fields = document.querySelectorAll('#settings-form input, #plan-form input, #plan-form select, #rest-form input, #rhythm-form input');
  return [...fields].some(field => field.tagName==='SELECT'
    ? field.value !== ([...field.options].find(option=>option.defaultSelected)||field.options[0])?.value
    : field.value !== field.defaultValue);
}

export function acceptUpdate() {
  if (!waitingWorker) return;
  if (hasUnsavedForm()) {
    report('Nejdřív ulož nebo zavři rozepsaný formulář. Pak můžeš aktualizovat aplikaci.');
    return;
  }
  applyUpdate();
}

export async function requestInstall() {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  deferredPrompt = undefined;
  document.querySelector('#install-app')?.classList.add('hidden');
  await prompt.prompt();
  await prompt.userChoice;
}

export async function initializePWA({notify} = {}) {
  report = notify || (() => {});
  window.addEventListener('online', updateConnectionStatus);
  window.addEventListener('offline', updateConnectionStatus);
  updateConnectionStatus();

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    document.querySelector('#install-app')?.classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = undefined;
    document.querySelector('#install-app')?.classList.add('hidden');
  });

  // Source development stays uncached. The production build stamps this value.
  const version = document.querySelector('meta[name="tempo-build"]')?.content;
  if (!version || version === '__TEMPO_VERSION__' || !window.isSecureContext || !('serviceWorker' in navigator)) return;

  const alreadyControlled=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if(personalShell()&&(alreadyControlled||updateAccepted)){
      pendingReload=true;refreshWhenIdle();
    }else if(updateAccepted)location.reload();
  });
  if(personalShell()){
    document.addEventListener('close',()=>setTimeout(refreshWhenIdle,800),true);
    document.addEventListener('toggle',event=>{
      if(event.newState==='closed'&&event.target.matches?.('.olda-sheet'))setTimeout(refreshWhenIdle,800);
    },true);
    window.addEventListener('pageshow',refreshWhenIdle);
  }
  try {
    const registration = await navigator.serviceWorker.register('./service-worker.js', {scope:'./',updateViaCache:'none'});
    registrationRef = registration;
    if (registration.waiting) showUpdate(registration.waiting);
    if(personalShell()&&navigator.onLine&&alreadyControlled)registration.update().catch(()=>{});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) applyUpdate();
      else {refreshWhenIdle();registrationRef?.update().catch(() => {});}
    });
    setInterval(() => { if (!document.hidden && navigator.onLine) registrationRef?.update().catch(() => {}); }, 30 * 60 * 1000);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
      });
    });
  } catch {
    report('Deník funguje. Režim bez připojení se zatím nepodařilo připravit; zkus později obnovit stránku.');
  }
}
