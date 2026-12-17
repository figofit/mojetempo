import {siteAppearance,applyAppearance,renderOldaWelcome,renderOldaGift} from './appearance.mjs';
import { ACTIVITY_TYPES, MODULES, DEFAULT_SETTINGS, WORKOUT_FOCUSES, MOVEMENT_PATTERNS, strengthTargets, librarySettings, exerciseLibrary, filterExercises, lastExerciseUse, computeStrengthStats, computeExerciseFrequency, workoutLabel, localDate, entryDateRange, validateEntry, computeStats, computeTrainingStats, jointTrainingHistory, chronicleGroups, isTraining, generateInsights, exportCSV, exportICS, createDemoEntries } from './domain.mjs';
import { loadState, updateState, savePhoto, getPhoto, deletePhoto, initializeAccount, getAccount, onAccountChange, authenticate, logout, syncCloud, copyLocalToAccount, loadServerVersion, localRecoverySnapshots, loadAdminOverview, previewInvitation, acceptInvitation } from './storage.mjs';
import {MOBILITY_EXERCISES,mobilityExerciseNames} from './mobility-catalog.mjs';
import {scheduleSettings,activeRest,trainingAge,endRest} from './schedule-rules.mjs';
import { renderInvitation } from './invitation.mjs';
import { habitSettings, renderTodayHabits, renderHabitSettings, renderHabitJournal, toggleHabit } from './habits.mjs';
import { planningSettings, renderTodayPlan, renderWeeklyPlan, renderPlanEditor, handlePlanAction, handlePlanSubmit } from './planning.mjs';
import { initializePWA, requestInstall, acceptUpdate } from './pwa.mjs';
import { showMap, destroyMap, searchPlaces } from './places.mjs';
import { emptyDiary, same } from './sync-rules.mjs';
import {personalSettings,renderPersonalPlan,renderPersonalFields,personalPlanRow} from './personal.mjs';
import {EQUIPMENT,programById,programDays,chooseProgram,swapProgramExercise,renderProgramChooser,renderProgram,renderSwapPicker} from './program.mjs';
import {renderTrainingRoutine,answerTraining,trainingRoutineWeek,renderCardioRoutine,answerCardio,answerCardioSlot,advanceRoutineReference,cardioWeek} from './training-routine.mjs';
import {renderHistoryTeaser,renderHistoryDashboard,renderConsistencyDashboard,renderOverviewPulse} from './history-dashboard.mjs';
import {normalizeTrainingHistory} from './history-model.mjs';

const originalOlda=window.ITFIT_ORIGINAL||null;
// Coaching belongs to the tailored diary, never to the general personal journal.
const coachingEnabled=()=>!!originalOlda||getAccount().scope==='olda';
const appearance=originalOlda?{title:'Olda 4.0 · ITFIT',id:'original-olda'}:siteAppearance(location.href);
if(!originalOlda)applyAppearance(appearance,document);

const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20M6.5 3H20v19H6.5A2.5 2.5 0 014 19.5v-14A2.5 2.5 0 016.5 3z"/><path d="M8 7h8M8 11h6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  chart: '<path d="M4 3v17h17M8 15V9m5 6V5m5 10v-4"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8l10-5zm-10 9 10 5 10-5M2 17l10 5 10-5"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="3" fill="currentColor"/><circle cx="16" cy="17" r="3" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3z"/><path d="m8 12 3 3 5-6"/>',
  dumbbell: '<path d="m6 7 11 11M4 4l3 3M17 17l3 3M3 8l5-5m8 18 5-5M2 6l4-4m12 20 4-4M7 10l3-3m4 10 3-3"/>',
  bike: '<circle cx="5" cy="16" r="4"/><circle cx="19" cy="16" r="4"/><path d="m5 16 5-9 5 9H5m5-9h6l3 9M8 4h4m3 0h3v3"/>',
  mountain: '<path d="m2 20 7-14 4 7 3-5 6 12H2zM6 12l3 2 2-3"/>',
  footprints: '<ellipse cx="8" cy="8" rx="3" ry="5" transform="rotate(-20 8 8)"/><ellipse cx="16" cy="15" rx="3" ry="5" transform="rotate(20 16 15)"/><path d="m5 17 2 2m9-14 2-2"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 00-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 000-7.8z"/>',
  home: '<path d="m3 10 9-7 9 7v11H3V10zM9 21v-8h6v8"/>',
  flame: '<path d="M12 3s2 6-2 8c-2-3-4-3-4-3s-5 9 1 12c7 4 15-3 10-10 0 0-1 4-3 4 2-6-2-11-2-11z"/>',
  sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3zM21 3v4m-2-2h4"/>',
  moon: '<path d="M21 13a9 9 0 01-10-10 9 9 0 1010 10z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  upload: '<path d="M12 16V3m-4 4 4-4 4 4M4 16v5h16v-5"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.heart}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const $ = selector => document.querySelector(selector);
const number = n => Number(n || 0).toLocaleString('cs-CZ');
const dateText = (date, options = {}) => new Date(`${date}T12:00:00`).toLocaleDateString('cs-CZ', {day:'numeric',month:'long',...options});
const entryDateText=entry=>{const range=entryDateRange(entry);return range.weekly?`týden ${dateText(range.start,{month:'short'})} – ${dateText(range.end,{month:'short'})} · den doplníme`:dateText(entry.date,{month:'short'});};
const typeById = id => ACTIVITY_TYPES.find(type => type.id === id);
const moduleOn = id => state.settings.modules.includes(id);
const activityOn = type => moduleOn(type.category)||!!originalOlda&&type.id==='mobility';
const entries = () => demo ? demoEntries : state.entries;
const views = {overview:'Přehled',plan:'Můj plán',diary:'Deník aktivit',chronicle:'Moje kronika',stats:'Statistiky',modules:'Moje moduly',settings:'Cíle a nastavení',invite:'Pozvánka'};
const viewIcons = {overview:'grid',plan:'calendar',diary:'book',chronicle:'image',stats:'chart',modules:'layers'};
// Olda's client brings its own tabs; plan, modules and settings live under "Více".
if(originalOlda)Object.assign(views,originalOlda.views||{},{more:'Více'});
const oldaMember=()=>!!originalOlda&&getAccount().diary?.mode==='owner';
const viewLabel=view=>(oldaMember()&&({overview:'Přehled',stats:'Pokrok'})[view])||originalOlda?.labels?.[view]||views[view];
let oldaStatsTab='year';
let state = {version:1,entries:[],settings:{...DEFAULT_SETTINGS, modules:[...DEFAULT_SETTINGS.modules]},onboardingComplete:false};
let demo = false;
let demoEntries = [];
let currentView = 'overview';
let activityFilter = 'all';
let toastTimer;
let photoPreviewUrl;
let renderRevision = 0;
let photoUrls = [];
let storageReady = false;
let recoveryAvailable=false;
let editingEntryId=null,authMode='login',settingsDirty=false,placeResults=[],placeSearchRevision=0;
let strengthPeriod=originalOlda?'all':'week';
let exerciseFilter='all', exerciseQuery='', planDirty=false, exerciseEquipment='all';
let programChooserOpen=false,programSwap=null,programEquipment='all';
let renderedAccountRole,renderedDate;
let habitsOpen=false;
let habitJournalDate=localDate();
let planReference=new Date();
let routineReference=new Date(),routineSaving=false,cardioDate='';
let consistencyMonth=localDate().slice(0,7);
let invitationCode='',invitationData=null,invitationError='',invitationRevision=0;
const MAX_BACKUP_BYTES = 64 * 1024 * 1024;
const syncChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('moje-tempo-updates') : null;

function notify(message, error = false) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.setAttribute('role', error ? 'alert' : 'status');
  el.classList.remove('hidden');
  toastTimer = setTimeout(() => el.classList.add('hidden'), 5500);
}

// Olda's one-tap records (quick) need a signed-in account, not the shared-writing switch.
async function persist(update,{quick=false}={}) {
  if(originalOlda&&getAccount().readOnly)throw new Error('Pro zápis a úpravy se přihlas tlačítkem nahoře.');
  if(oldaMember()&&!quick)throw new Error('Společné zápisy upravuje Michal.');
  if(originalOlda&&!quick&&!document.body.classList.contains('olda-editing'))throw new Error('Zápis odemkneš tlačítkem „Jen čtení“ nahoře.');
  if (!storageReady) throw new Error('Úložiště není dostupné. Povol ukládání dat v prohlížeči a obnov stránku.');
  state = await updateState(current => update(current || {version:1,entries:[],settings:{...DEFAULT_SETTINGS,modules:[...DEFAULT_SETTINGS.modules]},onboardingComplete:false}));
  syncChannel?.postMessage('changed');
}

function heading(title, subtitle, actions = '') {
  return `<div class="page-heading"><div><p class="eyebrow">${esc(new Date().toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}</p><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions || `<button class="button primary" data-action="add">${icon('plus')}Zapsat aktivitu</button>`}</div></div>`;
}

function ring(progress, caption, large = false) {
  const safe = Math.min(100, Math.max(0, Number(progress) || 0));
  return `<div class="progress-ring ${large?'large':''}" style="--progress:${safe}%" role="img" aria-label="${esc(caption)}: ${Math.round(progress || 0)} procent"><div><strong>${Math.round(progress || 0)}<span>%</span></strong><small>${esc(caption)}</small></div></div>`;
}

function statCard(symbol, label, value, unit, meta, color = '#176b5b') {
  return `<article class="stat-card"><div class="stat-top"><span class="stat-icon" style="color:${color}">${icon(symbol)}</span><span class="stat-label">${label}</span></div><div class="stat-value">${value}<span>${unit}</span></div><div class="stat-meta">${meta}</div></article>`;
}

function weekChart(stats) {
  const recovery = moduleOn('recovery');
  const max = Math.max(60,...stats.weekDaily.map(day => day.minutes + (recovery ? day.recoveryMinutes : 0)));
  return `<div class="panel-header"><div><h2 class="panel-title">Pohyb v průběhu týdne</h2><p class="panel-subtitle">Prostor pro výkon i odpočinek.</p></div><span class="tag">Tento týden</span></div><div class="chart" role="img" aria-label="Denní minuty pohybu${recovery?' a regenerace':''}"><div class="chart-columns">${stats.weekDaily.map(day => `<div class="chart-column"><span class="chart-total">${day.minutes+(recovery?day.recoveryMinutes:0)||'–'}</span><div class="chart-bars">${recovery?`<div class="chart-bar recovery" style="--bar-height:${day.recoveryMinutes/max*100}%" title="Regenerace: ${day.recoveryMinutes} min"></div>`:''}<div class="chart-bar movement" style="--bar-height:${day.minutes/max*100}%" title="Pohyb: ${day.minutes} min"></div></div><span class="chart-label ${day.date===localDate()?'is-today':''}">${esc(day.label)}</span></div>`).join('')}</div></div><div class="chart-legend"><span><i class="legend-dot movement"></i>Pohyb</span>${recovery?'<span><i class="legend-dot recovery"></i>Regenerace</span>':''}<span class="chart-unit">minuty / den</span></div>`;
}

function monthCalendar(stats) {
  const firstDate = new Date(`${stats.monthDays[0].date}T12:00:00`);
  const offset = (firstDate.getDay()+6)%7;
  const totalDays = stats.monthDays.filter(day => day.minutes+(moduleOn('recovery')?day.recoveryMinutes:0)>0||(moduleOn('steps')&&day.steps>0)).length;
  return `<div class="panel-header"><div><h2 class="panel-title">Měsíc v pohybu</h2><p class="panel-subtitle">${esc(new Date().toLocaleDateString('cs-CZ',{month:'long',year:'numeric'}))}</p></div>${icon('calendar')}</div><div class="month-weekdays">${['Po','Út','St','Čt','Pá','So','Ne'].map(day=>`<span>${day}</span>`).join('')}</div><div class="month-grid">${'<span></span>'.repeat(offset)}${stats.monthDays.map((day,index)=>{const amount=day.minutes+(moduleOn('recovery')?day.recoveryMinutes:0);const steps=moduleOn('steps')?day.steps:0;const percent=Math.min(100,Math.max(amount/30*100,steps/state.settings.dailySteps*100));return `<div class="month-day ${amount||steps?'active':''} ${day.date===localDate()?'today':''}" style="--progress:${percent}%" title="${dateText(day.date)}: ${amount} minut${moduleOn('steps')?', '+number(steps)+' kroků':''}"><span class="month-ring"><span class="month-date">${index+1}</span></span></div>`;}).join('')}</div><div class="month-legend"><span><i class="legend-dot movement"></i>${moduleOn('steps')?'30 min nebo cíl kroků':'30 minut'} = kolečko</span><strong>${totalDays} aktivních dní</strong></div>`;
}

function activityRow(entry, removable = false) {
  const type = typeById(entry.type);
  if (!type) return '';
  const amount=entry.type==='steps'?`${number(entry.steps)}<small> kroků</small>`:['moment','day'].includes(entry.type)?(entry.type==='day'?'Den':'Moment'):entry.durationUnknown?'Bez času':`${number(entry.duration)}<small> min</small>`;
  const category={movement:'Pohyb',recovery:'Regenerace',steps:'Kroky',chronicle:'Kronika'}[type.category];
  return `<div class="activity-row"><span class="activity-icon" style="color:${type.color}">${icon(type.icon)}</span><div class="activity-main"><strong class="activity-title">${esc(entry.title || type.label)}</strong><span class="activity-subtitle">${esc(type.label)} <span aria-hidden="true">·</span> ${entryDateText(entry)}${entry.steps&&entry.type!=='steps'&&moduleOn('steps')?` · ${number(entry.steps)} kroků`:''}${entry.distance?` · ${number(entry.distance)} km`:''}${entry.elevation?` · ↑ ${number(entry.elevation)} m`:''}${entry.location?` · ${esc(entry.location.name)}`:''}</span>${entry.note?'<p class="activity-note">'+esc(entry.note)+'</p>':''}${entry.workout?renderWorkoutDetails(entry.workout):''}${renderMobilityDetails(entry)}${coachingEnabled()&&entry.together?'<small class="personal-detail">Spolu s Michalem</small>':''}${entry.energy!=null?'<small class="personal-detail">Energie '+entry.energy+' / 5</small>':''}${Object.entries(entry.values||{}).map(([key,value])=>{const field=state.settings.personalFields?.find(f=>f.id===key);return '<small class="personal-detail">'+esc(field?.name||key)+': '+esc(typeof value==='boolean'?(value?'Ano':'Ne'):value)+' '+esc(field?.unit||'')+'</small>';}).join('')}${entry.exerciseDetails?.length?'<details class="workout-details"><summary>Cviky</summary>'+entry.exerciseDetails.map(e=>'<p>'+esc(e.name)+' · '+e.sets+' × '+e.reps+' · '+e.weight+' kg</p>').join('')+'</details>':''}</div><div class="activity-right"><strong class="activity-duration">${amount}</strong><span class="tag">${category}</span></div>${removable?`<button class="icon-button" data-action="edit" data-id="${esc(entry.id)}" aria-label="Upravit aktivitu ${esc(entry.title || type.label)}">✎</button><button class="icon-button" data-action="delete" data-id="${esc(entry.id)}" aria-label="Smazat aktivitu ${esc(entry.title || type.label)}">${icon('trash')}</button>`:''}</div>`;
}

