import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {testDatabase,fixtureSetupLink} from './test-db.mjs';
import {canReadDigi} from '../clients/olda/src/digi.mjs';

const {outputFiles:[bundle]}=await build({entryPoints:['clients/olda/server/shared-worker.mjs'],
  bundle:true,format:'esm',platform:'neutral',write:false,loader:{'.sql':'text'},logLevel:'silent'});
const app=(await import('data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64'))).default;
async function setup(t){
  const {db,sqlite}=testDatabase(),env={DB:db,ADMIN_ACCOUNT_ID:null};
  t.after(()=>sqlite.close());
  const host='https://olda.test';
  async function send(user,method='GET',data,path='/api/coach-notes',override={}){
    const headers={'X-Tempo-Diary':'olda',...(user?{'X-Tempo-Account':user.id,Cookie:user.cookie}:{}),
      ...(data?{Origin:host,'Content-Type':'application/json'}:{}),...override};
    const res=await app.fetch(new Request(host+path,{method,headers,body:data?JSON.stringify(data):undefined}),env);
    assert.match(res.headers.get('Cache-Control'),/no-store/);
    return {status:res.status,json:await res.json(),cookie:res.headers.get('Set-Cookie')?.split(';')[0]};
  }
  await send(null,'GET',null,'/api/session');
  async function create(login){
    const info=await send(null,'POST',{token:fixtureSetupLink(sqlite,login),password:'Only-isolated-example-2026!'},'/api/account-setup/complete');
    assert.equal(info.status,201);
    return {...info.json.user,cookie:info.cookie};
  }
  const coach=await create('coach@example.test'),owner=await create('owner@example.test'),other=await create('other@example.test');
  env.ADMIN_ACCOUNT_ID=coach.id;
  sqlite.prepare('INSERT INTO diary_links VALUES (?,?,?,?)').run('olda',owner.id,coach.id,Date.now());
  const note={id:crypto.randomUUID(),kind:'idea',text:'Private draft <test>\nwith a second line',pinned:false,archived:false};
  return {env,sqlite,send,coach,owner,other,note};
}

test('IT – Digi requires the actual administrator and the current coach on every operation',async t=>{
  const {env,sqlite,send,coach,owner,other,note}=await setup(t);
  const allow=async account=>canReadDigi({scope:'olda',...(await send(account,'GET',null,'/api/session')).json});
  assert.equal(await allow(coach),true);
  assert.equal(await allow(owner),false);
  assert.equal((await send(coach,'POST',note)).status,201);
  for(const [who,status] of [[null,401],[other,403],[owner,403]]){
    for(const verb of ['GET','POST','PUT','DELETE']){
      const r=await send(who,verb,verb==='GET'?null:{...note,revision:1});
      assert.equal(r.status,status);
      assert.ok(!JSON.stringify(r.json).includes('Private draft'));
    }
  }
  assert.equal((await send(owner,'GET',null,undefined,{'X-Tempo-Account':coach.id})).status,409);
  assert.equal((await send(coach,'POST',note,undefined,{Origin:'https://wrong.test'})).status,403);
  env.ADMIN_ACCOUNT_ID=owner.id;
  assert.equal((await send(owner)).status,403);
  assert.equal((await send(coach)).status,403);
  assert.equal(await allow(coach),false);
  env.ADMIN_ACCOUNT_ID=other.id;
  assert.equal((await send(other)).status,403);
  sqlite.prepare("UPDATE diary_links SET coach_id=? WHERE id='olda'").run(other.id);
  assert.deepEqual((await send(other)).json.notes,[]);
  assert.equal((await send(coach)).status,403);
  sqlite.prepare("DELETE FROM diary_links WHERE id='olda'").run();
  assert.equal((await send(other)).status,403);
});

test('Private notes never enter the shared diary and edits require the current revision',async t=>{
  const {sqlite,send,coach,owner,note}=await setup(t);
  const shared=async who=>(await send(who,'GET',null,'/api/diary')).json;
  const before=await shared(owner);
  assert.equal((await send(coach,'POST',{...note,text:'   '})).status,400);
  assert.equal((await send(coach,'POST',{...note,text:'x'.repeat(3001)})).status,400);
  assert.equal((await send(coach,'POST',note)).status,201);
  assert.equal((await send(coach,'POST',note)).status,409);
  const [stored]=(await send(coach)).json.notes;
  assert.equal(stored.text,note.text);
  assert.equal(stored.revision,1);
  assert.equal((await send(coach,'PUT',{...stored,pinned:true,kind:'task'})).status,200);
  assert.equal((await send(coach,'PUT',stored)).status,409);
  assert.equal((await send(coach,'DELETE',stored)).status,409);
  const [changed]=(await send(coach)).json.notes;
  assert.equal(changed.kind,'task');assert.equal(changed.pinned,true);
  assert.equal((await send(coach,'PUT',{...changed,archived:true})).status,200);
  const [archived]=(await send(coach)).json.notes;
  assert.equal(archived.archived,true);
  for(const user of [owner,coach])assert.deepEqual(await shared(user),before);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM diary_history').get().n,0);
  assert.equal((await send(coach,'DELETE',archived)).status,200);
  assert.deepEqual((await send(coach)).json.notes,[]);
});
