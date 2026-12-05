import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS} from '../domain.mjs';
import {personalSettings} from '../personal.mjs';
import {mergeDiaries} from '../sync-rules.mjs';
import {weekGoal,weekSummary,seasonWeeks,seasonTotals,pendingWeeks,answerWeek,setCoachNote,setWeekGoal,meeting,exerciseTimeline,recordFor,lastTemplate,saveSession,mondayOf,ping,unping,dayRecord,isPing,setMeetingTime,meetingCalendar,recordsBy} from '../week-log.mjs';
import {answerTraining,trainingRoutineWeek} from '../training-routine.mjs';

const routine=[{id:'routine-mon',weekday:0,label:'Legend Gym',together:false,since:'2026-11-02'},{id:'routine-wed',weekday:2,label:'Spolu s Michalem',together:true,since:'2026-11-02'}];
const diary=(entries=[],settings={})=>({version:1,entries,settings:{...DEFAULT_SETTINGS,modules:[...DEFAULT_SETTINGS.modules],trainingRoutine:routine,...settings},onboardingComplete:true});
const strength=(id,date,together,exercises)=>({id,type:'strength',date,duration:0,durationUnknown:true,together,title:'',note:'',createdAt:date+'T12:00:00.000Z',...(exercises?{workout:{focus:'unspecified',splitName:'',exercises}}:{})});
const row=(name,sets,reps,weight,pattern='squat')=>({pattern,name,sets,reps,weight});

test('week reports validate as optional shared settings and merge by week', () => {
  const settings=personalSettings({weekReports:[{id:'week-2026-11-23',week:'2026-11-23',solo:2,cardio:null,approx:true,status:'',said:'Legend 2×'}],weekGoal:{since:'2026-10-12',target:3},coachNote:{text:' 2× sám ',date:'2026-12-02'}});
  assert.equal(settings.weekReports[0].solo,2);assert.equal(settings.coachNote.text,'2× sám');assert.equal(settings.weekGoal.since,'2026-10-12');
  assert.throws(()=>personalSettings({weekReports:[{id:'week-2026-11-24',week:'2026-11-24',solo:1}]}),/pondělí/);
  assert.throws(()=>personalSettings({weekGoal:{since:'2026-10-14',target:3}}),/pondělí/);
  const base=diary(),a=answerWeek(base,'2026-11-23',{solo:1},'2026-12-05'),b=answerWeek(base,'2026-11-30',{status:'sick'},'2026-12-05');
  const merged=mergeDiaries(base,a,b);
  assert.deepEqual(merged.settings.weekReports.map(r=>r.week),['2026-11-23','2026-11-30']);
});

test('a week counts joint sessions exactly and solo as the higher of dated and reported', () => {
  let state=diary([strength('w1','2026-11-25',true),strength('m1','2026-11-23',false)]);
  state=answerWeek(state,'2026-11-23',{solo:2,approx:true},'2026-12-05');
  const week=weekSummary(state,'2026-11-23','2026-12-05');
  assert.equal(week.joint,1);assert.equal(week.soloDated,1);assert.equal(week.solo,2);assert.equal(week.total,3);assert.ok(week.met);assert.ok(week.approx);
  // Reporting fewer than the dated sessions never hides a real record.
  state=answerWeek(state,'2026-11-23',{solo:0},'2026-12-05');
  assert.equal(weekSummary(state,'2026-11-23','2026-12-05').solo,1);
  assert.throws(()=>answerWeek(state,'2026-12-07',{solo:1},'2026-12-05'),/proběhlé/);
  // Clearing every answer removes the report instead of storing an empty one.
  state=answerWeek(answerWeek(state,'2026-11-23',{solo:null,approx:false},'2026-12-05'),'2026-11-23',{},'2026-12-05');
  assert.equal(state.settings.weekReports.length,0);
});

test('season totals excuse illness and leave unanswered weeks out of the 3× ratio', () => {
  let state=diary([strength('w1','2026-11-04',true),strength('m1','2026-11-02',false),strength('f1','2026-11-06',false)],{weekGoal:{since:'2026-10-12',target:3}});
  state=answerWeek(state,'2026-10-19',{status:'sick'},'2026-12-05');
  state=answerWeek(state,'2026-11-23',{solo:1,approx:true},'2026-12-05');
  const weeks=seasonWeeks(state,'2026-12-05'),totals=seasonTotals(weeks);
  assert.equal(weeks[0].start,'2026-10-12');assert.equal(weeks.at(-1).start,'2026-11-30');
  assert.equal(totals.joint,1);assert.equal(totals.solo,3);assert.equal(totals.sick,1);
  assert.equal(totals.weeksMet,1);assert.equal(totals.weeksJudged,2);assert.ok(totals.approx);
  assert.deepEqual(pendingWeeks(state,'2026-12-05').map(w=>w.start),['2026-10-12','2026-10-26','2026-11-09','2026-11-16']);
});