function renderMobilityDetails(entry) {
  const names=mobilityExerciseNames(entry.mobilityExercises||[]);
  if(originalOlda&&names.length)return `<div class="olda-chips olda-exercises">${names.map(name=>`<span class="olda-chip">${esc(name)}</span>`).join('')}</div>`;
  return names.length?`<details class="workout-details"><summary>Mobilita · ${names.length} cviků</summary><ul>${names.map(name=>`<li>${esc(name)}</li>`).join('')}</ul></details>`:'';
}

function renderWorkoutDetails(workout) {
  if(originalOlda)return workout.exercises.length?`<div class="olda-chips olda-exercises">${workout.exercises.map(exercise=>`<span class="olda-chip" title="${esc(MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern)?.short||'Ostatní')}">${esc(exercise.name||MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern)?.short||'Cvik')}</span>`).join('')}</div>`:'';
  const total=workout.exercises.reduce((sum,exercise)=>sum+exercise.sets,0);
  return `<details class="workout-details"><summary>${esc(workoutLabel(workout))} · ${total} pracovních sérií</summary><ul>${workout.exercises.map(exercise=>`<li><strong>${esc(exercise.name||MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern)?.short||'Cvik')}</strong> · ${exercise.setsUnknown?'—':exercise.sets} sérií${exercise.reps!=null?' × '+exercise.reps+' opak.':''}${exercise.weight!=null?' · '+exercise.weight+' kg':''}${exercise.name?' · '+esc(MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern)?.short||''):''}</li>`).join('')}</ul>${!total?'<small>Cviky zatím nejsou vyplněné.</small>':''}</details>`;
}

function visibleEntries() {
  return entries().filter(entry => {
    const type = typeById(entry.type);
    return type && activityOn(type);
  });
}

function empty(message = 'Tvůj příběh začíná prvním zápisem.', button = true) {
  return `<div class="empty-state">${icon('sparkles')}<h3>${message}</h3><p>Procházka, trénink nebo chvíle v sauně. Všechno má svoje místo.</p>${button?'<button class="button secondary" data-action="add">Zapsat první aktivitu</button>':''}</div>`;
}

function renderToday() {
  const today=localDate(), daily=visibleEntries().filter(entry=>entry.date===today&&entry.datePrecision!=='week');
  const minutes=daily.filter(entry=>typeById(entry.type).category==='movement').reduce((sum,entry)=>sum+entry.duration,0);
  const quick=[['strength','Fitko','dumbbell'],['cycling','Kolo','bike'],['walking','Procházka','footprints'],['hiking','Výšlap','mountain'],['mobility','Mobilita / protažení','sparkles'],['cardio','Bazén / kardio','heart']].filter(([type])=>activityOn(typeById(type)));
  return `<section class="panel today-panel"><div class="panel-header"><div><span class="eyebrow">MALÝ ZÁPIS, VELKÝ ROZDÍL</span><h2 class="panel-title">Dnes</h2><p class="panel-subtitle">${daily.length?`${daily.length} zápisů${moduleOn('movement')?` · ${minutes} minut pohybu`:''}`:'Jaký bude tvůj dnešní malý krok?'}</p></div><span class="tag">${dateText(today,{month:'short'})}</span></div><div class="today-actions">${quick.map(([type,label,symbol])=>`<button class="button secondary small" data-action="quick-entry" data-type="${type}" ${label==='Mobilita / protažení'?'data-title="Mobilita / protažení"':label==='Bazén / kardio'?'data-title="Bazén / kardio"':''}>${icon(symbol)}${label}</button>`).join('')}${moduleOn('steps')?`<button class="button ghost small" data-action="yesterday-steps">${icon('footprints')}Doplnit včerejší kroky</button>`:''}</div>${daily.length?`<div class="today-records">${daily.slice(0,4).map(entry=>`<button class="today-record" data-action="${demo?'quick-entry':'edit'}" data-type="${entry.type}" data-id="${esc(entry.id)}">${icon('check')}<span>${esc(entry.title||typeById(entry.type).label)}</span><small>${entry.type==='steps'?`${number(entry.steps)} kroků`:entry.duration?`${entry.duration} min`:entry.durationUnknown&&!['moment','day'].includes(entry.type)?'bez měření času':entry.type==='day'?'denní zápis':'moment'}</small></button>`).join('')}</div>`:''}${renderTodayHabits(state.settings,localDate(),habitsOpen)}</section>${renderTodayPlan(state.settings)}`;
}

// The coached diary also includes the strength journal's equipment and grip variants.
const trainingLibrary=()=>originalOlda?.catalog?.(state.settings)??exerciseLibrary(state.settings).filter(exercise=>!exercise.strengthVariant);
const patternLabel=id=>MOVEMENT_PATTERNS.find(pattern=>pattern.id===id)?.short||id;
function renderProgramSection() {
  if(originalOlda)return '';
  const view=programDays(state.settings,trainingLibrary());
  return !view||programChooserOpen?renderProgramChooser(view?.program.id||null,{icon}):renderProgram(view,{patternLabel,icon});
}
function renderProgramNudge() {
  if(originalOlda)return '';
  const view=programDays(state.settings,trainingLibrary());
  if(!view)return `<section class="panel program-nudge"><div><p class="eyebrow">PO PRVNÍM MĚSÍCI</p><h2 class="panel-title">Jak chceš pokračovat?</h2><p class="panel-subtitle">A/B, vršek a spodek, nebo celé tělo jinak. Vybereš za minutu a zapisuješ sem.</p></div><a class="button primary" href="#plan">Vybrat pokračování ${icon('arrow')}</a></section>`;
  return `<section class="panel program-nudge"><div><p class="eyebrow">MŮJ PROGRAM</p><h2 class="panel-title">${esc(view.program.name)}</h2><p class="panel-subtitle">${esc(view.program.freq)}</p></div><div class="program-nudge-actions">${view.days.map(day=>`<button class="button secondary" type="button" data-action="program-log" data-day="${day.key}">${icon('plus')}${esc(day.name)}</button>`).join('')}<a class="button ghost small" href="#plan">Cviky v programu</a></div></section>`;
}
function renderProgramDialog() {
  let dialog=$('#program-dialog');
  if(!dialog){document.body.insertAdjacentHTML('beforeend','<dialog id="program-dialog" class="program-dialog"><div id="program-dialog-body"></div><button class="button secondary" type="button" data-action="program-close">Zavřít</button></dialog>');dialog=$('#program-dialog');}
  const view=programDays(state.settings,trainingLibrary());
  if(!view||!programSwap){if(dialog.open)dialog.close();return;}
  $('#program-dialog-body').innerHTML=renderSwapPicker(view,programSwap.day,programSwap.index,trainingLibrary(),programEquipment);
  if(!dialog.open)dialog.showModal();
}
async function logProgramDay(dayKey) {
  const view=programDays(state.settings,trainingLibrary()),day=view?.days.find(day=>day.key===dayKey);
  if(!day)throw new Error('Nejdřív si vyber, jak chceš pokračovat.');
  await openEntry(null,{type:'strength',title:day.name});
  if(!$('#entry-dialog').open)return;
  $('#workout-focus').value=day.focus||view.program.focus;
  syncWorkoutFields();
  for(const slot of day.slots){if(!slot.exercise)continue;const recent=lastExerciseUse(state.entries,slot.exercise,{beforeDate:$('#entry-date').value});addExercise({...slot.exercise,sets:Math.min(50,recent?.sets||3)});}
}

function renderPlan() {
  return `${heading('Můj týden, moje tempo.', 'Kolo, fitko, bazén i vlastní priority. Sestav si rytmus, který ti sedí.','<span class="tag">Vlastní týdenní plán</span>')}${demo?'<p class="form-notice">Tady si nastavíš svůj vlastní plán. První úpravou začneš vlastní deník.</p>':''}${renderProgramSection()}${renderWeeklyPlan(state.settings,planReference)}${renderPlanEditor(state.settings)}${renderPersonalPlan(state.settings,{coached:coachingEnabled()})}`;
}

function renderTrainingAge() {
  const age=trainingAge(state.settings.trainingSince);
  return age?`<section class="panel journey-panel"><div class="panel-header"><div><h2 class="panel-title">Moje cesta</h2><p class="panel-subtitle">Kalendářní čas od ${dateText(state.settings.trainingSince,{year:'numeric'})}.</p></div><button class="button ghost small" data-view="settings">Upravit začátek</button></div><div class="journey-counts"><div><strong>${number(age.years)}</strong><span>celých let</span></div><div><strong>${number(age.totalMonths)}</strong><span>celých měsíců</span></div><div><strong>${number(age.totalDays)}</strong><span>dní od začátku</span></div></div></section>`:'';
}

function renderRestSettings() {
  const end=new Date();end.setDate(end.getDate()+13);
  return `<section class="panel rest-settings"><div class="panel-header"><div><h2 class="panel-title">Volnější režim</h2><p class="panel-subtitle">Pozastaví plnění plánu a cílů. Skutečné zápisy zůstanou ve statistikách.</p></div>${icon('moon')}</div><details><summary>Nastavit období klidu</summary><form id="rest-form"><div class="form-grid"><label class="form-field">Od<input name="start" type="date" value="${localDate()}" required /></label><label class="form-field">Do včetně<input name="end" type="date" value="${localDate(end)}" required /></label><label class="form-field full">Název<input name="label" maxlength="80" value="Volnější režim" required /></label></div><button class="button secondary" type="submit">Uložit volnější režim</button></form></details><div class="rest-list">${[...(state.settings.restPeriods||[])].sort((a,b)=>b.start.localeCompare(a.start)).slice(0,6).map(period=>`<div><span><strong>${esc(period.label)}</strong><small>${dateText(period.start,{month:'short'})} – ${dateText(period.end,{month:'short',year:'numeric'})}</small></span><button class="button ghost small" data-action="remove-rest" data-rest-id="${period.id}">Zrušit období</button></div>`).join('')}</div></section>`;
}

function goalCardContent(goal) {
  const rest=activeRest(state.settings);
  if(rest)return `<span class="eyebrow">VOLNĚJŠÍ REŽIM</span><h2>${esc(rest.label)}</h2><p>Plnění cílů má pauzu do ${dateText(rest.end,{month:'short'})}. Zápisy ve statistikách zůstávají.</p><button class="button ghost small" data-action="end-rest" data-rest-id="${rest.id}">Ukončit režim</button>`;
  if(goal)return `<span class="eyebrow">${goal.title}</span>${ring(goal.percent,'splněno',true)}<p><strong>${number(goal.value)}</strong> z ${number(goal.target)} ${goal.unit}</p><button class="button ghost small" data-view="settings">Upravit cíl ${icon('arrow')}</button>`;
  return `<span class="eyebrow">TVŮJ OSOBNÍ PROSTOR</span><h2>Moment po momentu.</h2><p>Kronika uchová, co si chceš zapamatovat.</p><button class="button ghost small" data-view="chronicle">Otevřít kroniku ${icon('arrow')}</button>`;
}

function renderOverview(stats) {
  const count=stats.weekSessions;
  const insights=generateInsights(visibleEntries(),state.settings);
  const recent=stats.recentEntries.slice(0,4);
  const goal=moduleOn('movement')?{title:'TÝDENNÍ CÍL POHYBU',percent:stats.weekGoalPercent,value:stats.weekMinutes,target:state.settings.weeklyMinutes,unit:'minut'}:moduleOn('recovery')?{title:'TÝDENNÍ CÍL REGENERACE',percent:stats.weekRecovery/state.settings.weeklyRecovery*100,value:stats.weekRecovery,target:state.settings.weeklyRecovery,unit:'aktivit'}:moduleOn('steps')?{title:'DNEŠNÍ CÍL KROKŮ',percent:stats.todaySteps/state.settings.dailySteps*100,value:stats.todaySteps,target:state.settings.dailySteps,unit:'kroků'}:null;
  return `${appearance.id==='olda'?renderOldaWelcome():heading('Každý pohyb se počítá.', 'Přehled tvého úsilí. Vlastním tempem, den za dnem.')}${renderToday()}${renderProgramNudge()}
    <div class="hero-grid"><section class="hero-card"><div class="hero-copy"><span class="hero-kicker">TVOJE CESTA, TVOJE PRAVIDLA</span><h2>Dobře se hýbat.<br>Dobře se cítit.</h2><p>Trénink, kolo i zasloužený odpočinek.<br>Malé momenty, které tvoří velký příběh.</p><button class="button hero-button" data-action="add">Přidat dnešní moment ${icon('arrow')}</button></div><div class="hero-visual" aria-hidden="true"><svg viewBox="0 0 260 230" fill="none"><circle cx="150" cy="108" r="92" stroke="#ffffff" stroke-opacity=".12"/><circle cx="150" cy="108" r="67" stroke="#ffffff" stroke-opacity=".12"/><path d="M32 180C55 100 96 193 119 110S173 153 209 52" stroke="#c5edb3" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="180" r="8" fill="#c5edb3"/><circle cx="119" cy="110" r="8" fill="#c5edb3"/><circle cx="209" cy="52" r="11" fill="#c5edb3"/><circle cx="209" cy="52" r="21" stroke="#c5edb3" stroke-opacity=".4"/><path d="m180 181 7 7 14-15" stroke="#c5edb3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="166" y="159" width="50" height="43" rx="14" stroke="#ffffff" stroke-opacity=".2"/></svg><span class="hero-badge">${icon('sparkles')} Malé kroky. Skutečný posun.</span></div></section>
    <section class="goal-card"><div>${goalCardContent(goal)}</div></section>${appearance.id==='olda'?renderOldaGift():''}</div>
    <div class="stat-grid">${moduleOn('movement')?statCard('clock','Minuty pohybu',number(stats.weekMinutes),'min',`Tento týden · cíl ${number(state.settings.weeklyMinutes)} min`)+statCard('dumbbell','Pohybové aktivity',number(count),'',`${stats.daysActive} aktivních dní · cíl ${state.settings.weeklySessions} aktivit`):''}${moduleOn('recovery')?statCard('moon','Regenerační aktivity',number(stats.weekRecovery),'×',`Tento týden · cíl ${state.settings.weeklyRecovery} aktivity`,'#ae835d'):''}${moduleOn('steps')?statCard('footprints','Dnešní kroky',number(stats.todaySteps),'',`Zapsané aktivity · cíl ${number(state.settings.dailySteps)}`,'#6388b6'):''}</div>
    <div class="dashboard-grid"><section class="panel">${weekChart(stats)}</section><section class="panel compact-calendar">${monthCalendar(stats)}</section></div>
    <div class="dashboard-grid"><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Poslední aktivity</h2><p class="panel-subtitle">Malé zápisy, které se neztratí.</p></div><button class="button ghost small" data-view="diary">Celý deník ${icon('arrow')}</button></div><div class="activity-list">${recent.length?recent.map(entry=>activityRow(entry)).join(''):empty()}</div></section><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Chvilka pro bilanci</h2><p class="panel-subtitle">Postřehy z tvých záznamů.</p></div>${icon('sparkles')}</div><div class="insights-list">${insights.slice(0,3).map((insight,index)=>`<article class="insight-card"><span class="insight-icon">${icon(['target','moon','heart'][index])}</span><p>${esc(insight)}</p></article>`).join('')}</div><small class="form-hint">Pravidla podle záznamů. Bez hodnocení zdraví nebo AI rozboru.</small></section></div>`;
}

