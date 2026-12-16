// Network-only documents. No app cache, analytics, remote assets or persistent storage.
import {resetHours} from './password-reset.mjs';
const styles = `
:root{color-scheme:dark;--accent:#dafe78;--muted:#b9c3be;--line:#36423d;font:16px/1.5 system-ui,sans-serif}
*{box-sizing:border-box}body{margin:0;min-height:100dvh;background:radial-gradient(ellipse at 32% 0%,#1d3028,transparent 58%),#0e1412;color:#f6faf8;display:grid;place-items:center;padding:clamp(12px,4vw,36px)}
main{width:min(100%,480px);min-width:0;background:#19211e;border:1px solid var(--line);border-radius:24px;padding:clamp(20px,5vw,36px);box-shadow:0 20px 70px #0003}
header{display:flex;align-items:center;gap:14px;color:var(--muted);font-size:12px;letter-spacing:1.6px;text-transform:uppercase}
b{font-size:21px;color:var(--accent);letter-spacing:-.7px;font-style:italic}header span{border-left:1px solid #53615c;padding-left:14px}
h1,h2{font-size:clamp(24px,5vw,30px);line-height:1.16;letter-spacing:-.8px;margin:22px 0 12px}
p{margin:10px 0;color:var(--muted);overflow-wrap:anywhere}strong{overflow-wrap:anywhere}a{color:var(--accent)}
.small,#message,footer{font-size:14px}footer{margin-top:22px;border-top:1px solid var(--line);padding-top:16px;color:var(--muted)}
label{display:block;font-weight:600;margin:16px 0 0;font-size:15px}
input,select,button,.btn,textarea{width:100%;border-radius:12px;min-height:48px;font:inherit;font-size:16px;color:inherit;background:#0f1714;border:1px solid #51615a;padding:11px 13px;margin-top:7px;min-width:0}
select{max-width:100%;text-overflow:ellipsis}textarea{resize:vertical;font:15px/1.5 ui-monospace,monospace;overflow-wrap:anywhere}
button,.btn{display:block;text-align:center;text-decoration:none;cursor:pointer;background:var(--accent);color:#18250c;border:0;font-weight:700;margin-top:16px}
:focus-visible{outline:3px solid #9edbff;outline-offset:3px}button:hover,.btn:hover{filter:brightness(.93)}button:disabled{opacity:.55;cursor:wait}
.alt{background:transparent;color:var(--accent);border:1px solid #526155;margin-top:9px}
.check{font-weight:450;display:flex;align-items:flex-start;gap:10px;cursor:pointer;font-size:14px}
input[type=checkbox]{width:20px;min-height:20px;flex:none;margin:1px 0 0;accent-color:var(--accent)}
.note{padding:12px 14px;border:1px solid #454f45;background:#202e24;border-radius:12px;margin:14px 0;font-size:14px}
#message:empty,[hidden]{display:none!important}.error{color:#ffb7a3}#message{margin-top:14px}#message:not(.error){color:var(--accent)}`;

const sharedScript = String.raw`
'use strict';
const el = id => document.getElementById(id);
const show = (msg,bad=false) => { el('message').className=bad?'error':''; el('message').textContent=msg; };
const fragment = location.hash.slice(1);
if (location.hash || location.search) history.replaceState(null,'',location.pathname);
let owner;
async function api(path,body,method=body?'POST':'GET'){
  const headers={'Accept':'application/json'};
  if(owner) headers['X-Tempo-Account']=owner;
  if(body) headers['Content-Type']='application/json';
  const response=await fetch('/api/'+path,{method,headers,cache:'no-store',credentials:'same-origin',redirect:'error',body:JSON.stringify(body)}).catch(()=>null);
  const data=await response?.json().catch(()=>null);
  if(!response?.ok || !data) throw Error(data?.error||'Spojení se nezdařilo. Zkontroluj internet a zkus to znovu.');
  return data;
}
async function copy(value,field){
  try{await navigator.clipboard.writeText(value);show('Zkopírováno.');}
  catch{field.hidden=false;field.value=value;field.focus();field.select();show('Označený text zkopíruj ručně.');}
}
window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
`;

const member = `
<section id="entry">
  <h1>Nové heslo do ITFITu</h1>
  <p>Heslo bude platit pro tvoje deníky včetně Síly. Tréninky, fotky a poznámky zůstanou uložené.</p>
  <form id="form" hidden>
    <label>Nové heslo<input type="password" id="password" autocomplete="new-password" minlength="12" maxlength="128" required aria-describedby="hint"></label>
    <p id="hint" class="small">Použij 12 až 128 znaků.</p>
    <label>Ještě jednou<input type="password" id="again" autocomplete="new-password" minlength="12" maxlength="128" required></label>
    <label class="check"><input type="checkbox" id="reveal">Zobrazit hesla</label>
    <button id="submit" type="submit">Uložit nové heslo</button>
    <p class="small">Po uložení se odhlásíš na všech zařízeních a dostaneš nový obnovovací klíč.</p>
  </form>
</section>
<section id="done" hidden>
  <h2 tabindex="-1" id="success">Heslo je změněné</h2>
  <p>Ulož si nový obnovovací klíč do správce hesel. Uvidíš ho jen teď. Starý klíč už neplatí.</p>
  <textarea readonly id="key" rows="3" spellcheck="false" aria-label="Nový obnovovací klíč" autocomplete="off"></textarea>
  <button class="alt" id="copy">Zkopírovat klíč</button>
  <a id="olda" class="btn" href="https://olda.itfit.cz/" hidden>Přihlásit se do Oldy</a>
  <a id="strength" class="btn" href="https://sila.itfit.cz/">Přihlásit se do Síly</a>
</section>`;