test('the map starts at the routine by default, or at a chosen Monday', () => {
  assert.equal(weekGoal(diary().settings,'2026-12-05').since,'2026-11-02');
  assert.equal(setWeekGoal(diary(),{since:'2026-10-17',target:3},'2026-12-05').settings.weekGoal.since,'2026-10-12');
  assert.throws(()=>setWeekGoal(diary(),{since:'2026-10-17',target:0},'2026-12-05'),/cíl/);
  assert.equal(mondayOf('2026-12-06'),'2026-11-30');
});

test('the joint counter continues the confirmed history', () => {
  const state=diary([strength('anchor','2026-11-04',true),strength('w2','2026-11-11',true)],{jointTrainingAnchor:{entryId:'anchor',number:131}});
  const m=meeting(state,'2026-12-05');
  assert.equal(m.weekday,2);assert.equal(m.date,'2026-12-09');assert.equal(m.daysUntil,4);
  assert.equal(m.count,132);assert.equal(m.next,133);assert.equal(m.ordinals.get('w2'),132);
  assert.equal(meeting(state,'2026-12-09').daysUntil,0);
});

test('exercise history finds the heaviest set and honest records', () => {
  const state=diary([
    strength('a','2026-11-04',true,[row('Goblet dřep',3,10,16),row('Bench press',3,8,40,'horizontal_push')]),
    strength('b','2026-11-11',true,[row('Goblet dřep',3,10,16),row('goblet  DŘEP',1,8,20)]),
    strength('c','2026-11-18',true,[row('Goblet dřep',3,12,20)]),
  ]);
  const items=exerciseTimeline(state.entries,{today:'2026-12-05'}),goblet=items.find(i=>i.key==='goblet drep');
  assert.deepEqual(goblet.sessions.map(s=>s.record),['first','weight','reps']);
  assert.equal(goblet.records,2);assert.deepEqual(goblet.best,{weight:20,reps:12,sets:3});
  const before=exerciseTimeline(state.entries,{today:'2026-12-05',before:'2026-11-18'}).find(i=>i.key==='goblet drep');
  assert.equal(recordFor(before,[{sets:3,reps:8,weight:22.5}]),'weight');
  assert.equal(recordFor(before,[{sets:3,reps:8,weight:20}]),'same');
  assert.equal(recordFor(before,[{sets:3,reps:6,weight:18}]),'');
  assert.equal(recordFor(null,[{sets:3,reps:8,weight:20}]),'first');
  const template=lastTemplate(state.entries,{together:true,before:'2026-12-05'});
  assert.equal(template.date,'2026-11-18');assert.equal(template.groups[0].rows[0].weight,20);
});

test('saving a session fills a plain confirmed session instead of doubling it', () => {
  const state=diary([strength('routine-wed-2026-12-02','2026-12-02',true)],{jointTrainingAnchor:{entryId:'routine-wed-2026-12-02',number:131}});
  const draft={id:null,date:'2026-12-02',together:true,energy:4,note:'Dobrá forma',groups:[{name:'Goblet dřep',rows:[{sets:3,reps:10,weight:20},{sets:1,reps:8,weight:22.5}]},{name:'',rows:[{sets:3,reps:10,weight:0}]}]};
  const {state:next,entry}=saveSession(state,draft,'2026-12-05');
  assert.equal(next.entries.length,1);assert.equal(entry.id,'routine-wed-2026-12-02');
  assert.equal(entry.workout.exercises.length,2);assert.equal(entry.workout.exercises[0].pattern,'squat');assert.equal(entry.energy,4);
  assert.equal(meeting(next,'2026-12-05').ordinals.get(entry.id),131);
  assert.throws(()=>saveSession(next,{...draft,id:entry.id,date:'2026-12-03'},'2026-12-05'),/společné pořadí/);
  assert.throws(()=>saveSession(next,{...draft,date:'2026-12-06'},'2026-12-05'),/nejpozději dnes/);
  const solo=saveSession(next,{id:null,date:'2026-12-04',together:false,groups:[{name:'Můj vlastní cvik',rows:[{sets:2,reps:15,weight:0}]}]},'2026-12-05');
  assert.equal(solo.state.entries.length,2);assert.equal(solo.entry.workout.exercises[0].pattern,'other');assert.equal(solo.entry.together,false);
});

test('a coach note is trimmed and an empty one is removed', () => {
  const state=setCoachNote(diary(),'  Do středy 2× sám ','2026-12-05');
  assert.deepEqual(state.settings.coachNote,{text:'Do středy 2× sám',date:'2026-12-05'});
  assert.equal(setCoachNote(state,'   ','2026-12-05').settings.coachNote,null);
});

