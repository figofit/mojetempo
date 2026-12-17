import {linkTable,legendSettings} from './legend-link.mjs';
import schema from '../migrations/0001_accounts.sql';
import setupSchema from '../migrations/0002_account_setup.sql';
import setupGuard from '../migrations/0003_guard_account_creation.sql';
import resetSchema from '../migrations/0004_password_resets.sql';
import coachNotesSchema from '../migrations/0005_coach_notes.sql';
import {coachNotes} from './coach-notes.mjs';
import {finishPasswordReset,issuePasswordReset} from './password-reset.mjs';
import {accessPage} from './access-pages.mjs';
import {recoveryPage} from './recovery.mjs';
import { DEFAULT_SETTINGS, MODULES, validateEntry, strengthTargets, librarySettings } from '../domain.mjs';
import { emptyDiary } from '../sync-rules.mjs';
import { planningSettings } from '../planning.mjs';
import { habitSettings } from '../habits.mjs';
import {scheduleSettings} from '../schedule-rules.mjs';
import { accountRole, publicAccount, accountOverview } from './admin.mjs';
import { invitationFor, publicInvitation, applyInvitation } from './invitations.mjs';
import {personalSettings} from '../personal.mjs';
import {diaryAccess,availableDiaries} from './diary-access.mjs';
import {registrationSettings,changeRegistration,publicRegistration,verifyRegistrationChallenge,issueSetupLink,setupLink,setupLinkInvalid,activateSetupLink} from './account-setup.mjs';