const memberScript = String.raw`
let token = /^obnova=[0-9a-f]{64}$/.test(fragment) ? fragment.slice(7) : '';
if(!token) show('Otevři celý jednorázový odkaz ze zprávy od správce ITFIT.',true);
else el('form').hidden=false;
el('reveal').onchange=()=>{ for(const id of ['password','again'])el(id).type=el('reveal').checked?'text':'password'; };
el('copy').onclick=()=>copy(el('key').value,el('key'));
el('form').onsubmit=async e=>{
  e.preventDefault();
  if(!token || el('submit').disabled)return;
  if(el('password').value!==el('again').value){show('Hesla se neshodují. Zkus to znovu.',true);el('again').focus();return;}
  el('submit').disabled=true;show('Ukládám heslo…');
  try{
    const data=await api('password-reset/complete',{token,password:el('password').value});
    token='';el('form').reset();el('entry').hidden=true;
    el('key').value=data.recoveryCode;el('done').hidden=false;
    if(data.olda){el('olda').hidden=false;el('strength').classList.add('alt');}
    el('success').focus();show('');
  }catch(error){show(error.message,true);el('submit').disabled=false;}
};
window.addEventListener('pagehide',()=>{el('form').reset();el('key').value='';token='';});
`;

const admin = `
<h1>Obnovit přístup</h1>
<p id="loading">Načítám účty…</p>
<form id="form" hidden>
  <label>Účet v ITFITu<select id="target" required></select></label>
  <div id="pages" hidden><button type="button" class="alt" id="prev">Předchozí účty</button><button type="button" class="alt" id="next">Další účty</button></div>
  <div id="choice" hidden>
    <label id="delivery-label">Způsob předání<select id="delivery"><option value="email">Odeslat z ITFITu</option><option value="link">Předat osobně nebo vlastní poštou</option></select></label>
    <p class="note" id="about"></p>
    <label class="check" id="check"><input id="confirmed" type="checkbox"><span id="confirmation"></span></label>
    <input id="username" type="text" autocomplete="username" hidden readonly>
    <label>Tvoje heslo správce<input type="password" id="password" required autocomplete="current-password" maxlength="128"></label>
    <button id="submit" type="submit">Vytvořit odkaz</button>
    <p class="small">Odkaz platí ${resetHours} hodin od vytvoření a nahradí předchozí. Přihlášení zůstane aktivní až do změny hesla.</p>
  </div>
</form>
<section id="done" hidden>
  <h2 tabindex="-1" id="success"></h2>
  <strong id="recipient"></strong>
  <p class="note" id="expires"></p>
  <div id="manual" hidden>
    <a class="btn" id="mail" hidden>Otevřít e-mail k odeslání</a>
    <button class="alt" id="copy">Zkopírovat odkaz</button>
    <textarea id="link" rows="4" readonly hidden spellcheck="false" autocomplete="off" aria-label="Jednorázový odkaz"></textarea>
    <p class="small">Odkaz umožní nastavit heslo. Předej ho pouze majiteli účtu. Po zavření stránky se už nezobrazí.</p>
  </div>
  <button type="button" id="cancel" class="alt">Zneplatnit odkaz</button>
</section>
<a href="/" id="back" class="btn alt" hidden>Zpět do aplikace</a>`;