test('Olda pings a session himself: dated, counted in the week, never doubled', () => {
  let state=diary([],{jointTrainingAnchor:null});
  let r=ping(state,{kind:'training',date:'2026-12-04'},'2026-12-05');
  assert.ok(isPing(r.entry));assert.equal(r.entry.together,false);assert.equal(r.entry.durationUnknown,true);
  assert.equal(weekSummary(r.state,'2026-11-30','2026-12-05').soloDated,1);
  const again=ping(r.state,{kind:'training',date:'2026-12-04'},'2026-12-05');
  assert.ok(again.existing);assert.equal(again.state.entries.length,1);
  // On the meeting day the tap records the joint session, which Michal later fills with exercises.
  const joint=ping(r.state,{kind:'training',date:'2026-12-02',together:true},'2026-12-05');
  assert.equal(joint.entry.together,true);
  const filled=saveSession(joint.state,{id:null,date:'2026-12-02',together:true,groups:[{name:'Goblet dřep',rows:[{sets:3,reps:10,weight:20}]}]},'2026-12-05');
  assert.equal(filled.entry.id,joint.entry.id,'the composer fills the pinged joint session');
  const box=ping(r.state,{kind:'cardio',type:'boxing',date:'2026-12-05'},'2026-12-05');
  assert.equal(box.entry.type,'boxing');assert.equal(dayRecord(box.state,'2026-12-05').cardio.length,1);
  assert.equal(weekSummary(box.state,'2026-11-30','2026-12-05').cardioDated,1);
  assert.throws(()=>ping(state,{kind:'training',date:'2026-11-28'},'2026-12-05'),/sedm/);
  assert.throws(()=>ping(state,{kind:'training',date:'2026-12-06'},'2026-12-05'),/sedm/);
  assert.throws(()=>ping(state,{kind:'cardio',type:'walking',date:'2026-12-05'},'2026-12-05'),/kardia/);
});

test('only a plain ping can be taken back from the ping card', () => {
  const {state,entry}=ping(diary(),{kind:'training',date:'2026-12-05'},'2026-12-05');
  assert.equal(unping(state,entry.id).entries.length,0);
  const detailed={...state,entries:state.entries.map(item=>({...item,note:'Dřep a přítahy'}))};
  assert.throws(()=>unping(detailed,entry.id),/Zápisech/);
  const own=diary([strength('olda-1','2026-12-05',false)]);
  assert.throws(()=>unping(own,'olda-1'),/Zápisech/);
});

test('a tick remembers who made it, and a routine day ticked by Olda fills that slot', () => {
  const today='2026-12-05';
  const own=ping(diary(),{kind:'training',date:'2026-11-30',title:'Legend Gym',by:'owner'},today);
  assert.equal(own.entry.by,'owner');assert.equal(own.entry.title,'Legend Gym');
  assert.equal(personalSettings({}).trainingRoutine.length,0);
  const week=trainingRoutineWeek(own.state,new Date('2026-11-30T12:00:00'),today);
  assert.equal(week.slots.find(slot=>slot.id==='routine-mon').status,'done');
  const coach=ping(own.state,{kind:'cardio',type:'boxing',date:'2026-12-03',by:'coach'},today).state;
  assert.deepEqual(recordsBy(coach,'owner',{today}).map(entry=>entry.id),[own.entry.id]);
  assert.equal(recordsBy(coach,'coach',{today}).length,1);
  assert.throws(()=>ping(diary(),{kind:'training',date:today,by:'someone'},today),/autor/);
});

test('"not this time" on a routine day answers the week without counting a training', () => {
  const today='2026-12-05',state=answerTraining(diary(),'routine-mon','2026-11-23','no',today);
  const week=weekSummary(state,'2026-11-23',today);
  assert.equal(week.skipped,1);assert.ok(week.known);assert.equal(week.total,0);
  assert.equal(weekSummary(answerTraining(state,'routine-mon','2026-11-23','reset',today),'2026-11-23',today).known,false);
});

test('the joint session keeps its clock time and exports as a weekly calendar event', () => {
  const state=setMeetingTime(diary(),'08:00');
  assert.equal(state.settings.trainingRoutine.find(slot=>slot.together).time,'08:00');
  assert.equal(state.settings.trainingRoutine.find(slot=>!slot.together).time,undefined);
  assert.equal(meeting(state,'2026-12-05').time,'08:00');
  assert.equal(personalSettings(state.settings).trainingRoutine.find(slot=>slot.together).time,'08:00');
  assert.equal(meeting(setMeetingTime(state,''),'2026-12-05').time,'');
  assert.throws(()=>setMeetingTime(diary(),'8'),/HH:MM/);
  assert.throws(()=>personalSettings({trainingRoutine:[{...routine[1],time:'25:00'}]}),/HH:MM/);
  const ics=meetingCalendar({weekday:2,time:'08:00',title:'Trénink; spolu',from:'2026-12-05',stamp:new Date('2026-12-05T10:00:00Z')});
  assert.match(ics,/DTSTART;TZID=Europe\/Prague:20261209T080000\r\n/);
  assert.match(ics,/DTEND;TZID=Europe\/Prague:20261209T090000\r\n/);
  assert.match(ics,/RRULE:FREQ=WEEKLY;BYDAY=WE\r\n/);
  assert.match(ics,/SUMMARY:Trénink\\; spolu\r\n/);
  assert.match(ics,/DTSTAMP:20261205T100000Z/);
});