function renderDiary(stats) {
  const filtered=stats.recentEntries.filter(entry=>activityFilter==='all'||entry.type===activityFilter);
  const available=ACTIVITY_TYPES.filter(type=>activityOn(type));
  return `${originalOlda?heading('Zápisy','Každý řádek je skutečný pohyb. Cviky vidíš rovnou.'):heading('Deník aktivit', 'Všechno, co děláš pro sebe, na jednom místě.')}<div class="filter-row"><button class="filter-chip ${activityFilter==='all'?'active':''}" data-filter="all">Všechny aktivity</button>${available.map(type=>`<button class="filter-chip ${activityFilter===type.id?'active':''}" data-filter="${type.id}">${icon(type.icon)}${esc(type.label)}</button>`).join('')}</div><section class="panel"><div class="panel-header"><h2 class="panel-title">${filtered.length} ${filtered.length===1?'záznam':'záznamů'}</h2><div class="activity-actions"><button class="button ghost small" data-action="csv">${icon('download')}CSV</button><button class="button ghost small" data-action="ics">${icon('calendar')}Do kalendáře</button></div></div><div class="activity-list">${filtered.length?filtered.map(entry=>activityRow(entry,true)).join(''):empty('Zatím tu není žádný zápis.')}</div></section>`;
}

function renderChronicle(stats,ctx) {
  if (!moduleOn('chronicle')) return `${heading('Moje kronika','Vzpomínky na tvoji cestu.','<button class="button secondary" data-view="modules">Zapnout modul</button>')}${empty('Kronika je právě vypnutá.',false)}`;
  // The personal album renders its own milestone cards. Keep each workout in the chronicle once.
  const album=originalOlda?.photoChronicle?.(state,ctx);
  const {featured,routine}=chronicleGroups(album?stats.recentEntries.filter(entry=>!album.ids.has(entry.id)):stats.recentEntries);
  return `${heading('Vzpomínky, ke kterým se chceš vracet.', 'Větší místo mají fotografie a speciální momenty. Běžné zápisy zůstávají v krátkém seznamu.','<button class="button primary" data-action="quick-entry" data-type="moment">'+icon('plus')+'Přidat speciální moment</button>')}${album?.html||''}<div class="timeline">${featured.map(entry=>{const type=typeById(entry.type);return `<article class="timeline-card"><div class="timeline-date">${entry.datePrecision==='week'?entryDateText(entry):dateText(entry.date,{year:'numeric'})}</div>${entry.photoId&&!demo?`<img class="timeline-photo" data-photo="${esc(entry.photoId)}" alt="Fotografie k aktivitě ${esc(entry.title||type.label)}" />`:demo?`<div class="photo-empty">${icon(type.icon)}<span>${esc(type.label)}</span><small>Ukázkový moment</small></div>`:''}<div class="timeline-body"><span class="tag">${esc(type.label)}${coachingEnabled()&&entry.together?' · Spolu s Michalem':''}</span><h2>${esc(entry.title||type.label)}</h2><p style="white-space:pre-wrap">${esc(entry.note)}</p>${renderMobilityDetails(entry)}${entry.mood?`<span class="form-hint">Pocit po aktivitě: ${['','Náročné','Slabší','Dobré','Skvělé','Výborné'][entry.mood]}</span>`:''}</div></article>`;}).join('')}</div>${!featured.length&&!album?'<section class="panel chronicle-empty"><h2 class="panel-title">Místo pro něco speciálního.</h2><p class="panel-subtitle">Fotografie, první úspěch nebo zážitek, který si chceš uchovat.</p></section>':''}${routine.length?`<details class="panel chronicle-routine"><summary>Běžné zápisy <span class="tag">${routine.length}</span></summary><div class="chronicle-rows">${routine.map(entry=>`<article class="chronicle-row"><time datetime="${esc(entry.date)}">${entryDateText(entry)}</time><div><strong>${esc(entry.title||typeById(entry.type).label)}</strong><small>${esc(typeById(entry.type).label)}${coachingEnabled()&&entry.together?' · Spolu s Michalem':''}</small></div></article>`).join('')}</div><a class="button ghost small" href="#diary">Celý tréninkový deník ${icon('arrow')}</a></details>`:''}`;
}

function renderTrainingSummary() {
  const coached=coachingEnabled();
  const training=computeTrainingStats(entries(),state.settings),joint=jointTrainingHistory(entries(),state.settings);
  const week=computeStats(entries().filter(entry=>entry.date<=localDate()),state.settings);
  const otherCount=types=>week.typeBreakdown.filter(type=>types.includes(type.id)).reduce((sum,type)=>sum+type.count,0);
  const average=value=>value==null?'—':value.toLocaleString('cs-CZ',{maximumFractionDigits:1});
  return `<section class="panel training-summary"><div class="panel-header"><div><h2 class="panel-title">Tvůj tréninkový rytmus</h2><p class="panel-subtitle">${coached?'Posilování společně i samostatně. Každý zapsaný trénink se počítá jednou.':'Přehled tvých zapsaných silových tréninků.'}</p></div>${icon('dumbbell')}</div><div class="training-totals"><div><span>${coached&&joint.anchored?'Tréninků v deníku':'Tréninků celkem'}</span><strong>${number(training.total)}</strong></div>${coached?`<div><span>${joint.anchored?'Společných tréninků celkem':'Z toho spolu s Michalem'}</span><strong>${number(joint.count)}</strong></div>`:''}</div>${coached&&joint.anchored?`<p class="form-hint">Společné počítadlo navazuje na potvrzené pořadí. Společných tréninků s datem v tomto deníku: ${joint.recorded}. Průměry počítáme jen z datovaných zápisů.</p>`:coached&&joint.needsAnchor?'<p class="form-hint">Společné historické pořadí je potřeba znovu navázat na existující trénink.</p>':''}<div class="training-periods">${training.periods.map(period=>`<article class="training-period"><h3>${{1:'Poslední měsíc',6:'Poslední půlrok',12:'Poslední rok'}[period.months]}</h3><div class="training-average">${average(period.weeklyAverage)}<span>průměr za týden</span></div><p>${period.count} celkem${coached?` · ${period.together} spolu`:''}</p><small>${period.days?`${dateText(period.start,{month:'short',year:'numeric'})} – ${dateText(period.end,{month:'short',year:'numeric'})}`:'Zatím bez zapsané historie'}</small></article>`).join('')}</div><p class="form-hint">Počítáme pouze posilovnu a domácí posilování. Průměr vychází ze zapsaných tréninků a délky evidence v daném období. U kratší historie počítáme až od jejího začátku. Průměr se zobrazí po prvním týdnu evidence.</p><div class="other-movement"><h3>Další pohyb · tento týden</h3><div><span>Kolo a kardio</span><strong>${otherCount(['cycling','cardio','tennis','boxing'])}</strong></div><div><span>Chůze a výšlapy</span><strong>${otherCount(['walking','hiking'])}</strong></div></div></section>`;
}

function renderStats(stats) {
  if(originalOlda&&state.settings.trainingHistory){
    const tab=(id,label)=>`<button role="tab" class="olda-tab" aria-selected="${oldaStatsTab===id}" data-action="olda-stats-tab" data-tab="${id}">${label}</button>`;
    const body=oldaStatsTab==='all'?renderHistoryDashboard(state):oldaStatsTab==='ex'?(moduleOn('movement')?renderStrength():'')+renderStatsDetails(stats):renderConsistencyDashboard(state,consistencyMonth);
    return `<div class="olda-hello"><p class="eyebrow">MICHAL × OLDA</p><h1>Náš příběh.<br>Tvoje konzistence.</h1></div><div class="olda-segment" role="tablist" aria-label="Pokrok">${tab('year','Letos')}${tab('all','Celá historie')}${tab('ex','Cviky')}</div><div class="olda-stats olda-stats-${oldaStatsTab}">${body}</div>`;
  }
  return renderStatsDetails(stats);
}
function renderStatsDetails(stats) {
  const all=visibleEntries();
  const pause=activeRest(state.settings);
  const totalMinutes=all.reduce((sum,entry)=>sum+Number(entry.duration),0);
  const types=stats.typeBreakdown.filter(type=>type.count>0);
  const max=Math.max(1,...types.map(type=>type.minutes));
  return `${heading('Tvůj pohyb v souvislostech.', 'Trendy vycházejí z toho, co opravdu zaznamenáš.','<button class="button secondary" data-action="csv">'+icon('download')+'Exportovat CSV</button>')}<div class="stat-grid">${statCard('book','Všechny záznamy',number(all.length),'','Za celou dobu deníku')}${statCard('clock','Celkový čas',number(Math.round(totalMinutes/60*10)/10),'h','Pohyb a regenerace dohromady')}${statCard('calendar','Aktivní dny',number(new Set(all.map(entry=>entry.date)).size),'','Za celou dobu deníku')}${statCard('target','Plnění cíle',pause?'Pauza':number(Math.round(stats.weekGoalPercent)),pause?'':'%',pause?'Zápisy ve statistikách zůstávají':'Jen pohybové aktivity')}</div>${renderTrainingAge()}<div class="dashboard-grid"><section class="panel">${weekChart(stats)}</section><section class="panel">${monthCalendar(stats)}</section></div><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Z čeho se skládá tvůj týden</h2><p class="panel-subtitle">Každý typ pohybu má svoje místo.</p></div></div>${types.length?types.map(type=>`<div class="breakdown-row"><span>${esc(type.label)}</span><div class="progress-track"><div class="progress-fill" style="width:${type.minutes/max*100}%;background:${type.color}"></div></div><strong>${type.minutes} min</strong><small>${type.count}×</small></div>`).join(''):empty('Statistiky porostou s tvými zápisy.',false)}</section><div class="stat-grid">${statCard('mountain','Výšlapy',number(stats.weekHikes),'','Tento týden')}${statCard('footprints','Vzdálenost',number(Math.round(stats.weekDistance*100)/100),'km','Tento týden · všechny pohybové aktivity')}${statCard('mountain','Nastoupáno',number(stats.weekElevation),'m','Tento týden')}</div>${moduleOn('movement')&&!originalOlda?renderStrength():''}${renderPlaces()}`;
}

function renderModules() {
  const symbols={movement:'dumbbell',recovery:'moon',steps:'footprints',chronicle:'image'};
  return `${heading('Vyber si svoje tempo.', 'Zapni jen to, co ti dává smysl. Ostatní může počkat.','<span class="tag">'+state.settings.modules.length+' aktivní moduly</span>')}<div class="module-grid">${MODULES.map(module=>`<article class="module-card"><div class="panel-header"><span class="stat-icon">${icon(symbols[module.id])}</span><label class="switch"><input class="switch-input" type="checkbox" data-module="${module.id}" ${moduleOn(module.id)?'checked':''} aria-label="Modul ${esc(module.label)}"/><span></span></label></div><h2>${esc(module.label)}</h2><p>${esc(module.description)}</p><span class="tag">${moduleOn(module.id)?'Zapnuto':'Vypnuto'}</span></article>`).join('')}</div>${renderHabitSettings(state.settings)}<div class="form-notice">${icon('shield')}Vypnutím modulu se tvé záznamy nesmažou. Kdykoliv se k nim můžeš vrátit. Soukromá záloha vždy obsahuje všechny moduly.</div>`;
}

function renderPlaces() {
  const places=visibleEntries().filter(entry=>entry.location);
  return `<section class="panel places-panel"><div class="panel-header"><div><h2 class="panel-title">Moje místa</h2><p class="panel-subtitle">Procházky, okruhy a výlety. ${places.length} zápisů s místem.</p></div><button class="button secondary small" data-action="show-map">${icon('mountain')}Zobrazit mapku</button></div><div id="places-map" class="places-map hidden" role="region" aria-label="Mapa mých míst"></div>${places.length?`<div class="places-list">${places.slice(0,12).map(entry=>`<span>${esc(entry.location.name)} <small>${entryDateText(entry)}</small></span>`).join('')}</div>`:'<p class="form-hint">Přidej místo u libovolné aktivity. Stačí i procházka kolem domu.</p>'}<small class="form-hint">Body zachycují místa zápisů, nikoliv GPS trasu. Mapové podklady OpenStreetMap se načtou až po otevření mapky.</small></section>`;
}

function renderStrength() {
  if(originalOlda){
    const stats=computeExerciseFrequency(visibleEntries(),new Date(),strengthPeriod),max=Math.max(1,...stats.patterns.map(p=>p.count));
    const ratio=(label,a,b)=>`<article class="strength-ratio"><h3>${label}</h3><strong>${stats.detailedSessions?`${a} : ${b}`:'Zatím bez cviků'}</strong></article>`;
    return `<section class="panel strength-panel" id="exercise-frequency"><div class="panel-header"><div><h2 class="panel-title">Cviky, které spolu stavíme.</h2><p class="panel-subtitle">Kolikrát se cvik objevil v zapsaném silovém tréninku.</p></div><div class="filter-row">${[['all','Celá evidence'],['week','Tento týden'],['28days','28 dní']].map(([id,label])=>`<button class="filter-chip ${strengthPeriod===id?'active':''}" data-strength-period="${id}">${label}</button>`).join('')}</div></div><p class="form-hint">Cviky zapsané u ${stats.detailedSessions} z ${stats.sessions} silových tréninků. Každý cvik počítáme nejvýše jednou v jednom tréninku.</p><div class="strength-ratios">${ratio('Hinge : dřep',stats.groups.hinge,stats.groups.squat)}${ratio('Tahy : tlaky',stats.groups.pull,stats.groups.push)}</div><div class="strength-patterns">${stats.patterns.map(p=>`<div class="strength-pattern"><span>${esc(p.short)}</span><div class="progress-track"><div class="progress-fill" style="width:${p.count/max*100}%"></div></div><strong>${p.count}<small>×</small></strong></div>`).join('')}</div><div class="exercise-frequency-list">${stats.exercises.map(e=>`<div><strong>${esc(e.name)}</strong><span>${e.count}× v tréninku</span></div>`).join('')||'<p>Cviky doplníme podle skutečných tréninků.</p>'}</div><p class="form-hint">Porovnání vychází z četnosti zapsaných cviků podle hlavního pohybového vzoru. Série, opakování ani zátěž k němu nepotřebujeme. Nevyplněné tréninky nic nedoplňují.</p></section>`;
  }
  const stats=computeStrengthStats(visibleEntries(),state.settings,new Date(),strengthPeriod);
  const max=Math.max(1,...stats.patterns.map(pattern=>pattern.sets));
  const ratioCard=(title,ratio,left,right)=>`<article class="strength-ratio"><h3>${title}</h3><strong>${ratio.status==='empty'?'Zatím bez sérií':`${number(ratio.numerator)} : ${number(ratio.denominator)}`}</strong><p>Cíl ${number(ratio.target)} : 1 · ${left} : ${right}</p><span class="tag">${{empty:'Zapiš cviky nebo vzory',low:`Nižší podíl: ${left}`,high:`Vyšší podíl: ${left}`,within:'V rozmezí zvoleného cíle'}[ratio.status]}</span></article>`;
  return `<section class="panel strength-panel" id="strength-balance"><div class="panel-header"><div><h2 class="panel-title">Vyváženost silového tréninku</h2><p class="panel-subtitle">Pracovní série podle pohybových vzorů.</p></div><div class="filter-row"><button class="filter-chip ${strengthPeriod==='week'?'active':''}" data-strength-period="week">Tento týden</button><button class="filter-chip ${strengthPeriod==='28days'?'active':''}" data-strength-period="28days">28 dní</button></div></div><p class="form-hint">${dateText(stats.start,{month:'short'})} – ${dateText(stats.end,{month:'short'})} · ${stats.totalSets} sérií · Cviky vyplněné u ${stats.detailedSessions} z ${stats.sessions} silových tréninků.${stats.unknownSessions?' Nevyplněné tréninky do poměrů neodhadujeme.':''}</p><div class="strength-ratios">${ratioCard('Tahy a tlaky vršku těla',stats.pullPush,'tahy','tlaky')}${ratioCard('Pohyb přes kyčle a kolena',stats.hingeSquat,'hinge','dřep')}</div><div class="strength-patterns">${stats.patterns.map(pattern=>`<div class="strength-pattern"><span>${esc(pattern.short)}</span><div class="progress-track"><div class="progress-fill" style="width:${pattern.sets/max*100}%"></div></div><strong>${pattern.sets}<small> sérií</small></strong></div>`).join('')}</div>${stats.focuses.length?`<div class="places-list">${stats.focuses.map(focus=>`<span>${esc(focus.label)} <small>${focus.count}×</small></span>`).join('')}</div>`:''}<p class="form-hint">Výchozí poměr 1 : 1 je nastavitelné srovnání, nikoliv univerzální předpis. Rozmezí cíle je ±20 %. Série nerozlišují zátěž, opakování ani techniku a neměří souměrnost těla. Sleduj celý split za delší období.</p><button class="button ghost small" data-view="settings">Upravit cílové poměry ${icon('arrow')}</button></section>`;
}

