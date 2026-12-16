import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {testDatabase,fixtureSetupLink} from './test-db.mjs';

async function service(entry){
  const {outputFiles:[bundle]}=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',
    loader:{'.sql':'text'},write:false,logLevel:'silent'});
  return (await import('data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64'))).default;
}
const gateway=await service('worker/strength-gateway.mjs'),olda=await service('clients/olda/server/shared-worker.mjs');
const oldHost='https://olda.itfit.cz',mainHost='https://sila.itfit.cz';
const adminPass='Local-admin-example-12',former='Local-member-example-13',password='New-local-password-14';
const reset='/api/admin/password-reset',finish='/api/password-reset/complete';
const fromUrl=url=>new URL(url).hash.slice('#obnova='.length);
const digest=value=>createHash('sha256').update(value).digest('hex');

async function fixture(t){
  const {db,sqlite}=testDatabase(),env={DB:db,ADMIN_ACCOUNT_ID:null};
  t.after(()=>sqlite.close());
  const mail=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.resend.com/emails');assert.equal(options.redirect,'error');
    mail.push(JSON.parse(options.body));return Response.json({id:'local'},{status:env.mailStatus||200});
  });
  const call=async(path,data,user,{host=mainHost,origin=host,method=data?'POST':'GET'}={})=>{
    const headers={...(data?{Origin:origin,'Content-Type':'application/json'}:{}),
      ...(user?{Cookie:user.cookie,'X-Tempo-Account':user.id}:{})};
    const request=new Request(host+path,{method,headers,body:JSON.stringify(data)});
    const response=await (host===oldHost?olda:gateway).fetch(request,env);
    assert.match(response.headers.get('Cache-Control'),/no-store/);
    const body=await response.json();
    return {body,status:response.status,cookie:response.headers.get('Set-Cookie')?.split(';')[0]};
  };
  await call('/api/session');
  async function create(login,pass){
    const token=fixtureSetupLink(sqlite,login);
    const r=await call('/api/account-setup/complete',{token,password:pass});
    assert.equal(r.status,201);
    return {...r.body.user,code:r.body.recoveryCode,cookie:r.cookie};
  }
  const admin=await create('trener@example.test',adminPass);
  env.ADMIN_ACCOUNT_ID=admin.id;
  const member=await create('clen@example.test',former);
  sqlite.prepare('DELETE FROM account_email_verifications WHERE account_id=?').run(member.id);
  sqlite.prepare("INSERT INTO diary_links VALUES('olda',?,?,?)").run(member.id,admin.id,Date.now());
  const input={accountId:member.id,login:member.login,delivery:'link',confirmed:true,adminPassword:adminPass};
  const issue=(extra={},host=oldHost)=>call(reset,{...input,...extra},admin,{host});
  const complete=(token,options={})=>call(finish,{token,password,...options});
  const valid=async user=>(await call('/api/session',undefined,user)).body.user?.id===user.id;
  return {admin,member,sqlite,env,call,input,issue,complete,valid,mail};
}

