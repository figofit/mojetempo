import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fixtureSetupLink,testDatabase} from './test-db.mjs';
import {planLegend} from '../worker/legend-model.mjs';
import {legendTargets,requestedTarget} from '../scripts/cloudflare_build.mjs';
import {pragueToday} from '../worker/legend-link.mjs';
import {DEFAULT_SETTINGS} from '../domain.mjs';
import {saveSession,ping} from '../week-log.mjs';

const today=pragueToday(),since='2026-03-01',day='2026-03-02',grant={since,pairs:'[]'};
const state=(...entries)=>({version:1,onboardingComplete:true,entries,settings:{...DEFAULT_SETTINGS}});
const strength=(...sessions)=>({version:1,active:null,plans:[],custom:[],stars:[],later:[],sessions,draft:null});
const rep=(qty,kg,warm=false)=>({qty:String(qty),kg:String(kg),warm,rir:'2'});
const row=(ex,name,sets)=>({id:'row-'+ex,ex,name,sets,machine:'private machine',target:'private goal',unit:'rep',load:'kg'});
const visit=(props={})=>({id:'visit1',date:day,created:day+'T12:00:00Z',plan:'',day:'',place:'Legend',name:'Private name',
  note:'Private strength note',duration:'35',mobility:true,ytwl:true,feeling:4,
  rows:[row('dumbbell-row','Přítah jednoručky',[rep(8,10,true),rep(6,16),rep(6,16),rep(6,16)])],...props});
const workout=(date=day)=>saveSession(state(),{date,together:false,legendGym:true,note:'Private diary note',
  groups:[{name:'Přítah jednoručky',rows:[{sets:3,reps:12,repsPerSide:6,weight:16}]}]},date).entry;
const tick=date=>ping(state(),{kind:'training',date,title:'Legend Gym'},date).entry;

test('only opted-in Legend visits cross the boundary, with no draft, notes, photos, plans or joint sessions',async()=>{
  const joint={...workout(),id:'together',together:true,photoId:'secret-image'};
  const home={...workout(),id:'home',type:'home'};
  const misc={...workout(),id:'other',title:'Jinde',legendGym:false};
  const source=state(joint,home,misc,workout('2026-02-20'));
  const visits={...strength(visit({id:'past',date:'2026-02-12'}),visit({id:'missing',place:''}),
    visit({id:'not',place:'Legendární hala'})),draft:visit()};
  const plan=await planLegend(source,visits,grant,day);
  assert.equal(plan.diary,null);assert.equal(plan.strength,null);assert.equal(plan.pairs,'[]');
});

test('one-tap attendance is filled once, working sets use both sides and private values stay in place',async()=>{
  const attended={...tick(day),note:'Keep original',photoId:'private-id'};
  const original=state(attended);
  const remote=strength(visit({place:'  LeGeNd    GYM  '}));
  const result=await planLegend(original,remote,grant,day);
  const first=result.diary.entries[0];
  assert.equal(first.id,attended.id);assert.equal(first.note,attended.note);assert.equal(first.photoId,attended.photoId);
  assert.equal(first.duration,35);assert.ok(first.didMobility&&first.didYtwl);
  assert.equal(first.energy,undefined);assert.equal(first.together,false);
  assert.doesNotMatch(JSON.stringify(first),/private strength|private name|private goal|private machine/i);
  assert.deepEqual(first.workout.exercises,[{exerciseId:'dumbbell-row',name:'Přítah jednoručky',pattern:'horizontal_pull',sets:3,reps:12,weight:16,repsPerSide:6}]);
  const repeat=await planLegend(result.diary,remote,{...grant,pairs:result.pairs},day);
  assert.equal(repeat.diary,null);assert.equal(repeat.strength,null);assert.equal(repeat.problems,0);
  assert.equal(original.entries[0].workout,undefined);
});

test('new diary, attendance only, per-arm quantities, private corrections and subsequent updates round trip',async()=>{
  const attendance=state(tick(day));
  const first=await planLegend(attendance,null,grant,day);
  const v=first.strength.sessions[0];
  assert.equal(v.rows.length,0);assert.equal(v.place,'Legend Gym');assert.equal(v.note,'');
  assert.equal(first.strength.plans.length,4);
  const full=workout();full.id=attendance.entries[0].id;
  const second=await planLegend(state(full),first.strength,{...grant,pairs:first.pairs},day);
  assert.equal(second.strength.sessions.length,1);
  const saved=second.strength.sessions[0];
  assert.equal(saved.id,v.id);assert.equal(saved.rows[0].sets.length,3);
  assert.equal(saved.rows[0].sets[0].qty,'6');assert.equal(saved.note,'');
  saved.rows[0].sets[0].kg='18,5';saved.note='Private strength note';
  const third=await planLegend(state(full),second.strength,{...grant,pairs:second.pairs},day);
  assert.equal(third.diary.entries[0].workout.exercises[0].weight,18.5);
  assert.equal(third.diary.entries[0].note,full.note);
  assert.equal(third.diary.entries[0].workout.exercises[1].sets,2);
});