function renderAccountSettings() {
  const account=getAccount();
  return `<section class="panel account-panel"><div class="panel-header"><div><h2 class="panel-title">${account.user?'Můj účet':'Deník i na dalším zařízení'}</h2><p class="panel-subtitle">${account.user?esc(account.user.login):'Přihlas se stejným účtem na mobilu i počítači.'}</p></div>${icon('shield')}</div>${account.user?`<p>Zápisy, cíle, místa a fotografie se ukládají do tvého účtu. Bez připojení můžeš zapisovat dál; po návratu online se změny odešlou.</p><div class="export-buttons"><button class="button primary" data-action="sync-account">Synchronizovat teď</button><button class="button secondary" data-action="copy-local">Převést místní deník do účtu</button><button class="button ghost" data-action="open-account">Znovu se přihlásit</button><button class="button ghost" data-action="logout-account">Odhlásit se</button></div><details><summary>Řešení souběžných změn</summary><p>Pokud se stejný údaj změnil na dvou zařízeních, nejdříve stáhni celou zálohu. Potom můžeš načíst poslední verzi z účtu.</p><button class="button secondary" data-action="load-server">Načíst verzi z účtu</button></details><p class="form-hint">Účet: deník do 1,5 MB, fotografie do 1 MB za snímek a 40 MB celkem. Offline kopie účtu zůstává v tomto prohlížeči; na sdíleném zařízení po odhlášení vymaž data webu.</p>`:`<p>Místní deník můžeš používat i bez účtu. Pro přenos mezi zařízeními si vytvoř vlastní účet.</p><button class="button primary" data-action="open-account" ${account.available?'':'disabled'}>Přihlásit se / vytvořit účet</button>${account.available?'':'<p class="form-hint">Na této adrese zatím není připojená databáze účtů. Zápisy se ukládají pouze místně.</p>'}`}</section>`;
}

function renderAdminSettings() {
  const user=getAccount().user;
  if(!user)return '';
  return `<section class="panel account-panel"><div class="panel-header"><div><h2 class="panel-title">${user.role==='admin'?'Správa aplikace':'Můj přístup'}</h2><p class="panel-subtitle">Role: ${user.role==='admin'?'správce':'uživatel'}</p></div>${icon('shield')}</div><details><summary>ID mého účtu</summary><p class="form-hint">Toto ID slouží k přiřazení správce. Není to heslo ani obnovovací klíč.</p><code class="account-id">${esc(user.id)}</code><button class="button ghost small" data-action="copy-account-id">Zkopírovat ID</button></details>${user.role==='admin'?'<p>Přehled účtů a využití aplikace. Osobní zápisy a fotografie zůstávají soukromé.</p><button class="button secondary" data-action="load-admin" data-offset="0">Načíst přehled uživatelů</button><div id="admin-overview" aria-live="polite"></div>':''}</section>`;
}

async function showAdminOverview(offset=0) {
  const owner=getAccount().user?.id;
  const data=await loadAdminOverview(offset);
  if(currentView!=='settings'||getAccount().user?.id!==owner)return;
  const target=$('#admin-overview');if(!target)return;
  target.innerHTML=`<div class="admin-totals"><span><strong>${number(data.totals.accounts)}</strong> účtů</span><span><strong>${number(data.totals.accountsWithSyncedDiary)}</strong> synchronizovaných deníků</span><span><strong>${number(Math.round(data.totals.photoBytes/1e6*10)/10)}</strong> MB fotografií</span></div><div class="admin-users">${data.users.map(user=>`<article><strong>${esc(user.login)}</strong><span>${user.role==='admin'?'Správce':originalOlda&&getAccount().diary?.ownerId===user.id?'Majitel Oldova deníku':'Uživatel'} · ${new Date(user.createdAt).toLocaleDateString('cs-CZ')}</span><code>${esc(user.id)}</code><a class="button secondary small" href="/ucet/sprava/#${offset}/${encodeURIComponent(user.id)}" target="_blank" rel="noopener noreferrer" aria-label="Obnovit přístup pro ${esc(user.login)}">Obnovit přístup</a></article>`).join('')}</div><div class="export-buttons">${offset?`<button class="button ghost small" data-action="load-admin" data-offset="${Math.max(0,offset-50)}">Předchozí</button>`:''}${data.nextOffset!==null?`<button class="button ghost small" data-action="load-admin" data-offset="${data.nextOffset}">Další účty</button>`:''}</div>`;
}

function renderSettings() {
  return `${heading('Cíle, které sedí tobě.', 'Nastav si vlastní měřítko. A postupně ho přizpůsobuj.','<span class="tag">Osobní nastavení</span>')}${renderAccountSettings()}${renderAdminSettings()}${renderRestSettings()}<div class="settings-layout"><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Moje cíle</h2><p class="panel-subtitle">Cíle slouží jako orientace, ne jako hodnocení.</p></div>${icon('target')}</div><form id="settings-form" class="settings-form"><label class="form-field">Jméno v mém deníku<input name="name" maxlength="80" required value="${esc(state.settings.name)}" /></label><label class="form-field">Od kdy cvičím <span class="form-hint">nepovinné · pro dlouhodobou statistiku</span><input name="trainingSince" type="date" max="${localDate()}" value="${esc(state.settings.trainingSince||'')}" /></label><div class="form-grid"><label class="form-field">Pohyb za týden (minuty)<input name="weeklyMinutes" type="number" min="1" max="10080" step="1" required value="${state.settings.weeklyMinutes}"/></label><label class="form-field">Pohybové aktivity za týden<input name="weeklySessions" type="number" min="1" max="100" step="1" required value="${state.settings.weeklySessions}"/></label><label class="form-field">Regenerace za týden (aktivity)<input name="weeklyRecovery" type="number" min="1" max="100" step="1" required value="${state.settings.weeklyRecovery}"/></label><label class="form-field">Denní cíl kroků<input name="dailySteps" type="number" min="1" max="200000" step="1" required value="${state.settings.dailySteps}"/></label></div><h3>Cílové poměry pracovních sérií</h3><p class="form-hint">Orientační srovnání za celé období. Přizpůsob si ho svému programu nebo doporučení trenéra.</p><div class="form-grid"><label class="form-field">Tahů na 1 sérii tlaků<input name="strengthPullPerPush" type="number" min="0.25" max="4" step="0.25" required value="${state.settings.strengthPullPerPush??1}" /></label><label class="form-field">Hinge na 1 sérii dřepů<input name="strengthHingePerSquat" type="number" min="0.25" max="4" step="0.25" required value="${state.settings.strengthHingePerSquat??1}" /></label></div><button type="submit" class="button primary">Uložit cíle</button></form></section><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Tvá data jsou tvoje.</h2><p class="panel-subtitle">${getAccount().user?'Záloha obsahuje i záznamy tvého účtu.':'Záznamy a fotky zůstávají v tomto prohlížeči.'}</p></div>${icon('shield')}</div><p class="settings-copy">Záloha JSON obsahuje všechny záznamy, cíle, moduly i fotografie. Stáhni si ji před změnou zařízení, adresy aplikace nebo smazáním dat prohlížeče.</p><div class="export-buttons"><button class="button secondary" data-action="backup">${icon('download')}Stáhnout celou zálohu</button><button class="button secondary" data-action="import">${icon('upload')}Obnovit ze zálohy</button><button class="button ghost" data-action="ics">${icon('calendar')}Export pro Google Kalendář (.ics)</button></div><p class="form-hint">Kalendář se importuje ručně. Import stejného souboru do kalendáře může vytvořit duplicity.</p></section></div>`;
}

async function hydratePhotos(revision) {
  for (const element of document.querySelectorAll('[data-photo]')) {
    try {
      const blob=await getPhoto(element.dataset.photo);
      if (revision!==renderRevision||!element.isConnected) return;
      if(blob) {const url=URL.createObjectURL(blob);photoUrls.push(url);element.src=url;}
      else {element.replaceWith(document.createTextNode('Fotografie není v tomto prohlížeči dostupná.'));}
    } catch { if(element.isConnected) element.alt='Fotografii se nepodařilo načíst.'; }
  }
}

function render() {
  const calendarToday=localDate();
  const allowView=view=>originalOlda?.allowView?.(view,getAccount())!==false;
  if(!allowView(currentView))currentView='overview';
  if(oldaMember()&&!['overview','lifts','stats','together','chronicle','diary','more'].includes(currentView))currentView='more';
  if(originalOlda&&renderedDate&&renderedDate!==calendarToday){
    routineReference=advanceRoutineReference(routineReference,renderedDate,calendarToday);
    if(consistencyMonth===renderedDate.slice(0,7))consistencyMonth=calendarToday.slice(0,7);
    if(cardioDate===renderedDate)cardioDate='';
  }
  destroyMap();
  photoUrls.forEach(url=>URL.revokeObjectURL(url));photoUrls=[];
  const revision=++renderRevision;
  const stats=computeStats(visibleEntries(),state.settings);
  const navActive=view=>currentView===view||!!originalOlda&&view==='more'&&(originalOlda.moreViews||['plan','modules','settings']).includes(currentView);
  $('#main-nav').innerHTML=Object.entries(originalOlda?.nav||viewIcons).filter(([view])=>allowView(view)).map(([view,symbol])=>`<a href="#${view}" class="nav-item ${navActive(view)?'active':''}" ${navActive(view)?'aria-current="page"':''}>${icon(symbol)}<span>${viewLabel(view)}</span>${view==='diary'&&!originalOlda?`<small class="nav-count">${visibleEntries().length}</small>`:''}</a>`).join('');
  $('#settings-nav').innerHTML=icon('settings')+'Cíle a nastavení';
  $('#settings-nav').classList.toggle('active',currentView==='settings');
  $('#demo-toggle').innerHTML=icon('eye')+(demo?'Zpět do mého deníku':'Prohlédnout ukázku');
  $('#privacy-label').innerHTML=icon('shield')+(originalOlda?'Oldův prostor':'Jen pro tebe');
  $('.sidebar-profile strong').textContent=originalOlda?'Olda 4.0':state.settings.name||'Moje tempo';
  $('#breadcrumb-current').textContent=viewLabel(currentView);
  $('#demo-banner').innerHTML=demo?'<div class="demo-banner"><div><strong>Prohlížíš ukázkový deník.</strong> Tyto aktivity jsou pouze ilustrační.</div><button class="button small secondary" data-action="start-own">Začít vlastní deník '+icon('arrow')+'</button></div>':'';
  const renderers={more:()=>originalOlda.more(state,getAccount(),{icon}),overview:()=>renderOverview(stats),plan:renderPlan,diary:()=>renderDiary(stats),chronicle:()=>renderChronicle(stats,{today:calendarToday,canWrite}),stats:()=>renderStats(stats),modules:renderModules,settings:renderSettings,invite:()=>renderInvitation(invitationData,getAccount().user,invitationError)};
  const allowed=!originalOlda||!!getAccount().diary;
  $('#view-content').classList.toggle('original-home',!!originalOlda&&(currentView==='overview'||!allowed));
  const signedIn=!!getAccount().diary,canWrite=signedIn&&!oldaMember()&&document.body.classList.contains('olda-editing');
  if(originalOlda){
    document.body.classList.toggle('olda-member',oldaMember());
    document.body.dataset.oldaView=currentView;
    document.body.classList.toggle('olda-locked',!allowed);
    document.body.classList.toggle('olda-editing',canWrite);
    const mode=document.querySelector('.olda-mode');
    if(mode){mode.hidden=oldaMember();mode.classList.toggle('is-on',canWrite);mode.setAttribute('aria-pressed',String(canWrite));mode.querySelector('.olda-mode-label').textContent=canWrite?'Zapisujeme spolu':signedIn?'Jen čtení':'Přihlásit k zápisu';}
  }
  if(!originalOlda?.keepView?.(currentView,getAccount())){
    $('#view-content').innerHTML=allowed&&originalOlda?.render?.[currentView]?originalOlda.render[currentView](state,getAccount(),{today:localDate(),signedIn,canWrite,member:oldaMember(),icon,summary:renderTrainingSummary,history:()=>renderHistoryDashboard(state)}):originalOlda&&(!allowed||currentView==='overview')?originalOlda.overview(allowed?state:emptyDiary(),getAccount(),allowed?{week:trainingRoutineWeek(state,routineReference),previous:trainingRoutineWeek(state,new Date(new Date(routineReference).setDate(new Date(routineReference).getDate()-7))),cardio:cardioWeek(state,routineReference),previousCardio:cardioWeek(state,new Date(new Date(routineReference).setDate(new Date(routineReference).getDate()-7))),pulse:renderOverviewPulse(state),today:localDate(),signedIn,canWrite,icon}:{}):renderers[currentView]();
  }
  if(originalOlda)flattenOldaDetails($('#view-content'));
  if(allowed&&(currentView==='stats'&&!(originalOlda&&state.settings.trainingHistory)||currentView==='overview'&&!originalOlda))$('#view-content .page-heading, #view-content .today-panel')?.insertAdjacentHTML('afterend',renderTrainingSummary());
  if(currentView==='modules'&&allowed)$('#view-content').insertAdjacentHTML('beforeend',renderHabitJournal(state.settings,habitJournalDate)+renderPersonalFields(state.settings,{coached:coachingEnabled()}));
  renderAccountStatus();
  renderedAccountRole=getAccount().user?.role;renderedDate=localDate();
  document.title=`${viewLabel(currentView)} · ${appearance.title}`;
  hydratePhotos(revision);
}