const enc=new TextEncoder();
const COOKIE='__Host-tempo-session', LOCAL_COOKIE='tempo-local-session';
const TTL=14*24*60*60*1000;
const MAX_STATE=1_500_000, MAX_PHOTO=1_000_000, PHOTO_QUOTA=40_000_000;
const ids=/^[a-zA-Z0-9_-]{1,128}$/;
const initialized=new WeakMap();
class APIError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(status,message)=>{throw new APIError(status,message);};
const hex=buffer=>Array.from(new Uint8Array(buffer),n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const binary=value=>Array.isArray(value)?new Uint8Array(value):value;
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',typeof value==='string'?enc.encode(value):binary(value)));
async function passwordHash(password,salt) {
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},key,256));
}
function equal(a,b){let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
function cookieName(request){return new URL(request.url).protocol==='https:'?COOKIE:LOCAL_COOKIE;}
function cookie(request,token,age=TTL/1000){return `${cookieName(request)}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol==='https:'?'; Secure':''}`;}
function json(data,status=200,extra={}) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',...extra}});
}
async function initialize(db) {
  if(!initialized.has(db)) {
    const tables=[schema,setupSchema,resetSchema,coachNotesSchema].join('\n').split(';').map(sql=>sql.trim()).filter(Boolean);
    initialized.set(db,db.batch([...tables,linkTable,setupGuard].map(sql=>db.prepare(sql))).catch(error=>{initialized.delete(db);throw error;}));
  }
  await initialized.get(db);
}
async function body(request,limit=8192) {
  const bytes=await readLimited(request,limit);
  try {const result=JSON.parse(new TextDecoder().decode(bytes));if(!result||typeof result!=='object'||Array.isArray(result))fail(400,'Neplatný požadavek.');return result;}
  catch(error){if(error instanceof APIError)throw error;fail(400,'Neplatný JSON.');}
}
async function readLimited(request,limit) {
  if(Number(request.headers.get('Content-Length'))>limit)fail(413,'Soubor nebo deník překračuje limit účtu.');
  const reader=request.body?.getReader();if(!reader)return new Uint8Array();
  const chunks=[];let size=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();fail(413,'Soubor nebo deník překračuje limit účtu.');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const output=new Uint8Array(size);let offset=0;for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.length;}return output;
}
function loginAddress(value) {
  const login=typeof value==='string'?value.trim().toLowerCase():'';
  if(!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,30}$/.test(login)||login.length>254)fail(400,'Zadej platný e-mail.');
  return login;
}
function validPassword(value) {
  if(typeof value!=='string'||value.length<12||value.length>128)fail(400,'Heslo musí mít 12 až 128 znaků.');
  return value;
}
async function rate(db,request,kind,subject='',limit=12) {
  const window=Math.floor(Date.now()/900000);
  const ip=request.headers.get('CF-Connecting-IP')||'local';
  const keys=[`${kind}:ip:${await digest(ip)}`];if(subject)keys.push(`${kind}:login:${await digest(subject)}`);
  for(const key of keys) {
    const row=await db.prepare('INSERT INTO rate_limits(key,window,attempts) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window=excluded.window THEN attempts+1 ELSE 1 END, window=excluded.window RETURNING attempts').bind(key,window).first();
    if(row.attempts>limit)fail(429,'Příliš mnoho pokusů. Zkus to prosím za 15 minut.');
  }
  await db.prepare('DELETE FROM rate_limits WHERE window < ?').bind(window-2).run();
}
export async function session(db,request) {
  const token=(request.headers.get('Cookie')||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(`${cookieName(request)}=`))?.split('=')[1];
  if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
  return db.prepare('SELECT accounts.id,accounts.login FROM sessions JOIN accounts ON accounts.id=sessions.account_id WHERE token_hash=? AND expires_at>?').bind(await digest(token),Date.now()).first();
}
async function newSession(db,request,account) {
  const token=random(), now=Date.now();
  return {cookie:cookie(request,token),statements:[
    db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
    db.prepare('INSERT INTO sessions(token_hash,account_id,expires_at) SELECT ?,id,? FROM accounts WHERE id=? AND salt=?').bind(await digest(token),now+TTL,account.id,account.salt),
  ]};
}
async function createSession(db,request,account) {
  const pending=await newSession(db,request,account);
  const [,inserted]=await db.batch(pending.statements);
  if(!inserted.meta.changes)fail(409,'Přístup se změnil. Přihlas se znovu.');
  return pending.cookie;
}
function validateState(input) {
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>10000||!input.settings)fail(400,'Neplatný formát deníku.');
  const settings={...DEFAULT_SETTINGS},limits={weeklyMinutes:10080,weeklySessions:100,weeklyRecovery:100,dailySteps:200000};
  if(input.settings.name!==undefined) {
    if(typeof input.settings.name!=='string'||!input.settings.name.trim()||input.settings.name.trim().length>80)fail(400,'Jméno v deníku může mít 1 až 80 znaků.');
    settings.name=input.settings.name.trim();
  }
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague'}).format(new Date());
  for(const [key,max] of Object.entries(limits)){const value=input.settings[key];if(!Number.isInteger(value)||value<1||value>max)fail(400,'Neplatný cíl.');settings[key]=value;}
  try {Object.assign(settings,personalSettings(input.settings),strengthTargets(input.settings),librarySettings(input.settings),planningSettings(input.settings,today),habitSettings(input.settings,today),scheduleSettings(input.settings,today));}catch(error){fail(400,error.message);}
  if(!Array.isArray(input.settings.modules)||input.settings.modules.some(id=>!MODULES.some(m=>m.id===id)))fail(400,'Neplatné moduly.');
  settings.modules=[...new Set(input.settings.modules)];
  const used=new Set(),entries=input.entries.map(entry=>{
    if(!entry||!ids.test(entry.id)||used.has(entry.id)||entry.photoId&&!ids.test(entry.photoId))fail(400,'Neplatný nebo opakovaný identifikátor.');
    if(typeof entry.createdAt!=='string'||entry.createdAt.length>40||!Number.isFinite(Date.parse(entry.createdAt)))fail(400,'Neplatný čas záznamu.');
    used.add(entry.id);const result=validateEntry(entry,today);if(!result.valid)fail(400,result.errors.join(' '));return result.entry;
  });
  return {version:1,entries,settings,onboardingComplete:!!input.onboardingComplete};
}
function imageType(bytes) {
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
  if(hex(bytes.slice(0,8))==='89504e470d0a1a0a')return 'image/png';
  if(new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP')return 'image/webp';
  fail(400,'Nepodporovaná fotografie.');
}
async function api(request,env) {
  const path=new URL(request.url).pathname,method=request.method;
  if(!['GET','POST','PUT','DELETE'].includes(method))return json({error:'Nepodporovaná metoda.'},405);
  if(method!=='GET') {
    if(request.headers.get('Origin')!==new URL(request.url).origin)fail(403,'Požadavek musí přijít z aplikace Moje tempo.');
    if(!path.startsWith('/api/photos/')&&!request.headers.get('Content-Type')?.startsWith('application/json'))fail(415,'Je vyžadován JSON.');
  }
  if(path==='/api/status'&&method==='GET')return json({available:!!env.DB},200,env.SILA_SERVICE?{'X-ITFIT-Legend':'2'}:{});
  if(!env.DB)fail(503,'Databáze zatím není připojená. Místní deník funguje dál.');
  const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
  await initialize(env.DB);
  // Former public clients must not receive records, even with a guessed photo ID.
  if(path==='/api/public-diary'||path.startsWith('/api/public-photos/'))fail(404,'Soukromý deník vyžaduje přihlášení.');
  if(path==='/api/session'&&method==='GET') {
    const account=await session(db,request),diaries=await availableDiaries(db,account);
    let diary=null;
    if(account){try{diary=await diaryAccess(db,account,request,env,fail);}catch(error){if(error.status!==403)throw error;}}
    return json({user:publicAccount(account,env),diary,diaries});
  }
  if(path==='/api/invitation/preview'&&method==='POST') {
    await rate(db,request,'invitation-preview','',30);
    const {code}=await body(request);
    const {invitation,claim}=await invitationFor(code,{db,digest,fail,secret:env.ITFIT_HANDOFF_SECRET});
    return json(publicInvitation(invitation,claim,await session(db,request)));
  }
  if(path==='/api/registration'&&method==='GET')return json(await publicRegistration(db,env));
  if(path==='/api/register'&&method==='POST') {
    const config=await publicRegistration(db,env);
    if(config.mode!=='public')fail(403,'Registrace je zatím na pozvánku.');
    if(!config.siteKey)fail(503,'Registrace je teď nedostupná. Zkus to za chvíli.');
    const data=await body(request),login=loginAddress(data.login);
    await verifyRegistrationChallenge(request,env,data['cf-turnstile-response'],fail);
    await rate(db,request,path,login,4);
    await issueSetupLink(db,env,login,'public',{random,digest,fail});
    return json({message:'Pokud je možné pro tento e-mail vytvořit účet, za chvíli ti přijde odkaz. Zkontroluj i spam.'},202);
  }
  if(path==='/api/account-setup/complete'&&method==='POST') {
    const data=await body(request),password=validPassword(data.password);
    if(typeof data.token!=='string'||!/^[a-f0-9]{64}$/.test(data.token))fail(400,setupLinkInvalid);
    await rate(db,request,path,'',20);
    const linkHash=await digest(data.token),link=await setupLink(db,linkHash);
    if(!link)fail(400,setupLinkInvalid);
    const account={id:crypto.randomUUID(),login:link.login},salt=random(),recoveryCode=random();
    const contents={salt,passwordHash:await passwordHash(password,salt),recoveryHash:await digest(recoveryCode)};
    const pending=await newSession(db,request,{...account,salt});
    await activateSetupLink(db,account,linkHash,contents,JSON.stringify(emptyDiary()),pending.statements,fail);
    return json({user:publicAccount(account,env),recoveryCode},201,{'Set-Cookie':pending.cookie});
  }
  if(path==='/api/password-reset/complete'&&method==='POST') {
    await rate(db,request,path,'',15);
    const data=await body(request,1024);
    return json(await finishPasswordReset(db,env,data.token,validPassword(data.password),{random,digest,fail,passwordHash}));
  }
  if(['/api/login','/api/recover'].includes(path)&&method==='POST') {
    const data=await body(request),login=loginAddress(data.login),password=validPassword(data.password);
    await rate(db,request,path,login);
    const account=await db.prepare('SELECT * FROM accounts WHERE login=?').bind(login).first();
    if(path==='/api/recover') {
      const code=String(data.recoveryCode||'');
      if(!account||!equal(await digest(code),account.recovery_hash))fail(401,'E-mail nebo obnovovací klíč nesouhlasí.');
      const salt=random(),recoveryCode=random(),hash=await passwordHash(password,salt);
      const changed=await db.batch([
        db.prepare('UPDATE accounts SET password_hash=?,salt=?,recovery_hash=? WHERE id=? AND recovery_hash=?').bind(hash,salt,await digest(recoveryCode),account.id,account.recovery_hash),
        db.prepare('DELETE FROM sessions WHERE account_id=? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND salt=?)').bind(account.id,account.id,salt),
        db.prepare('DELETE FROM account_password_resets WHERE account_id=? AND account_salt=?').bind(account.id,account.salt),
      ]);
      if(!changed[0].meta.changes)fail(409,'Klíč už byl použit.');
      return json({user:publicAccount(account,env),recoveryCode},200,{'Set-Cookie':await createSession(db,request,{...account,salt})});
    }
    const hash=await passwordHash(password,account?.salt||'unknown-account-timing-padding');
    if(!account||!equal(hash,account.password_hash))fail(401,'E-mail nebo heslo nesouhlasí.');
    return json({user:publicAccount(account,env)},200,{'Set-Cookie':await createSession(db,request,account)});
  }
  const account=await session(db,request);if(!account)fail(401,'Přihlas se znovu. Neodeslané zápisy zůstávají na tomto zařízení.');
  if(request.headers.get('X-Tempo-Account')!==account.id)fail(409,'Přihlášení se změnilo v jiné kartě. Obnov stránku nebo se znovu přihlas.');
  if(path==='/api/invitation/accept'&&method==='POST') {
    if(accountRole(account,env)==='admin')fail(403,'Tuto pozvánku přijmi v osobním účtu pozvaného člověka, nikoliv v účtu správce.');
    await rate(db,request,'invitation-accept',account.id,12);
    const {code}=await body(request);
    const {invitation,claim}=await invitationFor(code,{db,digest,fail,secret:env.ITFIT_HANDOFF_SECRET});
    return json(await applyInvitation(db,account,invitation,claim,{validateState,fail}));
  }
  if(path==='/api/admin/overview'&&method==='GET') {
    if(accountRole(account,env)!=='admin')fail(403,'Přehled je dostupný pouze správci aplikace.');
    const offset=Number(new URL(request.url).searchParams.get('offset')||0);
    if(!Number.isSafeInteger(offset)||offset<0||offset>1_000_000)fail(400,'Neplatná stránka přehledu.');
    await rate(db,request,'admin-read',account.id,120);
    const [overview,registration]=await Promise.all([accountOverview(db,offset,env),registrationSettings(db,env)]);
    return json({...overview,registration});
  }
  if(path==='/api/admin/password-reset'&&['POST','DELETE'].includes(method)) {
    if(accountRole(account,env)!=='admin')fail(403,'Obnovu přístupu může zahájit jen správce.');
    const data=await body(request,2048);
    if(method==='DELETE'){
      if(typeof data.requestId!=='string'||!ids.test(data.requestId))fail(400,'Neplatný požadavek.');
      await rate(db,request,'cancel-reset',account.id,30);
      await db.prepare('DELETE FROM account_password_resets WHERE issued_by=? AND request_id=?').bind(account.id,data.requestId).run();
      return json({ok:true});
    }
    await rate(db,request,'admin-reset',account.id,12);
    return json(await issuePasswordReset(db,env,request,account,data,{random,digest,fail,passwordHash,equal}),201);
  }
  if(path==='/api/admin/invitations'&&method==='POST') {
    if(accountRole(account,env)!=='admin')fail(403,'Uživatele může pozvat pouze správce.');
    const data=await body(request),login=loginAddress(data.login),delivery=data.delivery??'email';
    if(delivery!=='email'&&delivery!=='link')fail(400,'Vyber platný způsob doručení pozvánky.');
    await rate(db,request,'admin-invite',account.id,30);
    return json(await issueSetupLink(db,env,login,'invite',{random,digest,fail,delivery}),201);
  }
  if(path==='/api/admin/registration'&&method==='PUT') {
    if(accountRole(account,env)!=='admin')fail(403,'Režim registrace může měnit pouze správce.');
    const {mode}=await body(request);
    return json(await changeRegistration(db,env,mode,fail));
  }
  if(path==='/api/logout'&&method==='POST') {
    const token=(request.headers.get('Cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(`${cookieName(request)}=`))?.split('=')[1];
    if(token)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(token)).run();
    return json({ok:true},200,{'Set-Cookie':cookie(request,'',0)});
  }
  const diary=await diaryAccess(db,account,request,env,fail),ownerId=diary.ownerId;
  if(path==='/api/coach-notes'||path==='/api/coach-notes/transfer'){
    const result=await coachNotes(db,env,account,diary,request,{body,rate,fail,transfer:path.endsWith('/transfer'),maxState:MAX_STATE});
    return json(result,method==='POST'?201:200,{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'});
  }
  if(path==='/api/legend-link'&&env.OLDA_DIARY==='olda'&&['GET','POST'].includes(method)){
    if(method==='POST')await rate(db,request,'legend-link',account.id,16);
    return json(await legendSettings(db,diary,method==='POST'?await body(request,120):undefined,fail));
  }
  if(path==='/api/diary'&&method==='GET') {
    const row=await db.prepare('SELECT revision,state FROM diaries WHERE account_id=?').bind(ownerId).first();
    return json({revision:row.revision,state:JSON.parse(row.state)});
  }
  if(path==='/api/diary'&&method==='PUT') {
    await rate(db,request,'write',account.id,180);
    const data=await body(request,MAX_STATE+100);
    if(!Number.isSafeInteger(data.revision)||data.revision<0)fail(400,'Neplatná verze deníku.');
    // Older installed clients omit newer optional settings. Preserve those keys;
    // current clients send explicit empty arrays when clearing their own data.
    const optional=Object.keys(DEFAULT_SETTINGS).filter(key=>!['modules','weeklyMinutes','weeklySessions','weeklyRecovery','dailySteps'].includes(key));
    if(data.state?.settings&&typeof data.state.settings==='object'&&!Array.isArray(data.state.settings)&&optional.some(key=>!Object.hasOwn(data.state.settings,key))) {
      const previous=await db.prepare('SELECT revision,state FROM diaries WHERE account_id=?').bind(ownerId).first();
      if(previous.revision!==data.revision)fail(409,'Deník se mezitím změnil na jiném zařízení.');
      const stored=JSON.parse(previous.state).settings;
      for(const key of optional)if(!Object.hasOwn(data.state.settings,key)&&Object.hasOwn(stored,key))data.state.settings[key]=stored[key];
    }
    // Installed older clients may edit an entry without knowing its newer fields.
    const previous=await db.prepare('SELECT revision,state FROM diaries WHERE account_id=?').bind(ownerId).first();
    if(previous.revision!==data.revision)fail(409,'Deník se mezitím změnil na jiném zařízení.');
    const previousState=JSON.parse(previous.state);
    const priorHistory=previousState.settings.trainingHistory,incomingHistory=data.state?.settings?.trainingHistory;
    if(priorHistory?.cooperation&&incomingHistory&&typeof incomingHistory==='object'&&!Object.hasOwn(incomingHistory,'cooperation'))incomingHistory.cooperation=priorHistory.cooperation;
    const priorEntries=new Map(previousState.entries.map(entry=>[entry.id,entry]));
    for(const entry of Array.isArray(data.state?.entries)?data.state.entries:[]) {
      if(!entry||typeof entry!=='object')continue;
      const prior=priorEntries.get(entry.id);
      if(prior)for(const key of ['together','energy','values','durationUnknown','exerciseDetails','legendGym'])if(!Object.hasOwn(entry,key)&&Object.hasOwn(prior,key))entry[key]=prior[key];
      if(prior?.workout&&Array.isArray(entry.workout?.exercises))for(let i=0;i<entry.workout.exercises.length;i++){
        const before=prior.workout.exercises[i],after=entry.workout.exercises[i];
        if(before&&after&&before.name===after.name&&before.pattern===after.pattern)for(const key of ['reps','weight','setsUnknown','exerciseId','unit'])if(!Object.hasOwn(after,key)&&Object.hasOwn(before,key))after[key]=before[key];
      }
    }
    const state=validateState(data.state),serialized=JSON.stringify(state);
    // The full diary is synchronized as one document. Keep the other writer's notes intact.
    const author=diary.mode==='coach'?'michal':'olda';
    const otherNotes=settings=>JSON.stringify((settings.collabNotes||[]).filter(note=>note.author!==author));
    if(otherNotes(previousState.settings)!==otherNotes(state.settings))fail(403,'Měnit můžeš jen vlastní poznámky.');
    if(enc.encode(serialized).length>MAX_STATE)fail(413,'Deník účtu překročil 1,5 MB. Stáhni si zálohu.');
    const photos=await db.prepare('SELECT id FROM photos WHERE account_id=?').bind(ownerId).all();
    const available=new Set(photos.results.map(p=>p.id));
    if(state.entries.some(entry=>entry.photoId&&!available.has(entry.photoId)))fail(400,'Nejdříve nahraj všechny fotografie.');
    const saved=await db.batch([
      db.prepare('INSERT OR IGNORE INTO diary_history(account_id,revision,state,updated_at) SELECT account_id,revision,state,updated_at FROM diaries WHERE account_id=? AND revision=?').bind(ownerId,data.revision),
      db.prepare('UPDATE diaries SET state=?,revision=revision+1,updated_at=? WHERE account_id=? AND revision=?').bind(serialized,Date.now(),ownerId,data.revision),
    ]);
    if(!saved[1].meta.changes)fail(409,'Deník se mezitím změnil na jiném zařízení.');
    // Remove only old unreferenced uploads. Another device may be uploading a new entry.
    await db.prepare("DELETE FROM photos WHERE account_id=? AND created_at<? AND id NOT IN (SELECT json_extract(value,'$.photoId') FROM json_each(?) WHERE json_extract(value,'$.photoId') IS NOT NULL)").bind(ownerId,Date.now()-86400000,JSON.stringify(state.entries)).run();
    return json({revision:data.revision+1,state});
  }
  const photoMatch=path.match(/^\/api\/photos\/([a-zA-Z0-9_-]{1,128})$/);
  if(photoMatch) {
    const id=photoMatch[1];
    if(method==='GET') {
      const photo=await db.prepare('SELECT mime,bytes FROM photos WHERE account_id=? AND id=?').bind(ownerId,id).first();
      if(!photo)fail(404,'Fotografie nebyla nalezena.');
      return new Response(binary(photo.bytes),{headers:{'Content-Type':photo.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
    }
    if(method==='PUT') {
      await rate(db,request,'photo',account.id,180);
      const bytes=await readLimited(request,MAX_PHOTO),mime=imageType(bytes);
      const existing=await db.prepare('SELECT bytes FROM photos WHERE account_id=? AND id=?').bind(ownerId,id).first();
      if(existing){if(!equal(await digest(bytes),await digest(existing.bytes)))fail(409,'Fotografie má jiný obsah.');return json({ok:true});}
      const result=await db.prepare('INSERT INTO photos(account_id,id,mime,bytes,created_at) SELECT ?,?,?,?,? WHERE (SELECT COALESCE(SUM(length(bytes)),0) FROM photos WHERE account_id=?) + ? <= ?').bind(ownerId,id,mime,bytes.buffer,Date.now(),ownerId,bytes.length,PHOTO_QUOTA).run();
      if(!result.meta.changes)fail(413,'Účet má zaplněný prostor pro fotografie (40 MB).');
      return json({ok:true},201);
    }
  }
  fail(404,'Požadovaná funkce neexistuje.');
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)) {
      url.protocol='https:';return Response.redirect(url.href,308);
    }
    if(request.method==='GET'&&['/ucet/obnova/','/ucet/sprava/'].includes(url.pathname))
      return accessPage(url.pathname==='/ucet/sprava/',random());
    if(new URL(request.url).pathname.startsWith('/api/')) {
      try{return await api(request,env);}
      catch(error){if(!(error instanceof APIError))console.error('Moje tempo API error',error?.name);return json({error:error instanceof APIError?error.message:'Server požadavek nedokončil. Tvoje místní data zůstávají uložená.'},error.status||503);}
    }
    if(env.OLDA_DIARY==='olda'&&['/obnovit','/obnovit/'].includes(url.pathname)&&request.method==='GET')return recoveryPage();
    return env.ASSETS.fetch(request);
  },
};