test('warm sets, RIR, draft and unrelated visits survive an edit, conflicting edits and deletes do not clobber',async()=>{
  const remote={...strength(visit(),visit({id:'visit2',place:'Elsewhere'})),draft:visit()};
  const first=await planLegend(state(),remote,grant,day);
  const linked={...grant,pairs:first.pairs};
  first.diary.entries[0].workout.exercises[0].weight=19;
  const edited=await planLegend(first.diary,remote,linked,day);
  const sets=edited.strength.sessions[0].rows[0].sets;
  assert.deepEqual(sets[0],rep(8,10,true));assert.deepEqual(sets[1],rep(6,19));
  assert.equal(edited.strength.sessions[0].note,remote.sessions[0].note);
  assert.deepEqual(edited.strength.sessions[1],remote.sessions[1]);assert.deepEqual(edited.strength.draft,remote.draft);
  remote.sessions[0].rows[0].sets[1].kg='20';
  const conflict=await planLegend(first.diary,remote,linked,day);
  assert.equal(conflict.problems,1);assert.equal(conflict.diary,null);assert.equal(conflict.strength,null);
  assert.equal((await planLegend(state(),remote,linked,day)).diary,null);
  assert.equal((await planLegend(first.diary,strength(),linked,day)).strength,null);
});

test('seconds, multiple visits and two different full records on the same day',async()=>{
  const holding={...row('plank','Plank',[rep(45,0)]),unit:'sec',load:'body'};
  const data=await planLegend(state(),strength(visit({rows:[holding]}),visit({id:'two'})),grant,day);
  assert.equal(data.diary.entries.length,2);
  assert.equal(data.diary.entries[0].workout.exercises[0].unit,'sec');
  const collision=await planLegend(state(workout()),strength(visit({rows:[holding]})),grant,day);
  assert.equal(collision.problems,1);assert.equal(collision.diary,null);assert.equal(collision.strength,null);
});

const built=await build({entryPoints:['worker/strength-gateway.mjs'],bundle:true,format:'esm',platform:'neutral',write:false,loader:{'.sql':'text'}});
const gateway=(await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))).default;
async function setup(t){
  const {db,sqlite}=testDatabase();t.after(()=>sqlite.close());
  const env={DB:db},host='https://olda.test',sila='https://sila.test';
  const call=(path,user,data,site=host,extra={})=>{
    const method=data===undefined?'GET':(path==='/api/diary'||path==='/api/strength')?'PUT':'POST';
    const headers={'Sec-Fetch-Site':'same-origin',Accept:'application/json',...(user?{Cookie:user.cookie,'X-Tempo-Account':user.id}:{}),
      ...(data===undefined?{}:{Origin:site,'Content-Type':'application/json'}),...extra};
    return gateway.fetch(new Request(site+path,{method,headers,body:JSON.stringify(data)}),{...env,...(site===host?{OLDA_DIARY:'olda'}:{})});
  };
  await call('/api/session');
  const register=async login=>{
    const result=await call('/api/account-setup/complete',null,{token:fixtureSetupLink(sqlite,login),password:'Only-local-fixture-pass!'});
    assert.equal(result.status,201);
    return {...(await result.json()).user,cookie:result.headers.get('Set-Cookie').split(';')[0]};
  };
  const owner=await register('owner@example.test'),coach=await register('coach@example.test'),other=await register('other@example.test');
  sqlite.prepare('INSERT INTO diary_links VALUES(?,?,?,?)').run('olda',owner.id,coach.id,Date.now());
  const remote={owner:owner.id,state:null,revision:0};
  env.SILA_SERVICE={fetch:async request=>{
    if(request.method==='GET')return Response.json(remote);
    assert.equal(new URL(request.url).origin,sila);
    assert.equal(request.headers.get('Origin'),sila);
    assert.equal(request.headers.get('Cookie'),owner.cookie);
    const data=await request.json();
    if(data.owner!==remote.owner||data.revision!==remote.revision)return new Response(null,{status:409});
    remote.state=data.state;remote.revision++;
    return Response.json({revision:remote.revision});
  }};
  const sync=(user=owner,data,headers)=>call('/api/strength',user,data,sila,headers);
  const settings=(user=owner,enabled)=>call('/api/legend-link',user,enabled===undefined?undefined:{enabled});
  return {owner,coach,other,call,sync,settings,remote,sqlite};
}