let oldaSheetId=0;
function flattenOldaDetails(root) {
  for(const details of [...root.querySelectorAll('details')]) {
    if(details.closest('.olda-sheet'))continue;
    const summary=details.querySelector(':scope>summary');
    if(!summary)continue;
    // A list of ordinary entries reads better as a plain section.
    if(details.classList.contains('chronicle-routine')||/^Běžné zápisy/.test(summary.textContent.trim())){details.open=true;details.classList.add('olda-open');continue;}
    const id=`olda-sheet-${++oldaSheetId}`,edits=!!details.querySelector('form,input,select,textarea');
    const button=document.createElement('button');
    button.type='button';button.className='olda-sheet-button'+(edits?' is-edit':'');button.setAttribute('popovertarget',id);
    button.innerHTML=`<span>${esc(summary.textContent.trim())}</span><span aria-hidden="true">${edits?'✎':'ⓘ'}</span>`;
    const sheet=document.createElement('div');
    sheet.id=id;sheet.className='olda-sheet '+details.className;sheet.setAttribute('popover','');
    sheet.innerHTML=`<h2>${esc(summary.textContent.trim())}</h2>`;
    summary.remove();
    sheet.append(...details.childNodes);
    sheet.insertAdjacentHTML('beforeend',`<button type="button" class="button secondary" popovertarget="${id}" popovertargetaction="hide">Zavřít</button>`);
    details.replaceWith(button,sheet);
  }
}

