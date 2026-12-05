import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS} from '../domain.mjs';
import {personalSettings} from '../personal.mjs';
import {mergeDiaries} from '../sync-rules.mjs';
import {addQuest,updateQuest,removeQuest,quickRequest,questLists,agenda,addLog,lastLogByArea,saveLink,setGreeting,greetingFor,reviewYear,reviewSeason,yearReview} from '../collab.mjs';

const routine=[{id:'routine-wed',weekday:2,label:'Spolu s Michalem',together:true,since:'2026-11-02'}];
const diary=(entries=[],settings={})=>({version:1,entries,settings:{...DEFAULT_SETTINGS,modules:[...DEFAULT_SETTINGS.modules],trainingRoutine:routine,...settings},onboardingComplete:true});
const strength=(id,date,together,exercises)=>({id,type:'strength',date,duration:0,durationUnknown:true,together,title:'',note:'',createdAt:date+'T12:00:00.000Z',...(exercises?{workout:{focus:'unspecified',splitName:'',exercises}}:{})});
const row=(name,sets,reps,weight)=>({pattern:'squat',name,sets,reps,weight});
const today='2026-12-05';

test('collaboration fields validate on both sides and merge item by item', () => {
  const settings=personalSettings({
    quests:[{id:'quest-a',title:' Dřep 25 kg ',owner:'spolu',area:'trenink',status:'done',agenda:true,createdAt:'2026-12-02',doneAt:'2026-12-05'}],
    workLog:[{id:'log-b',date:'2026-12-01',area:'web',text:'Aktualizace a záloha'}],
    collabLinks:[{id:'link-web',label:'Web ordinace',area:'web',url:'https://example.com/'}],
    greeting:{text:'Hezké svátky',from:'2026-12-15',until:'2027-01-06'},
  });
  assert.equal(settings.quests[0].title,'Dřep 25 kg');
  assert.equal(settings.quests[0].agenda,false,'a finished quest leaves the agenda');
  assert.equal(settings.collabLinks[0].url,'https://example.com/');
  for(const url of ['http://example.com/','javascript:alert(1)','https://a b.cz'])assert.throws(()=>personalSettings({collabLinks:[{id:'link-x',label:'X',area:'web',url}]}),/https/);
  assert.throws(()=>personalSettings({quests:[{id:'quest-a',title:'X',owner:'nikdo',createdAt:today}]}),/Quest/);
  assert.throws(()=>personalSettings({greeting:{text:'X',from:'2027-01-06',until:'2026-12-15'}}),/Přání/);
  // Two devices add different quests; both survive the merge.
  const base=diary(),a=addQuest(base,{title:'Fotky na web',owner:'olda',area:'web'},today).state,b=addLog(base,{date:today,area:'site',text:'Nový příspěvek'},today);
  const merged=mergeDiaries(base,a,b);
  assert.equal(merged.settings.quests.length,1);assert.equal(merged.settings.workLog.length,1);
});

test('quests move between open, done and the next meeting', () => {
  let {state,quest}=addQuest(diary(),{title:'Dřep 25 kg × 10',owner:'olda',area:'trenink'},today);
  assert.equal(quest.agenda,true);assert.match(quest.id,/^quest-2026-12-05-/);
  assert.throws(()=>addQuest(state,{title:'   '},today),/název/);
  state=updateQuest(state,quest.id,{status:'done'},'2026-12-09');
  let lists=questLists(state,'2026-12-09');
  assert.equal(lists.open.length,0);assert.equal(lists.done[0].doneAt,'2026-12-09');assert.equal(lists.done[0].agenda,false);assert.equal(lists.doneThisYear,1);
  state=updateQuest(state,quest.id,{status:'open'},'2026-12-09');
  assert.equal(questLists(state,'2026-12-09').open[0].doneAt,null);
  state=removeQuest(state,quest.id);
  assert.equal(state.settings.quests.length,0);
});

test('quick requests become Michal\'s quests with sensible titles and due dates', () => {
  const away=quickRequest(diary(),'away',{from:'2026-12-23',to:'2027-01-02',note:'zástup'},today).quest;
  assert.equal(away.title,'Dovolená 23. 12. – 2. 1.: web, Google a Firmy');
  assert.equal(away.owner,'michal');assert.equal(away.area,'google');assert.equal(away.due,'2026-12-23');assert.equal(away.note,'zástup');
  const idea=quickRequest(diary(),'idea',{text:'Proč chodit i v zimě ven'},today).quest;
  assert.equal(idea.title,'Příspěvek: Proč chodit i v zimě ven');assert.equal(idea.area,'site');
  const deck=quickRequest(diary(),'deck',{topic:'Pohyb po padesátce',due:'2027-01-20'},today).quest;
  assert.equal(deck.area,'prezentace');assert.equal(deck.due,'2027-01-20');
  assert.throws(()=>quickRequest(diary(),'away',{from:'2026-12-23',to:'2026-12-20'},today),/den/);
  assert.throws(()=>quickRequest(diary(),'idea',{text:''},today),/příspěvek/);
});

