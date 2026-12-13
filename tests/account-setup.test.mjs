import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {fixtureSetupLink,testDatabase} from './test-db.mjs';

const directory=await mkdtemp(join(tmpdir(),'itfit-setup-tests-'));
const bundle=join(directory,'worker.mjs');
await build({entryPoints:['worker/strength-gateway.mjs'],outfile:bundle,bundle:true,format:'esm',platform:'neutral',loader:{'.sql':'text'},logLevel:'silent'});
const worker=(await import(pathToFileURL(bundle))).default;
await rm(directory,{recursive:true,force:true});

const origin='https://sila.itfit.cz';
const password='Only-a-local-test-42';
function digest(value){return createHash('sha256').update(value).digest('hex');}

async function fixture(t) {
  const {db,sqlite}=testDatabase();
  t.after(()=>sqlite.close());
  const mail=[],challenge=[];
  let mailStatus=200;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
      const {secret,response}=Object.fromEntries(options.body);
      challenge.push(response);
      assert.equal(secret,'test-secret-key');
      return Response.json({success:response!=='invalid',action:'itfit-registration',hostname:response==='wrong-host'?'elsewhere.test':'sila.itfit.cz'});
    }
    assert.equal(url,'https://api.resend.com/emails');
    assert.equal(options.headers.Authorization,'Bearer test-mail-key');
    if(mailStatus!==200)return Response.json({}, {status:mailStatus});
    const message=JSON.parse(options.body),link=new URL(message.text.match(/https:\/\/[^\s]+/)[0]);
    mail.push({...message,token:link.hash.slice('#aktivace='.length),link});
    return Response.json({id:'fixture-message'});
  });
  const env={DB:db,RESEND_API_KEY:'test-mail-key',ITFIT_ACCOUNT_FROM:'ITFIT <ucet@example.test>',
    TURNSTILE_SITE_KEY:'test-site-key',TURNSTILE_SECRET_KEY:'test-secret-key',ADMIN_ACCOUNT_ID:null};
  async function request(path,{method='GET',user,data,host=origin,requestOrigin=host}={}) {
    const headers={...(user?{Cookie:user.cookie,'X-Tempo-Account':user.id}:{})};
    if(method!=='GET')Object.assign(headers,{Origin:requestOrigin,'Content-Type':'application/json'});
    const response=await worker.fetch(new Request(host+path,{method,headers,body:JSON.stringify(data)}),env);
    return {status:response.status,headers:response.headers,body:await response.json()};
  }
  const post=(path,data,user)=>request(path,{method:'POST',data,user});
  const change=(mode,user)=>request('/api/admin/registration',{method:'PUT',data:{mode},user});
  await request('/api/session');
  const complete=(token,extra={})=>post('/api/account-setup/complete',{token,password,...extra});
  const existing=await complete(fixtureSetupLink(sqlite,'owner@example.test'));
  assert.equal(existing.status,201);
  const owner={...existing.body.user,cookie:existing.headers.get('Set-Cookie').split(';')[0]};
  env.ADMIN_ACCOUNT_ID=owner.id;
  // The original owner represents a pre-verification account with a valid active session.
  sqlite.prepare('DELETE FROM account_email_verifications WHERE account_id=?').run(owner.id);
  return {sqlite,env,owner,request,post,change,complete,mail,challenge,setMailStatus:value=>{mailStatus=value;}};
}

test('only the configured owner can send invitations and an invitation creates only a pending record',async t=>{
  const f=await fixture(t),login='friend@example.test';
  const ordinary=await f.complete(fixtureSetupLink(f.sqlite,'ordinary@example.test'));
  const user={...ordinary.body.user,cookie:ordinary.headers.get('Set-Cookie').split(';')[0]};
  const invite=(by)=>f.post('/api/admin/invitations',{login},by);
  assert.equal((await invite()).status,401);
  assert.equal((await invite(user)).status,403);
  assert.equal((await f.request('/api/admin/invitations',{user:f.owner,method:'POST',data:{login},requestOrigin:'https://other.test'})).status,403);
  assert.equal((await f.change('public',user)).status,403);
  assert.equal(f.mail.length,0);

  const issued=await invite(f.owner);
  assert.equal(issued.status,201);
  assert.deepEqual(Object.keys(issued.body).sort(),['expiresAt','login']);
  assert.equal(issued.headers.get('Set-Cookie'),null);
  const message=f.mail[0];
  assert.deepEqual(message.to,[login]);
  assert.equal(message.link.origin,origin);
  assert.equal(message.link.pathname,'/sila/ucet/');
  assert.equal(message.link.search,'');
  assert.match(message.token,/^[a-f0-9]{64}$/);
  assert.equal(f.sqlite.prepare('SELECT token_hash FROM account_setup_links WHERE login=?').get(login).token_hash,digest(message.token));
  assert.equal(f.sqlite.prepare('SELECT id FROM accounts WHERE login=?').get(login),undefined);
  const legacy=f.sqlite.prepare('INSERT INTO accounts(id,login,password_hash,salt,recovery_hash,created_at) VALUES(?,?,?,?,?,?)');
  assert.throws(()=>legacy.run(crypto.randomUUID(),login,'hash','salt','recovery',Date.now()),/Account setup required/);
  assert.equal((await f.post('/api/login',{login,password})).status,401);
  assert.equal((await invite(f.owner)).status,429);
  assert.equal(f.mail.length,1);

  const pending=(await f.request('/api/admin/overview',{user:f.owner})).body;
  assert.deepEqual(pending.invitations.map(row=>row.login),[login]);
  assert.equal(pending.users.find(row=>row.id===f.owner.id).verifiedAt,null);
  assert.ok(!JSON.stringify(pending).includes(message.token));

  const results=await Promise.all([
    f.complete(message.token,{login:'different@example.test',role:'admin'}),
    f.complete(message.token,{login:'different@example.test',role:'admin'}),
  ]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,400]);
  const active=results.find(r=>r.status===201);
  assert.equal(active.body.user.login,login);
  assert.equal(active.body.user.role,'user');
  assert.match(active.headers.get('Set-Cookie'),/HttpOnly; SameSite=Strict;.*Secure/);
  assert.match(active.body.recoveryCode,/^[a-f0-9]{64}$/);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM sessions WHERE account_id=?').get(active.body.user.id).n,1);
  assert.equal((await invite(f.owner)).status,409);
  const overview=(await f.request('/api/admin/overview',{user:f.owner})).body;
  assert.equal(overview.invitations.length,0);
  assert.ok(overview.users.find(row=>row.login===login).verifiedAt);
  assert.equal((await f.request('/api/session',{user:f.owner})).body.user.id,f.owner.id);
});

