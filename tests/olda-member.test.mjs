import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS} from '../domain.mjs';
import {personalSettings} from '../personal.mjs';
import {addCollabNote,removeCollabNote,addQuest,digitalWork} from '../collab.mjs';
import {mergeDiaries} from '../sync-rules.mjs';
import {attendanceDays,answerAttendance,editableSolo,memberHome} from '../clients/olda/src/member.mjs';
import {meeting,ping} from '../week-log.mjs';

const today='2026-12-16',mon='2026-12-14';
const fixture=()=>({version:1,onboardingComplete:true,entries:[],settings:{...DEFAULT_SETTINGS,trainingRoutine:[
  {id:'routine-mon',weekday:0,label:'Legend Gym',together:false,since:'2026-01-01'},
  {id:'routine-wed',weekday:2,label:'Spolu',together:true,since:'2026-01-01'}
]}});
test('Member checks in on solo days only, and can correct a tap without touching detailed records',()=>{
  const base=fixture();
  assert.equal(attendanceDays(base,today).some(d=>d.date===today),false);
  for(const date of [today,'2026-12-09','2026-12-17'])assert.throws(()=>answerAttendance(base,date,'yes',today));
  const no=answerAttendance(base,mon,'no',today);
  assert.equal(no.entries.length,0);
  assert.equal(attendanceDays(no,today).find(d=>d.date===mon).status,'missed');
  const reset=answerAttendance(no,mon,'reset',today);
  const yes=answerAttendance(reset,mon,'yes',today);
  assert.equal(yes.entries.length,1);
  assert.equal(yes.entries[0].title,'Legend Gym');
  assert.ok(editableSolo(yes.entries[0]));
  assert.equal(answerAttendance(yes,mon,'undo',today).entries.length,0);
  for(const answer of ['yes','no','reset'])assert.throws(()=>answerAttendance(yes,mon,answer,today));
  yes.entries[0].note='Podrobnosti';
  assert.throws(()=>answerAttendance(yes,mon,'undo',today));
  const coach=ping(base,{kind:'training',date:mon,by:'coach'},today).state;
  assert.ok(!editableSolo(coach.entries[0]));
  assert.throws(()=>answerAttendance(coach,mon,'undo',today));
  const joint=ping(base,{kind:'training',date:mon,by:'owner',together:true},today).state;
  assert.ok(!editableSolo(joint.entries[0]));
  assert.throws(()=>answerAttendance(joint,mon,'yes',today));
});
test('Digital space filters even pinned training tasks and keeps both writers on sync',()=>{
  let base=addQuest(fixture(),{title:'Sport',area:'trenink',agenda:true},today).state;
  base=addQuest(base,{title:'Web',area:'web',agenda:true},today).state;
  const a=addCollabNote(base,{text:'  Nový článek  ',area:'web'},'owner',today);
  const b=addCollabNote(base,{text:'Podklady'},'coach',today);
  const merged=mergeDiaries(base,a,b);
  const {open,pinned,notes}=digitalWork(merged,today);
  assert.deepEqual(open.map(q=>q.title),['Web']);
  assert.deepEqual(pinned.map(q=>q.title),['Web']);
  assert.deepEqual(Object.fromEntries(notes.map(n=>[n.author,n.text])),{olda:'Nový článek',michal:'Podklady'});
  const id=a.settings.collabNotes[0].id;
  assert.throws(()=>removeCollabNote(merged,id,'coach'));
  assert.equal(removeCollabNote(merged,id,'owner').settings.collabNotes.length,1);
  assert.deepEqual(personalSettings({}).collabNotes,[]);
  for(const text of ['  ','x'.repeat(1001)])assert.throws(()=>addCollabNote(base,{text},'owner',today));
  assert.throws(()=>addCollabNote(base,{area:'trenink',text:'Sport'},'owner',today));
  for(const note of [{area:'trenink'},{author:'other'},{at:1.9},{text:''}])assert.throws(()=>personalSettings({collabNotes:[{...notes[0],...note}]}));
  assert.throws(()=>personalSettings({collabNotes:[notes[0],notes[0]]}));
});
test('Member home shows the castle and real next milestones, without coach controls',()=>{
  const state=fixture();
  const ui={esc:String,stamp:String,word:(n,a,b,c)=>c,dayLabel:String,time:'8',salutation:'Oldo'};
  const page=memberHome(state,{...meeting(state,today),count:132},{total:1,target:3},{today,icon:()=>''},ui);
  for(const label of ['citadel','132','#140','#150','Byl jsem','Nebyl jsem','#together'])assert.ok(page.includes(label),label);
  assert.doesNotMatch(page,/olda-session|olda-quest-done|olda-mode|data-action="delete"/);
});
