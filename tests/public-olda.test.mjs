import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {testDatabase,fixtureSetupLink} from './test-db.mjs';
import {emptyDiary} from '../sync-rules.mjs';
import {validateEntry} from '../domain.mjs';
const directory=await mkdtemp(join(tmpdir(),'public-olda-test-'));
await build({entryPoints:['clients/olda/server/shared-worker.mjs','worker/index.mjs'],outdir:directory,bundle:true,format:'esm',platform:'neutral',outExtension:{'.js':'.mjs'},loader:{'.sql':'text'},logLevel:'silent'});
const publicWorker=(await import(pathToFileURL(join(directory,'clients/olda/server/shared-worker.mjs')))).default;
const privateWorker=(await import(pathToFileURL(join(directory,'worker/index.mjs')))).default;
await rm(directory,{recursive:true,force:true});

test('the owner and coach can read and write, guests cannot read diary data or referenced photos',async()=>{
 const {db,sqlite}=testDatabase(),env={DB:db,OLDA_PRESENTATION:JSON.stringify({dedication:'Private gift'})};
 const request=(worker,path,{method='GET',data,headers={}}={})=>worker.fetch(new Request('https://diary.test'+path,{method,headers:{...headers,...(method!=='GET'?{Origin:'https://diary.test','Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})}),env);
 try{
  const users=[];
  await request(privateWorker,'/api/session');
  for(const login of ['owner@example.test','coach@example.test','other@example.test']){
   const response=await request(privateWorker,'/api/account-setup/complete',{method:'POST',data:{token:fixtureSetupLink(sqlite,login),password:'Only-isolated-fixture-2026!'}});assert.equal(response.status,201);const {user}=await response.json();users.push({...user,cookie:response.headers.get('Set-Cookie').split(';')[0]});
  }
  const [owner,coach,other]=users;
  await db.prepare('INSERT INTO diary_links VALUES(?,?,?,?)').bind('olda',owner.id,coach.id,Date.now()).run();
  const state=emptyDiary();state.entries=[validateEntry({id:'shared-training',type:'strength',date:'2026-10-21',duration:0,durationUnknown:true,together:true,title:'Zapsaný trénink',didMobility:true,didYtwl:true,photoId:'visible',workout:{focus:'unspecified',splitName:'',exercises:[{name:'Testovací přítah',pattern:'horizontal_pull',sets:0,setsUnknown:true}]}}).entry];
  await db.prepare('UPDATE diaries SET revision=7,state=? WHERE account_id=?').bind(JSON.stringify(state),owner.id).run();
  const png=new Uint8Array([137,80,78,71,13,10,26,10,1,2]);
  for(const [account,id] of [[owner,'visible'],[owner,'unreferenced'],[other,'other-photo']])await db.prepare('INSERT INTO photos VALUES(?,?,?,?,?)').bind(account.id,id,'image/png',png.buffer,Date.now()).run();
  for(const path of ['/api/public-diary','/api/public-photos/visible','/api/public-photos/unreferenced','/api/public-photos/other-photo','/api/public-photos/missing']){
    const response=await request(publicWorker,path);
    assert.equal(response.status,404);
    assert.doesNotMatch(await response.text(),/shared-training|Testovací přítah/);
  }
  for(const headers of [{},{Cookie:other.cookie}]){
    assert.deepEqual(await (await request(publicWorker,'/api/presentation',{headers})).json(),{profile:{}});
  }
  for(const member of [owner,coach]){
    const headers={Cookie:member.cookie,'X-Tempo-Account':member.id};
    assert.equal((await (await request(publicWorker,'/api/diary',{headers})).json()).revision,7);
    assert.equal((await (await request(publicWorker,'/api/presentation',{headers})).json()).profile.dedication,'Private gift');
    const photo=await request(publicWorker,'/api/photos/visible',{headers});
    assert.equal(photo.status,200);assert.deepEqual(new Uint8Array(await photo.arrayBuffer()),png);
  }
  assert.equal((await request(privateWorker,'/api/public-diary',{headers:{'X-Tempo-Diary':'olda','X-Tempo-Account':owner.id}})).status,404);
  assert.equal((await request(publicWorker,'/api/diary')).status,401);
  for(const path of ['/api/diary','/api/photos/visible'])assert.equal((await request(publicWorker,path,{method:'PUT',data:{revision:7,state},headers:{'X-Tempo-Account':owner.id}})).status,401);
  assert.equal((await request(publicWorker,'/api/public-diary',{method:'PUT',data:{revision:7,state}})).status,404);
  assert.equal((await request(publicWorker,'/api/public-photos/visible',{method:'PUT',data:{}})).status,404);
  const auth={Cookie:coach.cookie,'X-Tempo-Account':coach.id};const saved=await request(publicWorker,'/api/diary',{method:'PUT',data:{revision:7,state},headers:auth});assert.equal(saved.status,200);
  const reloaded=await (await request(publicWorker,'/api/diary',{headers:{Cookie:owner.cookie,'X-Tempo-Account':owner.id}})).json();
  assert.equal(reloaded.revision,8);
  assert.equal(reloaded.state.entries[0].didMobility,true);assert.equal(reloaded.state.entries[0].didYtwl,true);
  assert.equal((await request(publicWorker,'/api/diary',{headers:{Cookie:other.cookie,'X-Tempo-Account':other.id}})).status,403);
  await db.prepare('DELETE FROM diary_links WHERE id=?').bind('olda').run();assert.equal((await request(publicWorker,'/api/public-diary')).status,404);
 }finally{sqlite.close();}
});