test('the owner can issue a manual link without an email provider and activation preserves the email status',async t=>{
  const f=await fixture(t),login='manual@example.test';
  delete f.env.RESEND_API_KEY;
  const issue=user=>f.post('/api/admin/invitations',{login,delivery:'link'},user);
  assert.equal((await issue()).status,401);
  const issued=await issue(f.owner);
  assert.equal(issued.status,201);
  const url=new URL(issued.body.url),token=url.hash.slice('#aktivace='.length);
  assert.equal(url.origin,origin);
  assert.match(token,/^[a-f0-9]{64}$/);
  assert.equal(f.mail.length,0);
  const pending=(await f.request('/api/admin/overview',{user:f.owner})).body;
  assert.deepEqual(pending.invitations.map(row=>row.login),[login]);
  assert.ok(!JSON.stringify(pending).includes(token));
  assert.equal((await f.complete(token)).status,201);
  assert.equal((await f.complete(token)).status,400);
  const active=(await f.request('/api/admin/overview',{user:f.owner})).body;
  assert.equal(active.invitations.length,0);
  assert.equal(active.users.find(row=>row.login===login).verifiedAt,null);
});

test('public registration stays closed until enabled, then requires a valid challenge and an email link',async t=>{
  const f=await fixture(t),login='self@example.test';
  const signup=proof=>f.post('/api/register',{login,password,'cf-turnstile-response':proof});
  assert.deepEqual((await f.request('/api/registration')).body,{mode:'invite',siteKey:null});
  assert.equal((await signup('valid')).status,403);
  assert.equal((await f.request('/tempo/api/register',{method:'POST',data:{login,password},host:'https://moje.itfit.cz'})).status,403);
  assert.equal(f.challenge.length,0);
  delete f.env.TURNSTILE_SECRET_KEY;
  assert.equal((await f.change('public',f.owner)).status,503);
  f.env.TURNSTILE_SECRET_KEY='test-secret-key';
  assert.equal((await f.change('public',f.owner)).body.mode,'public');
  assert.deepEqual((await f.request('/api/registration')).body,{mode:'public',siteKey:'test-site-key'});
  for(const proof of [undefined,'invalid','wrong-host'])assert.equal((await signup(proof)).status,400);
  assert.equal(f.mail.length,0);
  const requested=await signup('valid');
  assert.equal(requested.status,202);
  assert.equal(requested.headers.get('Set-Cookie'),null);
  assert.equal(f.sqlite.prepare('SELECT id FROM accounts WHERE login=?').get(login),undefined);
  assert.equal((await signup('valid')).status,202);
  assert.equal(f.mail.length,1);
  assert.equal((await f.complete(f.mail[0].token)).status,201);
  const existing=await signup('valid');
  assert.deepEqual([existing.status,existing.body,f.mail.length],[202,requested.body,1]);
  const pending=await f.post('/api/register',{login:'second@example.test','cf-turnstile-response':'valid'});
  assert.equal(pending.status,202);
  assert.equal((await f.post('/api/register',{login:'over-limit@example.test','cf-turnstile-response':'valid'})).status,429);
  assert.equal((await f.change('invite',f.owner)).body.mode,'invite');
  assert.equal((await f.complete(f.mail[1].token)).status,400);
  assert.equal((await f.change('public',f.owner)).status,200);
  assert.equal((await f.complete(f.mail[1].token)).status,400);
});

test('an expired or undelivered invitation cannot create an account and a definitive mail error permits retry',async t=>{
  const f=await fixture(t),login='retry@example.test';
  const token=fixtureSetupLink(f.sqlite,'expired@example.test',{expiresAt:Date.now()-1});
  assert.equal((await f.complete(token)).status,400);
  f.setMailStatus(422);
  const issue=()=>f.post('/api/admin/invitations',{login},f.owner);
  assert.equal((await issue()).status,503);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM account_setup_links').get().n,0);
  f.setMailStatus(200);
  assert.equal((await issue()).status,201);
  assert.equal((await f.complete(f.mail[0].token,{password:'short'})).status,400);
  assert.equal((await f.complete(f.mail[0].token)).status,201);
});