async function programAction(name,element) {
  if(name==='program-choose'){
    const id=element.dataset.program;
    await persist(current=>({...current,settings:chooseProgram(current.settings,id,localDate()),onboardingComplete:true}));
    demo=false;
    programChooserOpen=false;render();notify(`Pokračuješ s programem ${programById(id).name}. Cviky si můžeš vyměnit.`);
    $('#program')?.scrollIntoView({block:'start',behavior:'smooth'});return;
  }
  if(name==='program-change'){programChooserOpen=true;render();$('#program-chooser')?.scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(name==='program-log'){await logProgramDay(element.dataset.day);return;}
  if(name==='program-swap'){programSwap={day:element.dataset.day,index:Number(element.dataset.index)};programEquipment='all';renderProgramDialog();return;}
  if(name==='program-equipment'){programEquipment=element.dataset.equipment;renderProgramDialog();return;}
  if(name==='program-close'){programSwap=null;renderProgramDialog();return;}
  if(name==='program-pick'&&programSwap){
    const {day,index}=programSwap,picked=trainingLibrary().find(exercise=>exercise.id===element.dataset.exerciseId);
    await persist(current=>({...current,settings:swapProgramExercise(current.settings,day,index,element.dataset.exerciseId,exerciseLibrary(current.settings))}));
    programSwap=null;renderProgramDialog();render();notify(`V programu je teď ${picked?.name||'nový cvik'}.`);
  }
}

function navigate(view) {
  const incoming=/^pozvanka=([A-Za-z0-9_-]{43}|i1\.[A-Za-z0-9_-]{20,1200}\.[A-Za-z0-9_-]{43})$/.exec(view);
  if(incoming) {
    currentView='invite';settingsDirty=false;planDirty=false;invitationCode=incoming[1];invitationData=null;invitationError='';
    const revision=++invitationRevision;render();
    previewInvitation(invitationCode).then(data=>{if(invitationRevision===revision){invitationData=data;if(currentView==='invite')render();}}).catch(error=>{if(invitationRevision===revision){invitationError=error.message;if(currentView==='invite')render();}});
    return;
  }
  const next=Object.hasOwn(views,view)?view:(originalOlda?.routes?.[view]||'overview');
  const changed=currentView!==next;
  if(changed){settingsDirty=false;planDirty=false;}
  currentView=next;
  render();
  if(originalOlda&&changed)window.scrollTo({top:0,behavior:'instant'});
}

async function startOwn() {
  await persist(current=>({...current,onboardingComplete:true}));
  demo=false;
  render();
}

function planCallbacks() {
  return {
    persist:async mutator=>{
      await persist(current=>({...mutator(current),onboardingComplete:true}));
      demo=false;
    },
    render:()=>{planDirty=false;render();},
    notify,
    getSettings:()=>state.settings,
    openActivity:(type,date,title)=>openEntry(null,{type,date,title}),
  };
}

async function openEntry(id=null, preset={}) {
  if(originalOlda&&!document.body.classList.contains('olda-editing')){notify(getAccount()?.diary?'Zápis odemkneš tlačítkem „Jen čtení“ nahoře.':'Pro zápis se přihlas tlačítkem nahoře.',true);return;}
  if(demo) await startOwn();
  const available=ACTIVITY_TYPES.filter(type=>activityOn(type));
  if(!available.length) {location.hash='modules';notify('Zapni nejprve alespoň jeden modul.');return;}
  $('#entry-form').reset();
  $('#entry-week-field').classList.add('hidden');$('#entry-date-field').classList.remove('hidden');$('#entry-date').required=true;
  $('#entry-form').elements.durationUnknown.checked=!!originalOlda;
  $('#strength-fields .exercise-library').open=!originalOlda;
  if(originalOlda){$('#strength-fields>p.form-hint').textContent='Stačí název cviku a jeho hlavní pohybový vzor. Každý cvik v jednom tréninku počítáme jednou.';$('#strength-fields .exercise-library>p.form-hint').textContent='Kliknutím přidáš cvik do tohoto tréninku. Hvězdičkou si ho uložíš do oblíbených.';$('#strength-fields>small.form-hint').textContent='Opakování, série a váhy nejsou pro tuto evidenci potřeba.';}
  $('#personal-entry-fields').innerHTML=personalSettings(state.settings).personalFields.map(f=>`<label class="form-field">${esc(f.name)} ${esc(f.unit)}${f.type==='boolean'?`<select data-personal-value="${f.id}"><option value="">Bez údaje</option><option value="true">Ano</option><option value="false">Ne</option></select>`:`<input data-personal-value="${f.id}" type="${f.type==='number'?'number':'text'}" ${f.type==='number'?'step="any"':'maxlength="1000"'}>`}</label>`).join('');
  $('#workout-focus').innerHTML=WORKOUT_FOCUSES.map(focus=>`<option value="${focus.id}">${esc(focus.label)}</option>`).join('');
  $('#workout-exercises').replaceChildren();
  $('#mobility-exercises').innerHTML=MOBILITY_EXERCISES.map(exercise=>`<label><input type="checkbox" data-mobility-id="${exercise.id}" />${esc(exercise.name)}</label>`).join('');
  $('#mobility-custom').value='';
  editingEntryId=id;
  placeSearchRevision++;
  $('#place-results').replaceChildren();$('#place-status').textContent='';
  $('#entry-type').innerHTML=available.map(type=>`<option value="${type.id}">${esc(type.label)}</option>`).join('');
  $('#entry-date').value=localDate();$('#entry-date').max=localDate();
  if(preset.type) {
    if(!available.some(type=>type.id===preset.type)){notify('Pro tento zápis nejdříve zapni příslušný modul.');location.hash='modules';return;}
    $('#entry-type').value=preset.type;
  }
  if(preset.date)$('#entry-date').value=preset.date;
  if(preset.title)$('#entry-form [name="title"]').value=preset.title;
  if(id) {
    const entry=state.entries.find(item=>item.id===id);
    if(!entry)throw new Error('Zápis už neexistuje.');
    for(const name of ['type','date','duration','steps','distance','elevation','title','note']) $('#entry-form').elements[name].value=entry[name]??'';
    if(entry.mood)$('#entry-form').elements.mood.value=entry.mood;
    if(entry.datePrecision==='week'){
      const range=entryDateRange(entry);$('#entry-week-field').classList.remove('hidden');$('#entry-form').elements.weekOnly.checked=true;
      $('#entry-week-range').textContent=`Týden ${dateText(range.start)} – ${dateText(range.end)}. Pro zpřesnění odškrtni tuto volbu a vyber skutečný den; zápis se nezdvojí.`;
      $('#entry-date').value='';$('#entry-date').required=false;$('#entry-date-field').classList.add('hidden');
    }
    $('#entry-form').elements.together.checked=entry.together===true;
    $('#entry-form').elements.durationUnknown.checked=entry.durationUnknown===true;
    $('#entry-form').elements.energy.value=entry.energy??'';
    for(const field of document.querySelectorAll('[data-personal-value]'))field.value=entry.values?.[field.dataset.personalValue]??'';
    for(const checkbox of document.querySelectorAll('[data-mobility-id]'))checkbox.checked=(entry.mobilityExercises||[]).includes(checkbox.dataset.mobilityId);
    $('#mobility-custom').value=(entry.mobilityExercises||[]).filter(id=>id.startsWith('custom:')).map(id=>id.slice(7)).join('\n');
    if(entry.location)selectPlace(entry.location);
    if(entry.workout){$('#workout-focus').value=entry.workout.focus;$('#workout-split').value=entry.workout.splitName||'';entry.workout.exercises.forEach(exercise=>addExercise(exercise));}
    if(entry.exerciseDetails)$('#personal-entry-fields').insertAdjacentHTML('beforeend',`<fieldset id="legacy-exercise-fields" class="place-fields"><legend>Dosavadní cviky</legend>${entry.exerciseDetails.map(e=>`<div class="legacy-exercise-row"><label class="form-field">Cvik<input name="legacy-name" maxlength="120" value="${esc(e.name)}" required></label><label class="form-field">Série<input name="legacy-sets" type="number" min="0" max="100" value="${e.sets}" required></label><label class="form-field">Opakování<input name="legacy-reps" type="number" min="0" max="10000" value="${e.reps}" required></label><label class="form-field">kg<input name="legacy-weight" type="number" min="0" max="1500" step="any" value="${e.weight}" required></label></div>`).join('')}</fieldset>`);
  }
  $('#entry-heading').textContent=id?'Upravit aktivitu':'Zapsat aktivitu';
  $('#entry-error').textContent='';
  exerciseFilter=(state.settings.favoriteExercises||[]).length?'favorites':'all';exerciseQuery='';$('#exercise-search').value='';
  $('#custom-exercise-pattern').innerHTML=MOVEMENT_PATTERNS.map(pattern=>`<option value="${pattern.id}">${esc(pattern.label)}</option>`).join('');
  renderExerciseLibrary();
  syncEntryFields();
  syncEntryDetails();
  $('#photo-preview').classList.add('hidden');
  $('#photo-label').textContent='Přidat fotku k tomuhle momentu';
  if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  $('#entry-dialog').showModal();
}

function syncEntryFields() {
  $('#entry-together-field').classList.toggle('hidden',!coachingEnabled());
  $('#entry-form').elements.together.disabled=!coachingEnabled();
  const type=$('#entry-type').value;
  const timed=!['steps','moment','day'].includes(type);
  $('#entry-duration-field').classList.toggle('hidden',!timed);
  $('#entry-form [name="duration"]').required=timed&&!$('#entry-form').elements.durationUnknown.checked;
  $('#entry-form [name="duration"]').min=$('#entry-form').elements.durationUnknown.checked?'0':'1';
  $('#entry-form [name="steps"]').required=type==='steps';
  $('#entry-steps-field').classList.toggle('hidden',!moduleOn('steps')||type==='moment');
  $('#entry-chronicle-fields').classList.toggle('hidden',!moduleOn('chronicle'));
  // Existing saved places remain editable; a new gym entry needs no map controls.
  $('#entry-place-fields').classList.toggle('hidden',['strength','home'].includes(type)&&!$('#place-latitude').value&&!$('#place-longitude').value&&!$('#place-query').value.trim());
  for(const field of ['distance','elevation'])$('#entry-'+field+'-field').classList.toggle('hidden',!['hiking','walking','cycling','cardio'].includes(type));
  $('#mobility-fields').classList.toggle('hidden',type!=='mobility');$('#mobility-fields').disabled=type!=='mobility';
  syncWorkoutFields();
}

function syncEntryDetails() {
  const previous=state.entries.find(entry=>entry.id===editingEntryId);
  const hasDetails=previous&&(previous.workout||previous.photoId||previous.location||previous.title||previous.energy!=null||previous.duration>0||previous.steps||Object.keys(previous.values||{}).length||previous.exerciseDetails?.length);
  $('#entry-details').open=!originalOlda||!isTraining({type:$('#entry-type').value})||$('#entry-form').elements.together.checked||!!hasDetails;
}

function syncWorkoutFields() {
  const active=['strength','home'].includes($('#entry-type').value);
  $('#strength-fields').classList.toggle('hidden',!active);$('#strength-fields').disabled=!active;
  const custom=$('#workout-focus').value==='custom';
  $('#workout-split-field').classList.toggle('hidden',!custom);$('#workout-split').required=active&&custom;
}
function addExercise(exercise={pattern:'squat',name:'',sets:originalOlda?0:3}) {
  if(document.querySelectorAll('.exercise-row').length>=80)throw new Error('Do jednoho tréninku lze zapsat nejvýše 80 cviků.');
  const row=document.createElement('div');row.className='exercise-row';
  row.innerHTML=`<label class="form-field">Pohybový vzor<select class="exercise-pattern" required>${MOVEMENT_PATTERNS.map(pattern=>`<option value="${pattern.id}">${esc(pattern.label)}</option>`).join('')}</select></label><label class="form-field">Cvik <span class="form-hint">nepovinné</span><input class="exercise-name" maxlength="100" placeholder="Např. dřep s činkou" /></label><div class="exercise-sets-row"><label class="form-field">Pracovní série<input class="exercise-sets" type="number" min="1" max="50" step="1" required /></label><button class="icon-button" type="button" data-action="remove-exercise" aria-label="Odebrat cvik">${icon('trash')}</button></div>`;
  row.querySelector('.exercise-pattern').value=exercise.pattern;row.querySelector('.exercise-name').value=exercise.name||'';row.querySelector('.exercise-sets').value=exercise.sets;
  row.querySelector('.exercise-name').maxLength=120;
  row.dataset.originalName=exercise.name||'';
  if(exercise.exerciseId||originalOlda&&exercise.id)row.dataset.exerciseId=exercise.exerciseId||exercise.id;
  if(exercise.repsPerSide)row.dataset.repsPerSide=String(exercise.repsPerSide);
  row.querySelector('.exercise-sets').max='100';
  row.querySelector('.exercise-sets').min='0';row.querySelector('.exercise-sets').required=false;
  row.insertAdjacentHTML('beforeend',`<label class="form-field">Opakování<input class="exercise-reps" type="number" min="0" max="10000" step="1" value="${exercise.reps??''}"></label><label class="form-field">Zátěž (kg)<input class="exercise-weight" type="number" min="0" max="1500" step="0.25" value="${exercise.weight??''}"></label>`);
  $('#workout-exercises').append(row);
}

function renderExerciseLibrary() {
  const filters={all:'Vše',favorites:'★ Oblíbené',lower:'Spodek',upper:'Vršek',core:'Střed / nošení'};
  $('#exercise-filters').innerHTML=Object.entries(filters).map(([id,label])=>`<button class="filter-chip ${exerciseFilter===id?'active':''}" type="button" data-exercise-filter="${id}">${label}</button>`).join('');
  const favorites=state.settings.favoriteExercises||[];
  const normalize=value=>value.toLocaleLowerCase('cs-CZ').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(!originalOlda)$('#exercise-filters').insertAdjacentHTML('beforeend',`<span class="filter-break" aria-hidden="true"></span>${[['all','Jakékoli vybavení'],...EQUIPMENT.map(item=>[item.id,item.label])].map(([id,label])=>`<button class="filter-chip ${exerciseEquipment===id?'active':''}" type="button" data-exercise-equipment="${id}">${esc(label)}</button>`).join('')}`);
  const pool=filterExercises(trainingLibrary(),exerciseFilter,favorites).filter(exercise=>exerciseEquipment==='all'||!exercise.equipment||exercise.equipment.includes(exerciseEquipment));
  const exercises=originalOlda?.searchExercises?originalOlda.searchExercises(pool,exerciseQuery):pool.filter(exercise=>normalize(exercise.name).includes(normalize(exerciseQuery)));
  $('#exercise-library-list').innerHTML=exercises.length?exercises.map(exercise=>{
    const recent=lastExerciseUse(state.entries,exercise,{beforeDate:$('#entry-date').value,excludeEntryId:editingEntryId});
    const favorite=favorites.includes(exercise.id);
    return `<div class="library-exercise"><button class="library-select" type="button" data-action="select-exercise" data-exercise-id="${exercise.id}"><strong>${esc(exercise.name)}</strong><small>${esc(MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern).short)}${recent&&!originalOlda?` · naposledy ${recent.sets} sérií (${dateText(recent.date,{month:'short'})})`:''}</small></button><button class="icon-button favorite-button ${favorite?'is-favorite':''}" type="button" data-action="favorite-exercise" data-exercise-id="${exercise.id}" aria-label="${favorite?'Odebrat z oblíbených':'Přidat do oblíbených'}: ${esc(exercise.name)}" aria-pressed="${favorite}">${favorite?'★':'☆'}</button>${exercise.id.startsWith('custom-')?`<button type="button" class="icon-button" data-action="delete-custom-exercise" data-exercise-id="${exercise.id}" aria-label="Odstranit z knihovny: ${esc(exercise.name)}">${icon('trash')}</button>`:''}</div>`;
  }).join(''):'<p class="form-hint">Žádné cviky v tomto výběru. Vyber Vše nebo si přidej vlastní cvik.</p>';
}

async function changeLibrary(name,element) {
  const id=element.dataset.exerciseId;
  if(name==='select-exercise') {
    const exercise=trainingLibrary().find(exercise=>exercise.id===id);
    if(!exercise)throw new Error('Cvik už není v knihovně.');
    const duplicate=[...document.querySelectorAll('.exercise-row')].find(row=>row.querySelector('.exercise-pattern').value===exercise.pattern&&row.querySelector('.exercise-name').value.trim().toLocaleLowerCase('cs-CZ')===exercise.name.toLocaleLowerCase('cs-CZ'));
    if(duplicate){duplicate.querySelector('.exercise-name').focus();notify(originalOlda?'Cvik už je v tréninku přidaný.':'Cvik už je přidaný. Uprav u něj počet sérií.');return;}
    const recent=lastExerciseUse(state.entries,exercise,{beforeDate:$('#entry-date').value,excludeEntryId:editingEntryId});
    addExercise({...exercise,sets:originalOlda?0:Math.min(50,recent?.sets||3)});
    $('#workout-exercises').lastElementChild?.scrollIntoView({block:'nearest',behavior:'smooth'});
    return;
  }
  if(name==='favorite-exercise')await persist(current=>{
    const favorites=current.settings.favoriteExercises||[];
    const settings={...current.settings,favoriteExercises:favorites.includes(id)?favorites.filter(value=>value!==id):[...favorites,id]};
    return {...current,settings:{...settings,...librarySettings(settings)}};
  });
  if(name==='save-custom-exercise') {
    const name=$('#custom-exercise-name').value.trim(),pattern=$('#custom-exercise-pattern').value;
    if(!name)throw new Error('Pojmenuj vlastní cvik.');
    const id=`custom-${crypto.randomUUID()}`;
    await persist(current=>{
      const settings={...current.settings,customExercises:[...(current.settings.customExercises||[]),{id,name,pattern}],favoriteExercises:[...(current.settings.favoriteExercises||[]),id]};
      return {...current,settings:{...settings,...librarySettings(settings)}};
    });
    $('#custom-exercise-name').value='';exerciseFilter='favorites';exerciseQuery='';$('#exercise-search').value='';notify('Vlastní cvik je uložený v oblíbených.');
  }
  if(name==='delete-custom-exercise')await persist(current=>({...current,settings:{...current.settings,customExercises:(current.settings.customExercises||[]).filter(exercise=>exercise.id!==id),favoriteExercises:(current.settings.favoriteExercises||[]).filter(value=>value!==id)}}));
  renderExerciseLibrary();
}

function download(content,name,mime) {
  const url=URL.createObjectURL(new Blob([content],{type:mime}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

const blobDataUrl = blob => new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Fotografii se nepodařilo přečíst.'));reader.readAsDataURL(blob);});

async function backup() {
  if(demo) {notify('Pro zálohu přepni do vlastního deníku.');return;}
  const snapshot=await loadState();
  if(!snapshot) throw new Error('Deník se nepodařilo načíst pro zálohu.');
  if(snapshot.entries.length>10000) throw new Error('Tato verze podporuje zálohu nejvýše 10 000 záznamů.');
  const photos={};
  for(const entry of snapshot.entries) if(entry.photoId) {const blob=await getPhoto(entry.photoId);if(!blob) throw new Error('Jedna fotografie chybí. Úplnou zálohu se nepodařilo vytvořit.');photos[entry.photoId]=await blobDataUrl(blob);}
  const content=JSON.stringify({app:'moje-tempo',version:1,exportedAt:new Date().toISOString(),entries:snapshot.entries,settings:snapshot.settings,photos},null,2);
  if(new Blob([content]).size>MAX_BACKUP_BYTES) throw new Error('Záloha přesahuje limit 64 MB této verze. Soubor nebyl vytvořen; záznamy zůstávají uložené.');
  download(content,`moje-tempo-zaloha-${localDate()}.json`,'application/json');
  notify('Záloha obsahuje záznamy i fotografie.');
}

async function compressPhoto(file) {
  if(!file||file.size===0) return null;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024) throw new Error('Vyber JPG, PNG nebo WebP do 10 MB.');
  const bitmap=await createImageBitmap(file);
  try {
    if(bitmap.width*bitmap.height>50000000) throw new Error('Fotografie je příliš velká. Použij menší obrázek.');
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Fotografii se nepodařilo uložit.')),'image/jpeg',0.82));
  } finally {bitmap.close();}
}

async function submitEntry(event) {
  event.preventDefault();
  const form=event.currentTarget;
  const values=Object.fromEntries(new FormData(form));
  values.together=coachingEnabled()?form.elements.together.checked:state.entries.find(entry=>entry.id===editingEntryId)?.together===true;
  values.durationUnknown=form.elements.durationUnknown.checked;
  if(values.durationUnknown)values.duration=0;
  values.energy=form.elements.energy.value===''?null:Number(form.elements.energy.value);
  values.values={};
  for(const field of document.querySelectorAll('[data-personal-value]'))if(field.value!==''){
    const definition=state.settings.personalFields.find(f=>f.id===field.dataset.personalValue);
    values.values[definition.id]=definition.type==='number'?Number(field.value):definition.type==='boolean'?field.value==='true':field.value;
  }
  if(['strength','home'].includes(values.type)) {
    const exercises=[...document.querySelectorAll('.exercise-row')].map(row=>{
      const name=row.querySelector('.exercise-name').value,pattern=row.querySelector('.exercise-pattern').value;
      const sets=Number(row.querySelector('.exercise-sets').value),reps=row.querySelector('.exercise-reps').value;
      const weight=row.querySelector('.exercise-weight').value;
      const result={pattern,name,sets,...(sets===0?{setsUnknown:true}:{}),...(reps!==''?{reps:Number(reps)}:{}),...(weight!==''?{weight:Number(weight)}:{})};
      if(name===row.dataset.originalName){
        if(row.dataset.exerciseId)result.exerciseId=row.dataset.exerciseId;
        if(row.dataset.repsPerSide&&2*Number(row.dataset.repsPerSide)===result.reps)result.repsPerSide=Number(row.dataset.repsPerSide);
      }
      return result;
    });
    const focus=$('#workout-focus').value;
    if(focus!=='unspecified'||exercises.length)values.workout={focus,splitName:$('#workout-split').value,exercises};
  }
  if(values.type==='mobility')values.mobilityExercises=[...new Set([...document.querySelectorAll('[data-mobility-id]:checked')].map(el=>el.dataset.mobilityId).concat($('#mobility-custom').value.split(/\r?\n/).map(name=>name.trim()).filter(Boolean).map(name=>'custom:'+name)))];
  const previous=editingEntryId?state.entries.find(entry=>entry.id===editingEntryId):null;
  if(previous?.datePrecision==='week'&&form.elements.weekOnly.checked){values.date=previous.date;values.datePrecision='week';}
  if($('#legacy-exercise-fields'))values.exerciseDetails=[...document.querySelectorAll('.legacy-exercise-row')].map(row=>({name:row.querySelector('[name="legacy-name"]').value,sets:Number(row.querySelector('[name="legacy-sets"]').value),reps:Number(row.querySelector('[name="legacy-reps"]').value),weight:Number(row.querySelector('[name="legacy-weight"]').value)}));
  if(previous?.photoId)values.photoId=previous.photoId;
  if(previous&&['strength','home'].includes(values.type)){
    for(const field of ['didMobility','didYtwl','by'])if(previous[field]!==undefined)values[field]=previous[field];
  }
  if($('#place-query').value.trim()||$('#place-latitude').value||$('#place-longitude').value) {
    if(!$('#place-latitude').value||!$('#place-longitude').value){$('#entry-error').textContent='Vyber místo z výsledků, použij polohu nebo doplň obě souřadnice. Samotný název do mapy nestačí.';return;}
    values.location={name:$('#place-query').value,latitude:Number($('#place-latitude').value),longitude:Number($('#place-longitude').value)};
  }
  if(['steps','moment','day'].includes(values.type)) values.duration=0;
  if(values.type==='moment') values.steps=0;
  if(values.photo?.size&&moduleOn('chronicle')) values.photoId='pending';
  const result=validateEntry(values);
  if(!result.valid) {$('#entry-error').textContent=result.errors.join(' ');return;}
  $('#save-entry').disabled=true;
  let photoId;
  try {
    const id=editingEntryId||crypto.randomUUID();
    const photo=moduleOn('chronicle')?await compressPhoto(values.photo):null;
    if(photo) {photoId=crypto.randomUUID();await savePhoto(photoId,photo);}
    const entry={...result.entry,id,createdAt:previous?.createdAt||new Date().toISOString()};
    delete entry.photoId;
    if(photoId) entry.photoId=photoId;
    else if(previous?.photoId)entry.photoId=previous.photoId;
    await persist(current=>{
      if(editingEntryId&&!current.entries.some(item=>item.id===editingEntryId))throw new Error('Zápis byl mezitím smazán.');
      let settings=current.settings;
      if(entry.type==='mobility'&&(settings.habits||[]).includes('mobility')&&!(settings.habitChecks||[]).some(check=>check.id===entry.date+':mobility'))settings={...settings,...toggleHabit(settings,'mobility',entry.date)};
      return {...current,settings,entries:editingEntryId?current.entries.map(item=>item.id===id?entry:item):[...current.entries,entry],onboardingComplete:true};
    });
    if(photoId&&previous?.photoId)await deletePhoto(previous.photoId).catch(()=>{});
    $('#entry-dialog').close();render();notify('Uloženo. Další malý krok se počítá.');
  } catch(error) {
    if(photoId) await deletePhoto(photoId).catch(()=>{});
    $('#entry-error').textContent=error.message||'Aktivitu se nepodařilo uložit.';
  } finally {$('#save-entry').disabled=false;}
}

async function removeEntry(id) {
  if(demo) {notify('Ukázková data neměníme. Začni vlastní deník.');return;}
  const entry=state.entries.find(item=>item.id===id);
  if(!entry||!confirm('Smazat tento záznam včetně jeho fotografie?')) return;
  await persist(current=>({...current,entries:current.entries.filter(item=>item.id!==id)}));
  if(entry.photoId) await deletePhoto(entry.photoId).catch(()=>{});
  render();notify('Záznam byl smazán.');
}

function validatedSettings(input) {
  const limits={weeklyMinutes:10080,weeklySessions:100,weeklyRecovery:100,dailySteps:200000};
  const output={...DEFAULT_SETTINGS,modules:[...DEFAULT_SETTINGS.modules]};
  if(input?.name!==undefined){if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>80)throw new Error('Jméno v deníku může mít 1 až 80 znaků.');output.name=input.name.trim();}
  Object.assign(output,strengthTargets(input));
  Object.assign(output,personalSettings(input),librarySettings(input),planningSettings(input),habitSettings(input),scheduleSettings(input));
  for(const [key,max] of Object.entries(limits)) {
    const value=Number(input?.[key]);
    if(!Number.isInteger(value)||value<1||value>max) throw new Error('Cíle musí být celá kladná čísla v povoleném rozsahu.');
    output[key]=value;
  }
  if(Array.isArray(input.modules)&&input.modules.every(id=>MODULES.some(module=>module.id===id))) output.modules=[...new Set(input.modules)];
  else throw new Error('Neplatné moduly v záloze.');
  return output;
}

function renderAccountStatus() {
  const account=getAccount();
  if(originalOlda){document.body.classList.toggle('olda-reader',account.readOnly);if(account.readOnly)document.body.classList.remove('olda-editing');$('#settings-nav').classList.toggle('hidden',account.readOnly||oldaMember());}
  $('#account-profile').dataset.signedIn=account.diary?'true':'false';
  $('#account-profile').textContent=account.user?account.user.login:originalOlda?'Osobní nástěnka':'Osobní deník · v tomto prohlížeči';
  // Syncing runs by itself (after every change, every 30 s, on focus and when back online).
  // The bar only speaks up when something needs attention; a manual retry appears only after a failure.
  const quiet=['Uloženo v účtu','Aktuální přehled','Načítám přehled…','Synchronizuji…','Čeká na odeslání','Čeká na synchronizaci','Místní deník'].includes(account.status);
  const offline=/^Offline/.test(account.status);
  const retry=!quiet&&!offline?`<button class="button ghost small" data-action="sync-account">Zkusit znovu</button>`:'';
  const showBar=account.user?!(originalOlda&&quiet):originalOlda&&account.readOnly&&!quiet;
  $('#account-status').innerHTML=showBar?`<div class="account-status${quiet?' is-quiet':''}"><span>${icon(account.readOnly?'eye':'shield')}<strong>${esc(account.status)}</strong></span>${retry}</div>`:'';
  if(account.user)$('#account-status').insertAdjacentHTML('beforeend',`<div class="diary-context"><span>${account.scope==='olda'?'Oldův deník · '+(account.diary?.mode==='coach'?'společný zápis s Michalem':'osobní účet'):'Tvůj osobní deník'}</span>${!originalOlda&&account.diaries.some(d=>d.id==='olda'&&d.mode==='coach')?`<a class="button ghost small" href="${account.scope?'./':'?denik=olda'}">${account.scope?'Můj deník':'Oldův deník'}</a>`:''}<button class="button ghost small" data-action="logout-account">Odhlásit</button></div>`);
  if(account.user&&recoveryAvailable)$('#account-status').insertAdjacentHTML('beforeend','<details class="diary-context"><summary>Místní záloha před obnovou</summary><button class="button ghost small" data-action="download-local-drafts">Stáhnout původní návrhy</button></details>');
}
async function refreshDiary() {
  state=(await loadState())||emptyDiary();
  demo=!originalOlda&&!state.onboardingComplete&&!state.entries.length;
  render();
}
function openAccount() {
  $('#account-form').reset();$('#account-error').textContent='';
  $('#account-form').classList.remove('hidden');$('#recovery-result').classList.add('hidden');
  setAuthMode('login');$('#account-dialog').showModal();
}
function setAuthMode(mode) {
  authMode=mode;
  const title=mode==='recover'?'Nastavit nové heslo':'Přihlásit se';
  $('#account-heading').textContent=title;$('#account-submit').textContent=title;
  $('#recovery-field').classList.toggle('hidden',mode!=='recover');
  $('#account-form [name="recoveryCode"]').required=mode==='recover';
  $('#account-form [name="password"]').autocomplete=mode==='login'?'current-password':'new-password';
  $('#auth-help').textContent=mode==='recover'?'Zadej e-mail, nové heslo a klíč, který sis uložil při registraci. Ostatní zařízení se odhlásí.':'Na dalším zařízení se přihlas stejným e-mailem a heslem.';
  document.querySelectorAll('[data-auth-mode]').forEach(button=>button.classList.toggle('active',button.dataset.authMode===mode));
}
function selectPlace(place) {
  placeSearchRevision++;
  $('#place-query').value=place.name;$('#place-latitude').value=place.latitude;$('#place-longitude').value=place.longitude;
  $('#place-results').replaceChildren();$('#place-status').textContent=`Místo vybráno: ${place.name}`;
}
async function findPlace() {
  const revision=++placeSearchRevision,query=$('#place-query').value;
  $('#place-status').textContent='Hledám místo…';
  try {
    const results=await searchPlaces(query);
    if(revision!==placeSearchRevision||!$('#entry-dialog').open)return;
    placeResults=results;
    $('#place-results').innerHTML=results.map((place,index)=>`<button type="button" class="place-result" data-place-result="${index}">${esc(place.name)}</button>`).join('');
    $('#place-status').textContent=results.length?'Vyber správné místo z výsledků.':'Místo se nepodařilo najít. Zkus přesnější název nebo souřadnice.';
  }catch(error){if(revision===placeSearchRevision)$('#place-status').textContent=error.message||'Vyhledávání míst není dostupné.';}
}
async function locatePlace() {
  if(!navigator.geolocation)throw new Error('Prohlížeč nepodporuje určení polohy.');
  const revision=++placeSearchRevision;
  $('#place-status').textContent='Čekám na povolení polohy…';
  const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(new Error('Polohu se nepodařilo získat. Povol ji v prohlížeči nebo zadej místo ručně.')),{enableHighAccuracy:true,timeout:15000,maximumAge:60000}));
  if(revision!==placeSearchRevision||!$('#entry-dialog').open)return;
  selectPlace({name:$('#place-query').value.trim()||'Moje místo',latitude:position.coords.latitude,longitude:position.coords.longitude});
}