test('recovery requires the signed-in matching admin, re-authentication and explicit recipient confirmation',async t=>{
  const {admin,member,sqlite,call,input,issue,mail}=await fixture(t);
  assert.equal((await call(reset,input)).status,401);
  assert.equal((await call(reset,input,member)).status,403);
  assert.equal((await call(reset,input,{...member,id:admin.id})).status,409);
  assert.equal((await call(reset,input,admin,{origin:'https://elsewhere.test'})).status,403);
  assert.equal((await issue({login:admin.login})).status,409);
  assert.equal((await issue({confirmed:false})).status,400);
  assert.equal((await issue({adminPassword:former})).status,403);
  assert.equal((await issue({adminPassword:null})).status,403);
  assert.equal((await issue({delivery:'email'})).status,503);
  assert.equal((await issue({delivery:'sms'})).status,400);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM account_password_resets').get().n,0);
  assert.equal(mail.length,0);
});
test('manual handoff across Olda and Síla preserves the diary, rotates the key and revokes only the target sessions',async t=>{
  const {admin,member,sqlite,call,issue,complete,valid,mail}=await fixture(t);
  const old=sqlite.prepare('SELECT * FROM accounts WHERE id=?').get(member.id);
  sqlite.prepare("UPDATE diaries SET revision=7,state='test data' WHERE account_id=?").run(member.id);
  const second=await call('/api/login',{login:member.login,password:former},undefined,{host:oldHost});
  const issued=await issue({url:'https://elsewhere.test',to:admin.login});
  assert.equal(issued.status,201);assert.equal(mail.length,0);assert.ok(issued.body.canCompose);
  assert.match(issued.body.url,/^https:\/\/sila\.itfit\.cz\/ucet\/obnova\/#obnova=[0-9a-f]{64}$/);
  const token=fromUrl(issued.body.url);
  const row=sqlite.prepare('SELECT * FROM account_password_resets').get();
  assert.equal(row.token_hash,digest(token));assert.ok(!JSON.stringify(row).includes(token));
  assert.equal(row.expires_at-row.created_at,86_400_000);assert.equal(row.account_id,member.id);
  assert.equal(issued.body.expiresAt,row.expires_at);
  assert.deepEqual(sqlite.prepare('SELECT * FROM accounts WHERE id=?').get(member.id),old);
  assert.ok(await valid(member));assert.equal((await issue()).status,429);
  assert.equal((await complete(token,{password:'short'})).status,400);
  assert.equal((await call('/api/account-setup/complete',{token,password})).status,400);
  const [a,b]=await Promise.all([complete(token,{login:admin.login}),complete(token)]);
  assert.deepEqual([a.status,b.status].sort(),[200,400]);
  const ok=a.status===200?a:b;
  assert.ok(ok.body.olda);assert.ok(!ok.cookie);assert.match(ok.body.recoveryCode,/^[a-f0-9]{64}$/);
  assert.equal((await complete(token)).status,400);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM account_password_resets').get().n,0);
  assert.equal(await valid(member),false);
  assert.equal(await valid({...member,cookie:second.cookie}),false);
  assert.ok(await valid(admin));
  assert.equal(sqlite.prepare('SELECT state FROM diaries WHERE account_id=?').get(member.id).state,'test data');
  assert.equal(sqlite.prepare('SELECT owner_id FROM diary_links').get().owner_id,member.id);
  assert.equal(sqlite.prepare('SELECT * FROM account_email_verifications WHERE account_id=?').get(member.id),undefined);
  assert.equal((await call('/api/login',{login:member.login,password:former})).status,401);
  assert.equal((await call('/api/recover',{login:member.login,password:former,recoveryCode:member.code})).status,401);
  for(const host of [oldHost,mainHost]){
    const login=await call('/api/login',{login:member.login,password},undefined,{host});
    assert.equal(login.status,200);assert.equal(login.body.user.id,member.id);
  }
  assert.equal((await call('/api/recover',{login:member.login,password:former,recoveryCode:ok.body.recoveryCode})).status,200);
});

test('server delivery never reveals the link to the admin, accepts only the recorded address and handles service errors',async t=>{
  const {env,mail,issue,complete,member,sqlite}=await fixture(t);
  env.ITFIT_ACCOUNT_FROM='ITFIT <mail@example.test>';env.RESEND_API_KEY='fixture-only';
  assert.equal((await issue({delivery:'email',confirmed:false})).status,400);
  env.mailStatus=422;
  assert.equal((await issue({delivery:'email'})).status,503);
  assert.equal(sqlite.prepare('SELECT * FROM account_password_resets').get(),undefined);
  env.mailStatus=200;
  sqlite.prepare('INSERT INTO account_email_verifications VALUES(?,?)').run(member.id,Date.now());
  const sent=await issue({delivery:'email',confirmed:false,to:'not-this@example.test'},mainHost);
  assert.equal(sent.status,201);assert.deepEqual(Object.keys(sent.body).sort(),['delivery','expiresAt','requestId']);
  const message=mail.at(-1);
  assert.match(message.text,/24 hodin od vytvoření/);
  assert.deepEqual(message.to,[member.login]);
  const link=message.text.match(/https:\/\/\S+/)[0];
  assert.ok(link.startsWith(mainHost+'/ucet/obnova/#obnova='));
  assert.ok(!JSON.stringify(sent.body).includes(fromUrl(link)));
  assert.equal((await complete(fromUrl(link))).status,200);
});
test('a reset lasts exactly 24 hours and never extends an earlier stored deadline',async t=>{
  const {issue,complete,sqlite}=await fixture(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const legacy=await issue();
  sqlite.prepare('UPDATE account_password_resets SET expires_at=?').run(now+30*60_000);
  now+=30*60_000;
  assert.equal((await complete(fromUrl(legacy.body.url))).status,400);
  const expired=await issue();
  now+=86_400_000;
  assert.equal((await complete(fromUrl(expired.body.url))).status,400);
  const active=await issue();
  now+=86_399_999;
  assert.equal((await complete(fromUrl(active.body.url))).status,200);
});
test('reissued, revoked, expired and obsolete links cannot change access or invalidate active sessions',async t=>{
  const {env,admin,member,sqlite,issue,complete,call,valid}=await fixture(t);
  const a=await issue();
  sqlite.exec('UPDATE account_password_resets SET created_at=created_at-61000');
  const b=await issue();
  assert.equal((await complete(fromUrl(a.body.url))).status,400);
  assert.equal((await call(reset,{requestId:b.body.requestId},member,{method:'DELETE'})).status,403);
  await call(reset,{requestId:a.body.requestId},admin,{method:'DELETE'});
  assert.equal(sqlite.prepare('SELECT request_id FROM account_password_resets').get().request_id,b.body.requestId);
  assert.equal((await call(reset,{requestId:b.body.requestId},admin,{method:'DELETE'})).status,200);
  assert.equal((await complete(fromUrl(b.body.url))).status,400);
  const c=await issue();
  sqlite.exec('UPDATE account_password_resets SET expires_at=1');
  assert.equal((await complete(fromUrl(c.body.url))).status,400);
  const d=await issue();
  env.ADMIN_ACCOUNT_ID=null;
  assert.equal((await complete(fromUrl(d.body.url))).status,400);
  assert.ok(await valid(member));
  env.ADMIN_ACCOUNT_ID=admin.id;
  const recovery=await call('/api/recover',{login:member.login,password:former,recoveryCode:member.code});
  assert.equal(recovery.status,200);
  assert.equal((await complete(fromUrl(d.body.url))).status,400);
  assert.ok(await valid({...member,cookie:recovery.cookie}));
});
test('access documents are isolated and network-only, the gateway adds links only to existing account rows',async t=>{
  const {env}=await fixture(t);
  for(const [handler,host] of [[olda,oldHost],[gateway,mainHost]])for(const path of ['/ucet/sprava/','/ucet/obnova/']){
    const response=await handler.fetch(new Request(host+path),env);
    assert.equal(response.status,200);assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');
    assert.match(response.headers.get('Cache-Control'),/no-store/);
    const html=await response.text();
    if(path==='/ucet/sprava/'){
      assert.equal(html.match(/Odkaz platí 24 hodin od vytvoření/g)?.length,2);
      assert.doesNotMatch(html,/30 minut/);
      assert.match(html,/dateStyle:'medium',timeStyle:'short',timeZone:'Europe\/Prague'/);
    }
    const [,nonce,script]=html.match(/<script nonce="([a-f0-9]{64})">([\s\S]*?)<\/script>/);
    assert.ok(response.headers.get('Content-Security-Policy').includes("script-src 'nonce-"+nonce+"'"));
    assert.doesNotThrow(()=>new Function(script));
    assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(script));
    assert.ok(!html.includes('clen@example.test'));
  }
  const accountsSource="function accountAdminView({users},offset){return users.map(user=>`<li><small>${user.verifiedAt?'E-mail ověřený':'E-mail bez ověření'}</small></li>`).join('')}";
  const sw="const cacheName='itfit-strength-shell-abcdef0123';";
  env.SILA_SERVICE={fetch:req=>new Response(req.url.endsWith('.mjs')?accountsSource:sw,{headers:{'Content-Type':'text/javascript'}})};
  const read=async p=>(await gateway.fetch(new Request(mainHost+p),env)).text();
  const result=await read('/sila/accounts.mjs');
  const render=new Function('esc',result+';return accountAdminView')(s=>s);
  assert.match(render({users:[{id:'xyz',login:'abc@example.test'}]},50),/\/ucet\/sprava\/#50\/xyz/);
  assert.match(await read('/service-worker.js'),/-accounts-v1/);
});
