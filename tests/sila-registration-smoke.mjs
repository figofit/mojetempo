import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {fixtureSetupLink,testDatabase} from './test-db.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.ITFIT_PLAYWRIGHT_PATH||'playwright');
const strengthRoot=fileURLToPath(new URL('../../silovy-denik/',import.meta.url));
execFileSync(process.execPath,['scripts/build.mjs'],{cwd:strengthRoot});
const strength=(await import(pathToFileURL(join(strengthRoot,'dist/server/index.js')))).default;
const temp=await mkdtemp(join(tmpdir(),'itfit-sila-smoke-'));
const bundle=join(temp,'gateway.mjs');
await build({entryPoints:['worker/strength-gateway.mjs'],outfile:bundle,bundle:true,format:'esm',platform:'neutral',loader:{'.sql':'text'},logLevel:'silent'});
const gateway=(await import(pathToFileURL(bundle))).default;

const {db,sqlite}=testDatabase(),strengthSqlite=new DatabaseSync(':memory:');
strengthSqlite.exec('CREATE TABLE strength_diaries(owner TEXT PRIMARY KEY,revision INTEGER NOT NULL,contents TEXT NOT NULL)');
const strengthDb={prepare(sql){return {bind(...values){return {
  first:()=>strengthSqlite.prepare(sql).get(...values),run:()=>({meta:{changes:strengthSqlite.prepare(sql).run(...values).changes}}),
};}};}};

const mail=[],faults=[];
globalThis.fetch=async (url,options)=>{
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
    return Response.json({success:options.body.get('response')==='fixture-proof',hostname:'127.0.0.1',action:'itfit-registration'});
  }
  assert.equal(url,'https://api.resend.com/emails');
  const message=JSON.parse(options.body),link=message.text.match(/http:\/\/127\.0\.0\.1:[^\s]+/)[0];
  mail.push({login:message.to[0],link});
  return Response.json({id:'local-message'});
};