async function importBackup(file) {
  if(!file) return;
  if(file.size>MAX_BACKUP_BYTES) throw new Error('Záloha je příliš velká. Limit je 64 MB.');
  const data=JSON.parse(await file.text());
  if(data.app!=='moje-tempo'||data.version!==1||!Array.isArray(data.entries)||data.entries.length>10000||!data.photos||typeof data.photos!=='object'||Array.isArray(data.photos)) throw new Error('Tento soubor není podporovaná záloha Moje tempo.');
  const settings=validatedSettings(data.settings);
  const imported=[];const photoBlobs=[];
  for(const input of data.entries) {
    const validation=validateEntry(input);
    if(!validation.valid) throw new Error('Záloha obsahuje neplatný záznam: '+validation.errors.join(' '));
    const entry={...validation.entry,id:crypto.randomUUID(),createdAt:typeof input.createdAt==='string'?input.createdAt:new Date().toISOString()};
    delete entry.photoId;
    if(input.photoId) {
      const encoded=data.photos[input.photoId];
      if(typeof encoded!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(encoded)) throw new Error('Záloha obsahuje chybějící nebo nepodporovanou fotografii.');
      const [header,base64]=encoded.split(',');
      const decoded=atob(base64);const bytes=Uint8Array.from(decoded,char=>char.charCodeAt(0));
      const raw=new Blob([bytes],{type:header.slice(5,header.indexOf(';'))});
      if(raw.size>10*1024*1024) throw new Error('Fotografie v záloze přesahuje 10 MB.');
      const bitmap=await createImageBitmap(raw);
      const pixels=bitmap.width*bitmap.height;bitmap.close();
      if(pixels>50000000) throw new Error('Fotografie v záloze je příliš velká.');
      const blob=raw;
      const photoId=crypto.randomUUID();entry.photoId=photoId;photoBlobs.push([photoId,blob]);
    }
    imported.push(entry);
  }
  if(!confirm(`Obnovit ${imported.length} záznamů ze zálohy? Současný vlastní deník bude nahrazen. Nejdříve si jej případně zazálohuj.`)) return;
  const saved=[];
  try {
    for(const [id,blob] of photoBlobs) {await savePhoto(id,blob);saved.push(id);}
    let previous=[];
    await persist(current=>{previous=current.entries;return {version:1,entries:imported,settings,onboardingComplete:true};});
    demo=false;
    for(const entry of previous) if(entry.photoId) await deletePhoto(entry.photoId).catch(()=>{});
  } catch(error) {for(const id of saved) await deletePhoto(id).catch(()=>{});throw error;}
  render();notify('Záloha byla obnovena včetně fotografií.');
}

async function action(name,element) {
  if(originalOlda?.actions?.[name]){await originalOlda.actions[name](element);return;}
  if(!originalOlda&&name.startsWith('program-')){await programAction(name,element);return;}
  if(originalOlda&&name==='olda-stats-tab'){oldaStatsTab=element.dataset.tab;render();return;}
  if(originalOlda&&name==='consistency-week'){routineReference=new Date(element.dataset.week+'T12:00:00');cardioDate='';location.hash='overview';if(currentView==='overview')render();return;}
  if(originalOlda&&['routine-prev','routine-next','routine-today'].includes(name)){
    cardioDate='';
    if(name==='routine-today')routineReference=new Date();
    else {routineReference=new Date(routineReference);routineReference.setDate(routineReference.getDate()+(name==='routine-prev'?-7:7));}
    render();return;
  }
  if(originalOlda&&name==='cardio-slot'){
    if(routineSaving)return;
    routineSaving=true;
    const answer=element.dataset.answer,date=element.closest('[data-cardio-row]')?.querySelector('select')?.value||'';
    element.closest('section')?.querySelectorAll('[data-action="cardio-slot"]').forEach(button=>button.disabled=true);
    try{
      await persist(current=>answerCardioSlot(current,element.dataset.cardioWeek,Number(element.dataset.cardioIndex),answer,date));
      notify(answer==='yes'?'Kardio je zapsané.':answer==='no'?'Zapsáno: tentokrát ne. Nic se tím nekazí.':'Můžeš odpovědět znovu.');
    }catch(error){notify(error.message,true);}
    finally{routineSaving=false;render();}
    return;
  }
  if(originalOlda&&name==='cardio-answer'){
    if(routineSaving)return;
    routineSaving=true;const panel=element.closest('.cardio-routine'),date=$('#cardio-date')?.value||'';
    panel?.querySelectorAll('button').forEach(button=>button.disabled=true);
    try{
      const completed=element.dataset.cardioComplete==='true';
      await persist(current=>answerCardio(current,element.dataset.cardioWeek,Number(element.dataset.cardioIndex),completed,date));
      render();notify(completed?'Kardio je zapsané. Počítá se zvlášť od posilování.':'Splnění kardia je zrušené.');
    }finally{routineSaving=false;if(panel?.isConnected)render();}
    return;
  }
  if(originalOlda&&name==='routine-answer'){
    if(routineSaving)return;
    routineSaving=true;
    const panel=element.closest('.training-routine');panel?.querySelectorAll('button').forEach(button=>button.disabled=true);
    try{
      await persist(current=>answerTraining(current,element.dataset.slotId,element.dataset.slotDate,element.dataset.answer));
      const slot=trainingRoutineWeek(state,element.dataset.slotDate).slots.find(s=>s.id===element.dataset.slotId);
      render();notify(element.dataset.answer==='yes'?`Splněno. ${slot.jointOrdinal?`Společný trénink #${slot.jointOrdinal}`:`Trénink #${slot.ordinal}`} je zapsaný.`:element.dataset.answer==='no'?(originalOlda?'Zapsáno: tentokrát ne. Nic se tím nekazí.':'Vynechání je uložené. Počet tréninků se nezvyšuje.'):'Odpověď je zrušená.');
    }finally{routineSaving=false;if(panel?.isConnected)render();}
    return;
  }
  if(name==='personal-plan-add'){$('#personal-plan-rows').insertAdjacentHTML('beforeend',personalPlanRow());return;}
  if(name==='personal-row-remove'){element.closest('.personal-plan-row').remove();return;}
  if(['plan-prev','plan-next','plan-today'].includes(name)){if(name==='plan-today')planReference=new Date();else{planReference=new Date(planReference);planReference.setDate(planReference.getDate()+(name==='plan-prev'?-7:7));}render();return;}
  if(name==='end-rest'){await persist(current=>({...current,settings:{...current.settings,...endRest(current.settings,element.dataset.restId)}}));render();notify('Plnění plánu a cílů je znovu aktivní.');return;}
  if(name==='remove-rest'){await persist(current=>({...current,settings:{...current.settings,restPeriods:(current.settings.restPeriods||[]).filter(period=>period.id!==element.dataset.restId)}}));render();return;}
  if(name==='accept-invitation'){
    element.disabled=true;
    try {await acceptInvitation(invitationCode);state=(await loadState())||emptyDiary();invitationCode='';invitationData=null;invitationRevision++;demo=false;history.replaceState(null,'','#chronicle');navigate('chronicle');notify('Milník je uložený ve tvé kronice.');}
    finally{if(element.isConnected)element.disabled=false;}
    return;
  }
  if(name==='toggle-habit'){
    await persist(current=>({...current,settings:{...current.settings,...toggleHabit(current.settings,element.dataset.habitId,element.dataset.habitDate||localDate())},onboardingComplete:true}));
    demo=false;habitsOpen=true;render();return;
  }
  if(await handlePlanAction(name,element,planCallbacks()))return;
  if(['select-exercise','favorite-exercise','save-custom-exercise','delete-custom-exercise'].includes(name)){await changeLibrary(name,element);return;}
  if(name==='quick-entry')await openEntry(null,{type:element.dataset.type,title:element.dataset.title});
  if(name==='yesterday-steps'){const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);await openEntry(null,{type:'steps',date:localDate(yesterday)});}
  if(name==='copy-account-id'){await navigator.clipboard.writeText(getAccount().user.id);notify('ID účtu je zkopírované.');}
  if(name==='load-admin')await showAdminOverview(Number(element.dataset.offset)||0);
  if(name==='install-app') await requestInstall();
  if(name==='update-app') acceptUpdate();
  if(name==='add') await openEntry();
  if(name==='edit')await openEntry(element.dataset.id);
  if(name==='add-exercise')addExercise();
  if(name==='remove-exercise')element.closest('.exercise-row').remove();
  if(name==='show-map') {const element=$('#places-map');element.classList.remove('hidden');showMap(element,visibleEntries());}
  if(name==='search-place')await findPlace();
  if(name==='locate-place')await locatePlace();
  if(name==='clear-place'){placeSearchRevision++;for(const id of ['place-query','place-latitude','place-longitude'])$('#'+id).value='';$('#place-results').replaceChildren();$('#place-status').textContent='';}
  if(name==='open-account')openAccount();
  if(name==='close-account')$('#account-dialog').close();
  if(name==='download-recovery')download($('#recovery-code').value,'moje-tempo-obnovovaci-klic.txt','text/plain');
  if(name==='sync-account'){await syncCloud();if(!$('#entry-dialog').open&&!settingsDirty&&!planDirty)await refreshDiary();}
  if(name==='recover-diary'){await loadServerVersion({backup:true});recoveryAvailable=true;storageReady=true;await refreshDiary();notify('Načteno z účtu. Původní místní návrh zůstal uložený v záloze.');}
  if(name==='download-local-drafts')download(JSON.stringify(await localRecoverySnapshots(),null,2),`itfit-mistni-navrhy-${localDate()}.json`,'application/json');
  if(name==='logout-account'){if(settingsDirty||planDirty)throw new Error('Nejdříve ulož rozepsané cíle.');await logout();syncChannel?.postMessage('account-changed');await refreshDiary();if(invitationCode){invitationData=await previewInvitation(invitationCode);if(currentView==='invite')render();}}
  if(name==='copy-local'&&confirm('Přidat kopii místního deníku do přihlášeného účtu? Původní deník zůstane na zařízení. Opakovaný převod vytvoří další kopie.')){await copyLocalToAccount();await refreshDiary();}
  if(name==='load-server'&&confirm('Nahradit neodeslané změny na tomto zařízení verzí z účtu? Nejdříve si stáhni celou zálohu.')){await loadServerVersion();await refreshDiary();}
  if(name==='close-entry') $('#entry-dialog').close();
  if(name==='start-own') await startOwn();
  if(name==='toggle-demo'&&!originalOlda) {if(demo) await startOwn();else {demo=true;demoEntries=createDemoEntries();render();}}
  if(name==='delete') await removeEntry(element.dataset.id);
  if(name==='csv') {download(exportCSV(visibleEntries()),`moje-tempo${demo?'-ukazka':''}-${localDate()}.csv`,'text/csv;charset=utf-8');notify('CSV je připravené ke stažení.');}
  if(name==='ics') {download(exportICS(visibleEntries()),`moje-tempo${demo?'-ukazka':''}.ics`,'text/calendar;charset=utf-8');notify('Soubor .ics můžeš importovat v nastavení Google Kalendáře.');}
  if(name==='backup') await backup();
  if(name==='import') {$('#import-file').value='';$('#import-file').click();}
}