test('gateway accepts consent only from the linked owner and never uses a coach session to link',async t=>{
  const {owner,coach,other,call,sync,settings,remote,sqlite}=await setup(t);
  assert.equal((await call('/api/legend-link')).status,401);
  assert.equal((await settings(coach,true)).status,403);assert.equal((await settings(other,true)).status,403);
  assert.equal((await call('/api/legend-link',owner,{enabled:true},undefined,{Origin:'https://other.test'})).status,403);
  assert.equal((await call('/api/legend-link',owner,{enabled:true},undefined,{'X-Tempo-Account':coach.id})).status,409);
  assert.equal((await settings(owner,'yes')).status,400);
  assert.deepEqual(await (await settings()).json(),{enabled:false});
  assert.equal((await call('/api/diary',coach,{revision:0,state:state(workout(today))})).status,200);
  await sync();assert.equal(remote.revision,0);
  assert.equal((await (await settings(owner,true)).json()).enabled,true);
  await sync(coach);await sync(other);await sync(owner,undefined,{'Sec-Fetch-Site':'cross-site'});
  assert.equal(remote.revision,0);
  const initial=await (await sync()).json();
  assert.equal(initial.revision,1);assert.equal(initial.state.sessions[0].rows[0].sets[0].qty,'6');
  await sync();assert.equal(remote.revision,1);
  sqlite.prepare('UPDATE diary_links SET coach_id=? WHERE id=?').run(other.id,'olda');
  assert.equal((await (await settings()).json()).enabled,false);
});

test('successful strength save immediately fills attendance and backs up the shared diary, disabling stops sync',async t=>{
  const {call,owner,coach,sync,remote,settings,sqlite}=await setup(t);
  const diary=async()=>(await call('/api/diary',coach)).json();
  await call('/api/diary',owner,{revision:0,state:state(tick(today))});
  await settings(owner,true);
  const snapshot=strength(visit({date:today}));
  assert.equal((await sync(owner,{owner:owner.id,revision:0,state:snapshot})).status,200);
  const after=await diary();
  assert.equal(after.state.entries.length,1);assert.equal(after.revision,2);
  assert.equal(after.state.entries[0].workout.exercises[0].repsPerSide,6);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM diary_history WHERE account_id=?').get(owner.id).n,2);
  assert.ok((await (await settings()).json()).last);
  await sync();assert.equal((await diary()).revision,2);
  await settings(owner,false);
  snapshot.sessions[0].duration='99';
  await sync(owner,{owner:owner.id,revision:remote.revision,state:snapshot});
  assert.equal((await diary()).state.entries[0].duration,35);
});

test('a later independent Síla entry takes the place of our untouched attendance mirror only',async()=>{
  const diary=state(tick(day));
  const first=await planLegend(diary,null,grant,day);
  const remote=first.strength;
  remote.sessions.push(visit());
  const linked={...grant,pairs:first.pairs};
  const next=await planLegend(diary,remote,linked,day);
  assert.equal(next.strength.sessions.length,1);
  assert.deepEqual(next.strength.sessions[0],visit());
  assert.equal(next.diary.entries.length,1);
  assert.equal(next.diary.entries[0].id,diary.entries[0].id);
  assert.equal(next.diary.entries[0].workout.exercises[0].reps,12);
  const again=await planLegend(next.diary,next.strength,{...grant,pairs:next.pairs},day);
  assert.equal(again.strength,null);assert.equal(again.diary,null);
  remote.sessions[0].note='Written by the user';
  const keep=await planLegend(diary,remote,linked,day);
  assert.equal(keep.strength,null);
});

test('only an explicit paired release uses the two existing bindings, with no DNS or new database',async()=>{
  const run=(command,args)=>({status:0,stdout:args[2].includes('ITFIT-Gateway')?'legend\n':'olda\n'});
  assert.equal(requestedTarget(run),'olda-legend');
  const database={name:'mojetempo-db',uuid:'diary-db'};
  const production={d1_databases:{DB:{id:database.uuid}},services:{SILA_SERVICE:{service:'itfit-silovy-denik'}}};
  const project={name:'figofit-mojetempo',subdomain:'figofit-mojetempo.pages.dev',deployment_configs:{production}};
  const api=async (path,method)=>{assert.equal(method,undefined);return path.startsWith('/d1/')?[database]:project;};
  assert.deepEqual(await legendTargets(api),{database,project});
  production.services.SILA_SERVICE.service='wrong';
  await assert.rejects(()=>legendTargets(api));
});