test('the agenda gathers marked quests, anything due by the meeting and the untold week', () => {
  let state=diary([strength('w1','2026-12-02',true)],{weekGoal:{since:'2026-11-23',target:3}});
  state=addQuest(state,{title:'Na středu',owner:'spolu'},today).state;
  state=addQuest(state,{title:'Až někdy',owner:'olda',agenda:false},today).state;
  state=addQuest(state,{title:'Termín do středy',owner:'michal',agenda:false,due:'2026-12-08'},today).state;
  state=addQuest(state,{title:'Termín později',owner:'michal',agenda:false,due:'2026-12-20'},today).state;
  const a=agenda(state,today);
  assert.equal(a.date,'2026-12-09');assert.equal(a.daysUntil,4);
  assert.deepEqual(a.quests.map(q=>q.title),['Na středu','Termín do středy']);
  assert.equal(a.week.start,'2026-11-23','the last finished week nobody answered');assert.equal(a.total,3);
});

test('the care log and links describe Olda\'s digital things', () => {
  let state=addLog(diary(),{date:'2026-11-20',area:'web',text:'Záloha'},today);
  state=addLog(state,{date:'2026-12-01',area:'web',text:'Aktualizace pluginů'},today);
  assert.throws(()=>addLog(state,{date:'2026-12-06',area:'web',text:'Budoucí'},today),/nejpozději dnes/);
  assert.equal(lastLogByArea(state).get('web').text,'Aktualizace pluginů');
  state=saveLink(state,{label:'Web ordinace',area:'web',url:'https://example.com/'});
  state=saveLink(state,{label:'Google profil a Firmy',area:'google'});
  assert.equal(state.settings.collabLinks.length,2);assert.equal(state.settings.collabLinks[1].url,'');
  assert.throws(()=>saveLink(state,{label:'Bez https',area:'web',url:'http://example.com'}),/https/);
  personalSettings(state.settings);
});

test('the wish shows only in its window and an empty text removes it', () => {
  let state=setGreeting(diary(),{text:'  Veselé Vánoce, Oldo  ',from:'2026-12-15'},today);
  assert.deepEqual(state.settings.greeting,{text:'Veselé Vánoce, Oldo',from:'2026-12-15',until:'2027-01-06'});
  assert.equal(greetingFor(state,'2026-12-14'),null);assert.ok(greetingFor(state,'2026-12-24'));assert.equal(greetingFor(state,'2027-01-07'),null);
  assert.equal(setGreeting(state,{text:' '},today).settings.greeting,null);
  assert.equal(reviewYear('2027-01-03'),2026);assert.equal(reviewYear('2026-12-05'),2026);
  assert.ok(reviewSeason('2026-12-05'));assert.ok(!reviewSeason('2026-11-30'));
});

test('the year in review counts the year\'s joint sessions, records, quests and care', () => {
  let state=diary([
    strength('a','2026-11-04',true,[row('Goblet dřep',3,10,16)]),
    strength('b','2026-11-11',true,[row('Goblet dřep',3,10,20)]),
    strength('c','2026-12-02',true,[row('Goblet dřep',3,10,22.5)]),
    strength('old','2025-12-03',true,[row('Goblet dřep',3,10,12)]),
  ],{jointTrainingAnchor:{entryId:'a',number:131},weekGoal:{since:'2026-11-02',target:3}});
  const added=addQuest(state,{title:'Šablona prezentace',owner:'michal',area:'prezentace'},today);
  state=updateQuest(added.state,added.quest.id,{status:'done'},today);
  state=addLog(state,{date:'2026-12-01',area:'web',text:'Aktualizace'},today);
  const r=yearReview(state,2026,today);
  assert.equal(r.joint,3);assert.equal(r.total,133);assert.equal(r.datedJoint,3);
  assert.equal(r.records,3,'the 2025 first session is not a 2026 record');
  assert.deepEqual(r.lifts.map(l=>[l.name,l.from.weight,l.best.weight]),[['Goblet dřep',16,22.5]]);
  assert.equal(r.quests.count,1);assert.deepEqual(r.quests.latest,['Šablona prezentace']);
  assert.deepEqual(r.care,{count:1,areas:[{area:'web',count:1}]});
  assert.equal(r.weeks.since,'2026-11-02');
  // With the reconstructed history, the year count is the checkpoint plus new dated sessions.
  const history={startDate:'2022-11-09',startCertainty:'probable',through:'2026-11-04',total:131,coach:'Michal',client:'Olda',source:'Test.',years:[{year:2022,count:5},{year:2023,count:30},{year:2024,count:40},{year:2025,count:34},{year:2026,count:22}],cooperation:null,highlights:[]};
  assert.equal(yearReview({...state,settings:{...state.settings,trainingHistory:history}},2026,today).joint,24);
});