const env={DB:db,ITFIT_ACCOUNT_FROM:'ITFIT <ucet@example.test>',
  TURNSTILE_SITE_KEY:'fixture-site-key',TURNSTILE_SECRET_KEY:'fixture-secret-key',ADMIN_ACCOUNT_ID:null,
  SILA_SERVICE:{fetch:request=>strength.fetch(request,{DB:strengthDb,TEMPO_AUTH:db})},
};
const server=createServer(async (incoming,outgoing)=>{
  try{
    if(incoming.headers.host!==new URL(env.ITFIT_ACCOUNT_SETUP_ORIGIN).host){outgoing.writeHead(403).end();return;}
    if(incoming.url==='/service-worker.js?fixture=old'){
      outgoing.writeHead(200,{'Content-Type':'application/javascript'}).end(`
        self.addEventListener('install',()=>self.skipWaiting());
        self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
        self.addEventListener('fetch',event=>{
          const url=new URL(event.request.url);
          if(url.pathname==='/sila/app.mjs'&&!url.search)event.respondWith(new Response('document.body.dataset.oldDiary="true";',
            {headers:{'Content-Type':'application/javascript'}}));
        });`);
      return;
    }
    const chunks=[];
    for await(const chunk of incoming)chunks.push(chunk);
    const response=await gateway.fetch(new Request(env.ITFIT_ACCOUNT_SETUP_ORIGIN+incoming.url,{
      method:incoming.method,headers:incoming.headers,body:chunks.length?Buffer.concat(chunks):undefined,
    }),env);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){faults.push(error.message);outgoing.writeHead(500).end();}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
env.ITFIT_ACCOUNT_SETUP_ORIGIN=origin;
const password='Only-local-testing-2026!';
let browser;

try{
  await gateway.fetch(new Request(origin+'/api/session'),env);
  const setup=fixtureSetupLink(sqlite,'spravce@example.test');
  const seed=await gateway.fetch(new Request(origin+'/api/account-setup/complete',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({token:setup,password}),
  }),env);
  assert.equal(seed.status,201);
  env.ADMIN_ACCOUNT_ID=(await seed.json()).user.id;

  browser=await chromium.launch({executablePath:process.env.ITFIT_CHROMIUM||undefined,headless:true,
    args:['--disable-breakpad','--disable-crash-reporter','--disable-background-networking']});
  const admin=await browser.newPage({viewport:{width:1280,height:900}});
  const guest=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
  const publicUser=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
  for(const page of [admin,guest,publicUser])page.on('pageerror',error=>faults.push(error.message));

  await admin.goto(origin);
  await admin.getByText('Deník je zatím na pozvánku.',{exact:false}).waitFor();
  await admin.getByLabel('E-mail',{exact:true}).fill('spravce@example.test');
  await admin.getByLabel('Heslo',{exact:true}).fill(password);
  await admin.getByRole('button',{name:'Přihlásit se'}).click();
  await admin.getByRole('button',{name:'Účet a zálohy'}).click();
  await admin.getByRole('button',{name:'Uživatelé'}).click();
  await admin.getByLabel('E-mail uživatele').fill('klient@example.test');
  await admin.getByRole('button',{name:'Vytvořit pozvánku'}).click();
  await admin.getByText('Pozvánka pro klient@example.test je připravená.').waitFor();
  await admin.getByRole('heading',{name:'Čekají na přijetí'}).waitFor();
  const manualLink=await admin.getByLabel('Jednorázový odkaz').inputValue();
  await admin.getByRole('button',{name:'Zkopírovat odkaz'}).waitFor();
  assert.equal(mail.length,0);

  await guest.goto(origin);
  await guest.evaluate(async()=>{
    await navigator.serviceWorker.register('/service-worker.js?fixture=old');
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  await guest.reload();
  await guest.waitForSelector('body[data-old-diary="true"]');
  const entry=await guest.goto(manualLink);
  assert.equal(entry.headers()['cache-control'],'no-store');
  assert.match(await entry.text(),/\/sila\/app\.mjs\?ucet=1/);
  await guest.getByRole('heading',{name:'Nastav si heslo'}).waitFor();
  assert.equal(new URL(guest.url()).hash,'');
  await guest.getByLabel('Nové heslo (alespoň 12 znaků)').fill(password+'klient');
  await guest.getByRole('button',{name:'Aktivovat účet'}).click();
  await guest.getByRole('heading',{name:'Uschovej obnovovací klíč'}).waitFor();
  await guest.getByRole('button',{name:'Mám uloženo'}).click();
  await guest.getByRole('button',{name:'Účet a zálohy'}).click();
  assert.equal((await guest.request.get(origin+'/api/session')).status(),200);
  assert.equal(await guest.getByRole('button',{name:'Uživatelé'}).count(),0);

  env.RESEND_API_KEY='smoke-mail-key';
  await admin.getByRole('button',{name:'Zpět k účtu'}).click();
  await admin.getByRole('button',{name:'Uživatelé'}).click();
  await admin.getByRole('button',{name:'Otevřít veřejnou registraci'}).click();
  await admin.getByText('Režim registrace uložen.').waitFor();
  await admin.getByText('klient@example.test',{exact:true}).waitFor();
  assert.equal(await admin.getByRole('heading',{name:'Čekají na přijetí'}).count(),0);

  await publicUser.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',route=>route.fulfill({
    contentType:'application/javascript',
    body:`window.turnstile={ready(fn){fn()},render(node,opts){node.innerHTML='<input type="hidden" name="cf-turnstile-response" value="fixture-proof">';opts.callback('fixture-proof');return 'fixture'},reset(){},remove(){}};`,
  }));
  await publicUser.goto(origin+'/sila/ucet/#registrace');
  await publicUser.getByRole('heading',{name:'Vytvořit účet'}).waitFor();
  await publicUser.getByLabel('E-mail',{exact:true}).fill('verejnost@example.test');
  assert.equal(await publicUser.locator('input[name=password]').count(),0);
  await publicUser.getByRole('button',{name:'Poslat ověřovací odkaz'}).click();
  await publicUser.getByText('Pokud je možné pro tento e-mail vytvořit účet',{exact:false}).waitFor();
  assert.equal(mail[0].login,'verejnost@example.test');
  await publicUser.goto(mail[0].link);
  await publicUser.getByLabel('Nové heslo (alespoň 12 znaků)').fill(password+'verejnost');
  await publicUser.getByRole('button',{name:'Aktivovat účet'}).click();
  await publicUser.getByRole('heading',{name:'Uschovej obnovovací klíč'}).waitFor();
  assert.ok(await publicUser.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(faults,[]);
  console.log('Prohlížeč: pozvánka od správce, aktivace účtu, přepnutí režimu a veřejná registrace prošly.');
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
  sqlite.close();strengthSqlite.close();
  await rm(temp,{recursive:true,force:true});
}
