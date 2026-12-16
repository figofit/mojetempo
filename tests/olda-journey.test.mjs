import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS,validateEntry} from '../domain.mjs';
import {meeting,jointHighlights,moveExercise,ping,saveSession,sessionGroups,sessionProgress,exerciseTimeline,recordFor,unping,plainSession} from '../week-log.mjs';
import {privateWelcome,journeyHero,milestoneCard,progressPanel,soloOptions,sessionChecks} from '../clients/olda/src/journey.mjs';
import {yearReview} from '../collab.mjs';
import {requestedTarget} from '../scripts/cloudflare_build.mjs';

const today='2026-03-18';
const row=(weight=12,reps=10,sets=3)=>({weight,reps,sets});
const ex=(name,rows=[row()])=>({name,rows});
const demo=(number=131)=>{
  const anchor={id:'anchor',type:'strength',date:'2026-02-04',duration:0,durationUnknown:true,together:true,
    title:'',note:'',createdAt:'2026-02-04T10:00:00Z'};
  return {version:1,onboardingComplete:true,entries:[anchor],settings:{...DEFAULT_SETTINGS,jointTrainingAnchor:{entryId:'anchor',number}}};
};

test('a joint return requires a real entry and only celebrates the last week',()=>{
  let state=demo();
  assert.equal(jointHighlights(state,today).returning,false);
  state=ping(state,{kind:'training',date:today,together:false,by:'owner'},today).state;
  assert.equal(meeting(state,today).count,131);
  const saved=saveSession(state,{date:today,together:true,groups:[]},today);
  const m=meeting(saved.state,today),h=jointHighlights(saved.state,today);
  assert.equal(h.gap,42);assert.equal(h.returning,true);assert.equal(m.count,132);
  const html=journeyHero(h,m,true);
  assert.match(html,/Návrat do říše/);assert.match(html,/42 dnech/);assert.match(html,/18 tréninků/);
  assert.equal(jointHighlights(saved.state,'2026-03-25').returning,false);
});

test('the 150th saved session has a permanent private chronicle with a picture and an escaped note',()=>{
  const state=demo(149);
  assert.equal(jointHighlights(state,today).milestone,null);
  const saved=saveSession(state,{date:today,together:true,groups:[ex('Tlak')],note:'Díky <svg>!',photoId:'test-picture'},today);
  const h=jointHighlights(saved.state,today);
  assert.equal(h.celebrate,true);
  assert.match(journeyHero(h,meeting(saved.state,today),true),/Div světa stojí/);
  const old=jointHighlights(saved.state,'2026-05-01');
  assert.equal(old.celebrate,false);assert.equal(old.milestone.id,saved.entry.id);
  const html=milestoneCard(old.milestone,saved.state,{canWrite:false});
  assert.match(html,/data-photo="test-picture"/);assert.match(html,/Díky &lt;svg&gt;!/);
  assert.doesNotMatch(html,/data-action="olda-session"/);
});

test('reordering moves all the sets and preserves independent checkmarks, even on edits',()=>{
  const groups=[ex('Dřep'),ex('Tlak',[row(25),row(30,8,2)]),ex('Tah')];
  const moved=moveExercise(groups,1,0);
  assert.equal(moveExercise(groups,0,-1),groups);
  assert.equal(moveExercise(groups,1,3),groups);
  assert.equal(groups[0].name,'Dřep');
  assert.deepEqual(moveExercise(moved,0,1),groups);
  const saved=saveSession(demo(),{date:today,together:true,groups:moved,didMobility:true,didYtwl:true},today);
  const parsed=validateEntry(JSON.parse(JSON.stringify(saved.entry)),today);
  assert.equal(parsed.valid,true);assert.deepEqual(sessionGroups(parsed.entry).map(g=>g.name),['Tlak','Dřep','Tah']);
  assert.deepEqual(sessionGroups(parsed.entry)[0].rows,moved[0].rows);
  assert.equal(parsed.entry.didYtwl,true);assert.equal(parsed.entry.didMobility,true);
  assert.match(sessionChecks(parsed.entry),/Mobilita.*YTWL/);
  const edit=saveSession(saved.state,{date:today,id:saved.entry.id,together:true,groups:moved,didMobility:false},today);
  assert.equal(edit.entry.didMobility,false);assert.equal(edit.entry.didYtwl,true);
  assert.equal(meeting(edit.state,today).count,132);
  assert.equal(validateEntry({...saved.entry,didYtwl:'true'},today).valid,false);
});

test('solo attendance is complete on its own and optional details never create a second training',()=>{
  const check=ping(demo(),{date:today,kind:'training',by:'owner',together:false,title:'Legend'},today);
  assert.equal(plainSession(check.entry),true);
  const groups=[ex('Dřep')];
  assert.match(soloOptions(check.entry,{groups,together:false}),/Zopakovat minulý trénink/);
  assert.match(soloOptions(check.entry,{groups,together:true}),/Převzít cviky ze společného/);
  assert.doesNotMatch(soloOptions(check.entry,null),/Zopakovat minulý trénink/);
  const saved=saveSession(check.state,{date:today,together:false,didMobility:true,groups:[]},today);
  assert.equal(saved.entry.id,check.entry.id);assert.equal(saved.entry.by,'owner');
  assert.equal(plainSession(saved.entry),false);
  assert.throws(()=>unping(saved.state,check.entry.id));
  const filled=saveSession(saved.state,{date:today,id:check.entry.id,together:false,groups:[ex('Tlak')]},today);
  assert.equal(filled.state.entries.length,2);
  assert.equal(meeting(filled.state,today).count,131);
  assert.equal(filled.entry.didMobility,true);
});

test('missing historical loads make no fake records, first measurement and subsequent gains are separate',()=>{
  const first=saveSession(demo(),{date:'2026-02-10',together:false,groups:[ex('Dřep',[row(0,0,0)])]},today);
  const unknown=exerciseTimeline(first.state.entries,{today})[0];
  assert.equal(unknown.best,null);assert.equal(unknown.last.top,null);
  assert.equal(recordFor(unknown,[row(15)]),'first');
  assert.equal(yearReview(first.state,2026,today).records,0);
  const second=saveSession(first.state,{date:'2026-03-04',together:true,groups:[ex('Dřep',[row(15)])]},today);
  const third=saveSession(second.state,{date:today,together:false,groups:[ex('Dřep',[row(15,12)])]},today);
  const progress=sessionProgress(third.state.entries,today);
  assert.equal(progress.rows[0].previous.top.weight,15);assert.equal(progress.rows[0].now.record,'reps');
  assert.match(progressPanel(progress,today),/\+2 opak/);
  assert.doesNotMatch(progressPanel(sessionProgress(first.state.entries,today),today),/0 ×|\?/);
  assert.equal(exerciseTimeline(third.state.entries,{today})[0].records,1);
});

test('guest view omits workout history and the deployment target is explicit',()=>{
  assert.doesNotMatch(privateWelcome({}),/\d+ kg|Spolu #|foto|Doplnit cviky/);
  assert.equal(requestedTarget(()=>({status:0,stdout:'olda\n'})),'olda');
  assert.throws(()=>requestedTarget(()=>({status:1})));
});