const adminScript = String.raw`
let users=[],offset=0,nextOffset,canSend=false,receipt,expiryTimer;
const target=()=>users.find(user=>user.id===el('target').value);
const update=()=>{
  const user=target(),manual=el('delivery').value==='link';
  el('choice').hidden=!user;el('password').value='';el('confirmed').checked=false;
  el('password').required=Boolean(user);
  el('confirmed').required=Boolean(user&&(manual||!user.verifiedAt));
  el('check').hidden=!el('confirmed').required;
  if(!user)return;
  el('confirmation').textContent=user.verifiedAt?'Ověřil jsem, komu odkaz předám.':'E-mail není ověřený. Potvrdil jsem si s majitelem účtu, že adresa patří jemu.';
  el('about').textContent=manual?'Odkaz předáš osobně nebo ho pošleš ze své pošty. ITFIT sám nic neodešle.':'ITFIT odešle odkaz přímo na adresu uvedenou u účtu.';
  el('submit').textContent=manual?'Vytvořit jednorázový odkaz':'Odeslat odkaz na e-mail';
};
async function loadPage(page,id=''){
  el('form').hidden=true;el('loading').hidden=false;show('');
  try{
    const data=await api('admin/overview?offset='+page);
    users=data.users;offset=page;nextOffset=data.nextOffset;canSend=data.registration.canInvite;
    el('target').replaceChildren(new Option('Vyber e-mail…',''),...users.map(u=>new Option(u.login,u.id)));
    el('target').value=users.some(u=>u.id===id)?id:'';
    if(id&&!target())show('Seznam se změnil. Znovu vyber správný účet.',true);
    el('pages').hidden=!offset&&nextOffset===null;
    el('prev').hidden=!offset;el('next').hidden=nextOffset===null;
    el('delivery-label').hidden=!canSend;el('delivery').value=canSend?'email':'link';
    update();el('form').hidden=false;
  }catch(error){show(error.message,true);el('back').hidden=false;}
  finally{el('loading').hidden=true;}
}
async function start(){
  try{
    const {user}=await api('session');
    if(user?.role!=='admin')throw Error('Otevři správu z účtu přihlášeného správce ITFIT.');
    owner=user.id;el('username').value=user.login;
    const match=/^(\d{1,7})\/([a-zA-Z0-9_-]{1,128})$/.exec(fragment);
    await loadPage(match?Number(match[1]):0,match?.[2]);
  }catch(error){el('loading').hidden=true;el('back').hidden=false;show(error.message,true);}
}
el('target').onchange=el('delivery').onchange=update;
el('prev').onclick=()=>loadPage(Math.max(0,offset-50));
el('next').onclick=()=>loadPage(nextOffset);
function clearLink(){
  clearTimeout(expiryTimer);receipt=null;el('link').value='';el('mail').removeAttribute('href');
  el('manual').hidden=true;el('cancel').hidden=true;
}
function end(reason){
  clearLink();el('success').textContent=reason;el('expires').hidden=true;show('');
}
el('form').onsubmit=async e=>{
  e.preventDefault();
  const user=target();
  if(!user||el('submit').disabled||receipt)return;
  const delivery=el('delivery').value;
  const params={accountId:user.id,login:user.login,adminPassword:el('password').value,confirmed:el('confirmed').checked,delivery};
  el('password').value='';
  const controls=[...el('form').elements];
  controls.forEach(c=>c.disabled=true);
  show(delivery==='email'?'Odesílám…':'Vytvářím odkaz…');
  try{
    receipt=await api('admin/password-reset',params);
    el('form').hidden=true;el('done').hidden=false;
    el('success').textContent=receipt.url?'Odkaz je připravený':'Odkaz byl odeslán';
    el('recipient').textContent=user.login;
    const deadline=new Date(receipt.expiresAt).toLocaleString('cs-CZ',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Prague'});
    el('expires').textContent='Odkaz můžeš použít jednou do '+deadline+' (pražský čas).';
    if(receipt.url){
      el('manual').hidden=false;
      if(receipt.canCompose){
        const body='Ahoj,\n\nna tomto odkazu si nastavíš nové heslo do deníků ITFIT. Odkaz platí ${resetHours} hodin od vytvoření, tedy do '+deadline+' (pražský čas). Funguje jen jednou.\n\n'+receipt.url+'\n\nOdkaz, nové heslo i obnovovací klíč si nech pro sebe. Pokud jsi o změnu nežádal/a, ozvi se mi.\n\nMichal';
        el('mail').href='mailto:'+encodeURIComponent(user.login).replace('%40','@')+'?subject='+encodeURIComponent('Obnova hesla do ITFITu')+'&body='+encodeURIComponent(body);
        el('mail').hidden=false;
      }
    }
    show('');el('success').focus();
    expiryTimer=setTimeout(()=>end('Platnost odkazu vypršela'),Math.max(0,receipt.expiresAt-Date.now()));
  }catch(error){show(error.message,true);controls.forEach(c=>c.disabled=false);}
};
el('copy').onclick=()=>copy(receipt.url,el('link'));
el('cancel').onclick=async()=>{
  if(!receipt)return;
  el('cancel').disabled=true;
  try{await api('admin/password-reset',{requestId:receipt.requestId},'DELETE');end('Odkaz už neplatí');}
  catch(error){show(error.message,true);el('cancel').disabled=false;}
};
window.addEventListener('pagehide',()=>{clearLink();el('form').reset();el('target').replaceChildren();el('recipient').textContent='';});
start();
`;

export function accessPage(manage,nonce){
  const title=manage?'Obnovit přístup':'Nové heslo';
  const page=`<!doctype html><html lang="cs"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#0e1412">
<title>${title} · ITFIT</title><style nonce="${nonce}">${styles}</style></head>
<body><main><header><b>ITFIT</b><span>${manage?'Správa účtů':'Moje deníky'}</span></header>
${manage?admin:member}
<p role="status" aria-live="polite" id="message"></p>
<noscript>Pro obnovu přístupu zapni v prohlížeči JavaScript.</noscript>
<footer>Heslo do WordPressu a Vaultu zůstává stejné.</footer></main>
<script nonce="${nonce}">${sharedScript}${manage?adminScript:memberScript}</script></body></html>`;
  return new Response(page,{headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
    'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
    'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin',
    'Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  }});
}