if(originalOlda)window.addEventListener('olda-editing',()=>render());
// The personal client renders its own screens and writes through the same shared diary.
originalOlda?.connect?.({persist,syncCloud,compressPhoto,savePhoto,deletePhoto,render:()=>render(),notify,getState:()=>state,getAccount,openEntry:(id,preset)=>openEntry(id,preset),canWrite:()=>getAccount().diary?.mode==='coach'&&document.body.classList.contains('olda-editing')});
document.addEventListener('click',event=>{
  const oldPage=event.target.closest('[data-page]');if(originalOlda&&oldPage){location.hash=originalOlda.routes[oldPage.dataset.page]||'overview';return;}
  const exerciseFilterButton=event.target.closest('[data-exercise-filter]');if(exerciseFilterButton){exerciseFilter=exerciseFilterButton.dataset.exerciseFilter;renderExerciseLibrary();return;}
  const equipmentButton=event.target.closest('[data-exercise-equipment]');if(equipmentButton){exerciseEquipment=equipmentButton.dataset.exerciseEquipment;renderExerciseLibrary();return;}
  const period=event.target.closest('[data-strength-period]');if(period){strengthPeriod=period.dataset.strengthPeriod;render();return;}
  const mode=event.target.closest('[data-auth-mode]');if(mode){setAuthMode(mode.dataset.authMode);return;}
  const place=event.target.closest('[data-place-result]');if(place){selectPlace(placeResults[Number(place.dataset.placeResult)]);return;}
  const el=event.target.closest('[data-action],[data-view],[data-filter]');
  if(!el) return;
  if(el.dataset.action) action(el.dataset.action,el).catch(error=>{
    const message=error.message||'Akci se nepodařilo dokončit.';
    if($('#entry-dialog').open)$('#entry-error').textContent=message;
    else notify(message,true);
  });
  if(el.dataset.view) {location.hash=el.dataset.view;if(currentView===el.dataset.view)render();}
  if(el.dataset.filter) {activityFilter=el.dataset.filter;render();}
});
document.addEventListener('toggle',event=>{if(event.target.matches?.('.today-habits'))habitsOpen=event.target.open;},true);
window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
document.addEventListener('change',async event=>{
  if(originalOlda&&event.target.id==='consistency-month'){if(event.target.validity.valid&&event.target.value){consistencyMonth=event.target.value;render();}return;}
  if(originalOlda&&event.target.id==='cardio-date'){cardioDate=event.target.value;render();return;}
  const el=event.target;
  if(el.id==='habit-log-date'){habitJournalDate=el.value||localDate();if(habitJournalDate>localDate())habitJournalDate=localDate();render();return;}
  if(el.dataset.habit) {
    el.disabled=true;
    try {
      const checked=el.checked;
      await persist(current=>{const habits=checked?[...new Set([...(current.settings.habits||[]),el.dataset.habit])]:(current.settings.habits||[]).filter(id=>id!==el.dataset.habit);return {...current,settings:{...current.settings,...habitSettings({...current.settings,habits})},onboardingComplete:true};});
      demo=false;render();notify(checked?'Návyk zapnutý v přehledu Dnes.':'Návyk vypnutý. Historie zůstává uložená.');
    }catch(error){el.checked=!el.checked;el.disabled=false;notify(error.message,true);}
    return;
  }
  if(el.dataset.module) {
    el.disabled=true;
    try {
      const checked=el.checked;
      await persist(current=>{const modules=checked?[...new Set([...current.settings.modules,el.dataset.module])]:current.settings.modules.filter(id=>id!==el.dataset.module);return {...current,settings:{...current.settings,modules}};});activityFilter='all';render();notify(checked?'Modul zapnut.':'Modul vypnut. Záznamy zůstávají uložené.');
    } catch(error) {el.checked=!el.checked;el.disabled=false;notify(error.message,true);}
  }
});
document.addEventListener('submit',async event=>{
  if(originalOlda&&event.target.id==='cooperation-form'){
    event.preventDefault();const form=event.target,years=[...form.querySelectorAll('.cooperation-year-count')].map(input=>({year:Number(input.dataset.year),count:input.value===''?NaN:Number(input.value)}));
    try{await persist(current=>({...current,settings:{...current.settings,trainingHistory:normalizeTrainingHistory({...current.settings.trainingHistory,cooperation:{certainty:'estimated',source:form.elements.source.value,years}})}}));settingsDirty=false;render();notify('Přibližné roky spolupráce jsou uložené. Tréninkové zápisy se nezměnily.');}
    catch(error){form.querySelector('#cooperation-form-error').textContent=error.message;}return;
  }
  if(originalOlda&&event.target.id==='history-form'){
    event.preventDefault();const form=event.target,values=Object.fromEntries(new FormData(form));
    const years=[...form.querySelectorAll('.history-year-count')].map(input=>({year:Number(input.dataset.year),count:input.value===''?NaN:Number(input.value)}));
    try{await persist(current=>({...current,settings:{...current.settings,trainingHistory:normalizeTrainingHistory({...current.settings.trainingHistory,...values,years})}}));settingsDirty=false;render();notify('Historické součty jsou uložené. Jednotlivé zápisy se nezměnily.');}
    catch(error){form.querySelector('#history-form-error').textContent=error.message;}
    return;
  }
  if(event.target.matches('.custom-habit-editor')) {
    event.preventDefault();
    try {const values=Object.fromEntries(new FormData(event.target)),id=event.target.dataset.habitId;await persist(current=>{const archived=values.archived==='on',customHabits=current.settings.customHabits.map(h=>h.id===id?{...h,name:values.name,note:values.note,target:Number(values.target),archived}:h),habits=archived?current.settings.habits.filter(h=>h!==id):[...new Set([...current.settings.habits,id])];return {...current,settings:{...current.settings,...personalSettings({...current.settings,customHabits}),habits}};});render();notify('Návyk je uložený. Historie zůstala zachovaná.');}catch(error){notify(error.message,true);}return;
  }
  if(['personal-plan-form','custom-habit-form','personal-field-form'].includes(event.target.id)) {
    event.preventDefault();
    try {
      const values=Object.fromEntries(new FormData(event.target));
      await persist(current=>{
        const settings={...current.settings};
        if(event.target.id==='personal-plan-form')settings.personalPlan={...values,exercises:[...event.target.querySelectorAll('.personal-plan-row')].map(row=>({name:row.querySelector('[name="planName"]').value,dose:row.querySelector('[name="planDose"]').value,note:row.querySelector('[name="planNote"]').value}))};
        if(event.target.id==='custom-habit-form'){const habit={id:'custom-'+crypto.randomUUID(),name:values.name,note:values.note,target:Number(values.target),archived:false};settings.customHabits=[...(settings.customHabits||[]),habit];settings.habits=[...settings.habits,habit.id];}
        if(event.target.id==='personal-field-form')settings.personalFields=[...(settings.personalFields||[]),{id:'field-'+crypto.randomUUID(),...values}];
        return {...current,settings:{...settings,...personalSettings(settings)},onboardingComplete:true};
      });
      demo=false;planDirty=false;render();notify('Uloženo do společného deníku.');
    }catch(error){notify(error.message,true);}
    return;
  }
  if(event.target.id==='rest-form'){
    event.preventDefault();
    try {const values=Object.fromEntries(new FormData(event.target));const period={id:'pause-'+crypto.randomUUID(),...values};await persist(current=>({...current,settings:{...current.settings,...scheduleSettings({...current.settings,restPeriods:[...(current.settings.restPeriods||[]),period]})}}));settingsDirty=false;render();notify('Volnější režim je uložený. Zápisy ve statistikách zůstávají.');}catch(error){notify(error.message,true);}
    return;
  }
  if(['plan-form','rhythm-form'].includes(event.target.id)) {
    event.preventDefault();if(event.target.id==='rhythm-form')planDirty=true;
    try {if(await handlePlanSubmit(event,planCallbacks())===true)planDirty=false;}catch(error){notify(error.message,true);}
    return;
  }
  if(event.target.id!=='settings-form') return;
  event.preventDefault();
  try {
    const values=Object.fromEntries(new FormData(event.target));
    await persist(current=>({...current,settings:validatedSettings({...current.settings,...values})}));settingsDirty=false;render();notify('Tvoje cíle jsou uložené.');
  } catch(error) {notify(error.message,true);}
});
$('#entry-form').addEventListener('submit',submitEntry);
$('#entry-type').addEventListener('change',()=>{syncEntryFields();syncEntryDetails();});
$('#entry-form [name="together"]').addEventListener('change',syncEntryDetails);
$('#entry-form [name="durationUnknown"]').addEventListener('change',syncEntryFields);
$('#entry-form [name="weekOnly"]').addEventListener('change',event=>{$('#entry-date-field').classList.toggle('hidden',event.target.checked);$('#entry-date').required=!event.target.checked;});
$('#workout-focus').addEventListener('change',syncWorkoutFields);
$('#entry-date').addEventListener('change',renderExerciseLibrary);
document.addEventListener('click',event=>{
  const input=event.target.closest('.form-field')?.querySelector('input[type="date"]');
  if(!input||input.disabled||input.readOnly)return;
  try {if(typeof input.showPicker==='function')input.showPicker();else input.focus();}catch{input.focus();}
});
$('#exercise-search').addEventListener('input',event=>{exerciseQuery=event.target.value;renderExerciseLibrary();});
document.addEventListener('input',event=>{if(event.target.closest('#settings-form,#rest-form,#history-form,#cooperation-form'))settingsDirty=true;if(event.target.closest('#plan-form,#rhythm-form'))planDirty=true;});
document.addEventListener('input',event=>{
  if(!event.target.matches('.cooperation-year-count'))return;
  const form=event.target.closest('form'),counts=[...form.querySelectorAll('.cooperation-year-count')].map(input=>input.value===''?NaN:Number(input.value)),sum=counts.reduce((a,b)=>a+b,0),total=state.settings.trainingHistory.total;
  form.querySelector('#cooperation-sum').textContent=(Number.isFinite(sum)?sum:'—')+' / '+total;
  form.querySelector('button[type="submit"]').disabled=sum!==total||counts.some(n=>!Number.isSafeInteger(n)||n<0);
});
document.addEventListener('input',event=>{
  if(!event.target.matches('.history-year-count'))return;
  const form=event.target.closest('form'),counts=[...form.querySelectorAll('.history-year-count')].map(input=>input.value===''?NaN:Number(input.value)),sum=counts.reduce((a,b)=>a+b,0),total=state.settings.trainingHistory.total;
  form.querySelector('#history-sum').textContent=(Number.isFinite(sum)?sum:'—')+' / '+total;
  form.querySelector('button[type="submit"]').disabled=sum!==total||counts.some(n=>!Number.isSafeInteger(n)||n<0);
});
$('#place-query').addEventListener('input',()=>{placeSearchRevision++;$('#place-results').replaceChildren();$('#place-status').textContent='';$('#place-latitude').value='';$('#place-longitude').value='';});
$('#account-form').addEventListener('submit',async event=>{
  event.preventDefault();$('#account-submit').disabled=true;$('#account-error').textContent='';
  try {
    const result=await authenticate(authMode,Object.fromEntries(new FormData(event.currentTarget)));
    $('#account-form').reset();
    settingsDirty=false;planDirty=false;
    syncChannel?.postMessage('account-changed');
    await refreshDiary();
    if(invitationCode){invitationData=await previewInvitation(invitationCode);if(currentView==='invite')render();}
    if(result.recoveryCode){$('#recovery-code').value=result.recoveryCode;$('#account-form').classList.add('hidden');$('#recovery-result').classList.remove('hidden');}
    else $('#account-dialog').close();
  }catch(error){$('#account-error').textContent=error.message;}
  finally{$('#account-submit').disabled=false;}
});
$('#import-file').addEventListener('change',event=>importBackup(event.target.files[0]).catch(error=>notify(error.message||'Zálohu se nepodařilo obnovit.',true)));
$('#entry-photo').addEventListener('change',event=>{
  if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  const file=event.target.files[0];
  if(!file) {$('#photo-preview').classList.add('hidden');return;}
  if(file.size>10*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)) {event.target.value='';$('#photo-preview').classList.add('hidden');$('#entry-error').textContent='Vyber JPG, PNG nebo WebP do 10 MB.';return;}
  photoPreviewUrl=URL.createObjectURL(file);$('#photo-preview').src=photoPreviewUrl;$('#photo-preview').classList.remove('hidden');$('#photo-label').textContent=file.name;$('#entry-error').textContent='';
});
$('#mood-options').innerHTML=['Náročné','Slabší','Dobré','Skvělé','Výborné'].map((label,index)=>`<label class="mood-option"><input type="radio" name="mood" value="${index+1}"/><span>${['◔','◑','◕','●','✦'][index]}</span><small>${label}</small></label>`).join('');

if(syncChannel) syncChannel.onmessage=async(event)=>{
  try {
    if(event.data==='account-changed'){location.reload();return;}
    const saved=await loadState();
    if(saved&&!settingsDirty&&!planDirty&&!$('#entry-dialog').open) {state={...saved,settings:validatedSettings(saved.settings)};render();}
  } catch(error) {notify(error.message,true);}
};

// Updates must remain available even when an older cached diary cannot be opened.
initializePWA({notify});
try {
  await initializeAccount();
  const saved=await loadState();
  storageReady=true;
  recoveryAvailable=(await localRecoverySnapshots()).length>0;
  if(saved) {
    const settings=validatedSettings(saved.settings);
    if(!Array.isArray(saved.entries)||saved.entries.some(entry=>!validateEntry(entry).valid||typeof entry.id!=='string')) throw new Error('Uložený deník má neplatný formát. Původní data nebyla přepsána.');
    state={...saved,settings};
  }
  demo=!originalOlda&&!state.onboardingComplete&&state.entries.length===0;
  demoEntries=createDemoEntries();
  navigate(location.hash.slice(1));

} catch(error) {
  storageReady=false;
  $('#view-content').innerHTML=`<section class="panel diary-recovery" role="alert"><h1>Deník se nepodařilo otevřít.</h1><p>${esc(error.message||'Povol ukládání dat v prohlížeči a obnov stránku.')}</p><p>Původní data zůstala zachovaná. Nejdříve zkus načíst aktuální verzi aplikace.</p>${originalOlda?'<a class="button primary" href="/obnovit">Bezpečně načíst novou verzi</a>':''}${getAccount().user&&getAccount().diary?'<button class="button secondary" data-action="recover-diary">Načíst účet a zálohovat místní návrh</button>':''}</section>`;
}

onAccountChange(async account=>{
    renderAccountStatus();
    if(originalOlda&&!account.diary&&!document.body.classList.contains('olda-locked')){
      document.querySelectorAll('dialog[open]:not(#account-dialog)').forEach(dialog=>dialog.close());
      state=emptyDiary();render();return;
    }
    if(originalOlda?.allowView?.(currentView,account)===false){render();return;}
    if(account.status==='Uloženo v účtu'&&!settingsDirty&&!planDirty&&!document.querySelector('dialog[open]')) {
      const saved=await loadState();if(saved&&(!same(saved,state)||renderedAccountRole!==account.user?.role)){state={...saved,settings:validatedSettings(saved.settings)};render();syncChannel?.postMessage('changed');}
    }
  });

// Refresh day-dependent routines when an installed app stays open overnight.
function refreshCalendarDay(){if(storageReady&&renderedDate!==localDate()&&!settingsDirty&&!planDirty&&!document.querySelector('dialog[open]'))render();}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCalendarDay();});
setInterval(refreshCalendarDay,60000);
