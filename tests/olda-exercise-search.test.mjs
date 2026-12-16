import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS,validateEntry} from '../domain.mjs';
import {exerciseOptions,searchExercises,lookupExercise,exerciseKey,splitKind,sideText,parts} from '../exercise-index.mjs';
import {exerciseTimeline,saveSession,sessionGroups,sessionProgress,recordFor,patternFor,lastTemplate} from '../week-log.mjs';

const today='2026-03-18';
const diary=()=>({version:1,onboardingComplete:true,settings:{...DEFAULT_SETTINGS},entries:[]});
const group=(name,weight=14,extra={})=>({name,rows:[{sets:2,reps:12,weight,...extra}]});
const write=(state,date,groups,extra={})=>saveSession(state,{date,together:true,groups,...extra},today);
const catalog=exerciseOptions();
const search=(text,part)=>searchExercises(catalog,text,part).map(x=>x.id);

test('all active exercises are findable by name and body part, including machine variants',()=>{
  assert.equal(catalog.length,137);
  assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);
  for(const item of catalog){
    assert.ok(parts.includes(item.part),item.name);
    assert.equal(search(item.name,item.part)[0],item.id);
    assert.equal(lookupExercise(item.name)?.id,item.id);
  }
  assert.equal(search('leg press jednou nohou','Nohy')[0],'single-leg-press');
  assert.equal(search('RDL')[0],'romanian-deadlift');
  assert.equal(search('benč')[0],'bench-press');
  assert.equal(search('shyby podhmatem')[0],'chin-up');
  assert.deepEqual(search('DB row','Hrudník'),[]);
});

test('Czech one-arm row synonyms share an identity. Free word order and partial matches only suggest',()=>{
  for(const text of ['Přítahy v předklonu s jednoručkou','pritahy v predklonu jednoruc','PŘÍTAHY JEDNORUČ','DB row','Přítah jednoručky']){
    assert.equal(search(text)[0],'dumbbell-row');
    assert.equal(exerciseKey(text),exerciseKey('Přítah jednoručky'));
    assert.equal(splitKind(text),'arm');
  }
  for(const text of ['jednorucka predklon','pritahy jednor','predklonu pritahy s jednoruckou']){
    assert.equal(search(text)[0],'dumbbell-row');
    assert.equal(lookupExercise(text),null);
  }
  assert.equal(search('pritahy s velkou cinkou')[0],'barbell-row');
  assert.equal(search('pritahy jednou rukou na kladce')[0],'one-cable-row');
  assert.equal(search('veslovani spodni kladka')[0],'cable-row');
  assert.equal(splitKind('Přítahy v předklonu'),null);
  assert.notEqual(exerciseKey('Přítahy v předklonu'),exerciseKey('DB row'));
  assert.notEqual(exerciseKey('DB row s pauzou'),exerciseKey('DB row'));
});

test('a solo session reuses joint exercise history across old aliases without duplicating performances',()=>{
  const past=write(diary(),'2026-03-10',[group('Přítahy v předklonu jednoruč')]);
  const legacy=past.entry.workout.exercises[0];
  delete legacy.exerciseId;
  legacy.pattern='other';
  const recent=exerciseTimeline(past.state.entries,{today});
  const options=exerciseOptions({},recent);
  assert.equal(searchExercises(options,'pritahy')[0].id,'dumbbell-row');
  assert.equal(searchExercises(options,'','Moje').length,1);
  assert.equal(searchExercises(options,'DB row')[0].history.last.top.weight,14);
  const next=write(past.state,today,[group('Přítah jednoručky',16,{repsPerSide:6}),group('Přítahy v předklonu',32)],{together:false});
  assert.equal(next.entry.workout.exercises[0].exerciseId,'dumbbell-row');
  assert.equal(next.entry.workout.exercises[0].pattern,'horizontal_pull');
  const progress=sessionProgress(next.state.entries,today);
  assert.equal(progress.rows.length,2);
  const [single,both]=progress.rows;
  assert.equal(both.previous,null);
  assert.equal(single.previous.top.weight,14);
  assert.equal(single.now.record,'weight');
  assert.equal(single.now.sets,2);
  assert.deepEqual(single.now.top,{sets:2,weight:16,reps:12,repsPerSide:6});
  assert.equal(sideText(single.now.top.repsPerSide),'6 levou + 6 pravou');
  assert.equal(lastTemplate(next.state.entries,{together:false,before:today}).groups[0].rows[0].repsPerSide,6);
  assert.equal(recordFor(recent[0],[{sets:2,reps:12,repsPerSide:6,weight:14}]),'same');
});

test('adding a split keeps the same entry, other movements, note, checks and total',()=>{
  const initial=write(diary(),today,[group('Swing'),group('Přítah jednoručky')],{didMobility:true,didYtwl:true,note:'Test'});
  const untouched=initial.entry.workout.exercises[0];
  delete untouched.exerciseId;
  untouched.pattern='other';
  const groups=sessionGroups(initial.entry);
  groups[1].rows[0].repsPerSide=6;
  const {state,entry}=write(initial.state,today,groups,{id:initial.entry.id});
  assert.equal(state.entries.length,1);
  assert.equal(entry.id,initial.entry.id);
  assert.equal(entry.note,'Test');
  assert.ok(entry.didMobility&&entry.didYtwl);
  assert.deepEqual(entry.workout.exercises[0],untouched);
  assert.equal(entry.workout.exercises[1].reps,12);
  assert.equal(entry.workout.exercises[1].repsPerSide,6);
  assert.equal(sessionGroups(entry)[1].rows[0].repsPerSide,6);
  assert.equal(validateEntry(entry,today).valid,true);
});

test('a per-side value is optional and must be an equal split of the total',()=>{
  for(const repsPerSide of [0,5,6.5,12,'6']){
    assert.throws(()=>write(diary(),today,[group('DB row',10,{repsPerSide})]),/levou a pravou/);
  }
  const {entry}=write(diary(),today,[group('DB row')]);
  assert.equal(entry.workout.exercises[0].repsPerSide,undefined);
  entry.workout.exercises[0].exerciseId='unknown-row';
  assert.equal(validateEntry(entry,today).valid,false);
});

test('alternating two movements preserves order but counts each once per workout',()=>{
  const {entry}=write(diary(),today,[group('DB row',10),group('Bench'),group('Přítahy jednoruč',18)]);
  assert.equal(sessionGroups(entry).length,3);
  const progress=sessionProgress([entry],today);
  assert.equal(progress.rows.length,2);
  const [row]=progress.rows;
  assert.equal(row.previous,null);
  assert.equal(row.now.record,'first');
  assert.equal(row.now.top.weight,18);
  assert.equal(row.now.sets,4);
});

test('Moje includes historical free text, custom exercises and favorites without leaking to another diary',()=>{
  const custom={id:'custom-1',name:'Moje výdrž na míči',pattern:'core'};
  const settings={customExercises:[custom],favoriteExercises:['wall-sit']};
  const {state}=write(diary(),today,[group('Zdvih s ručníkem')]);
  const options=exerciseOptions(settings,exerciseTimeline(state.entries,{today}));
  assert.equal(searchExercises(options,'','Moje').length,3);
  assert.equal(searchExercises(options,'zdvih rucnik','Moje')[0].history.last.top.reps,12);
  assert.equal(patternFor(custom.name,[],settings),'core');
  assert.equal(write({...diary(),settings},today,[group(custom.name)]).entry.workout.exercises[0].exerciseId,custom.id);
  assert.deepEqual(search('','Moje'),[]);
});
