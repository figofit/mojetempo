/** Framework-free activity journal rules. Dates are local calendar dates. */
import {validMobilityExercises,mobilityExerciseNames} from './mobility-catalog.mjs';
import {activeRest} from './schedule-rules.mjs';
import {PERSONAL_DEFAULTS,personalEntry} from './personal.mjs';
export const ACTIVITY_TYPES = Object.freeze([
  { id: 'strength', label: 'Posilovna', icon: 'dumbbell', category: 'movement', color: '#487766', unit: 'min' },
  { id: 'cycling', label: 'Kolo', icon: 'bike', category: 'movement', color: '#90a96b', unit: 'min' },
  { id: 'walking', label: 'Chůze', icon: 'footprints', category: 'movement', color: '#c0a16c', unit: 'min' },
  { id: 'hiking', label: 'Výšlap / turistika', icon: 'mountain', category: 'movement', color: '#638b60', unit: 'min' },
  { id: 'cardio', label: 'Kardio', icon: 'heart', category: 'movement', color: '#bf806b', unit: 'min' },
  { id: 'home', label: 'Domácí trénink', icon: 'home', category: 'movement', color: '#7296a3', unit: 'min' },
  { id: 'tennis', label: 'Tenis', icon: 'heart', category: 'movement', color: '#b6c66d', unit: 'min' },
  { id: 'boxing', label: 'Box', icon: 'dumbbell', category: 'movement', color: '#c38c68', unit: 'min' },
  { id: 'sport', label: 'Další sport', icon: 'heart', category: 'movement', color: '#869fb9', unit: 'min' },
  { id: 'sauna', label: 'Sauna', icon: 'flame', category: 'recovery', color: '#d5ac74', unit: 'min' },
  { id: 'wellness', label: 'Wellness', icon: 'sparkles', category: 'recovery', color: '#a7a0ba', unit: 'min' },
  { id: 'mobility', label: 'Mobilita / protažení', icon: 'sparkles', category: 'recovery', color: '#82a991', unit: 'min' },
  { id: 'recovery', label: 'Regenerace', icon: 'moon', category: 'recovery', color: '#899ca3', unit: 'min' },
  { id: 'steps', label: 'Kroky', icon: 'footprints', category: 'steps', color: '#6388b6', unit: 'kroků' },
  { id: 'moment', label: 'Moment do kroniky', icon: 'image', category: 'chronicle', color: '#ab886d', unit: '' },
  { id: 'day', label: 'Denní zápis / energie', icon: 'calendar', category: 'chronicle', color: '#82a991', unit: '' },
]);

export const MODULES = Object.freeze([
  { id: 'movement', label: 'Pohyb', description: 'Tréninky, kolo, chůze, výšlapy a aktivní minuty.' },
  { id: 'recovery', label: 'Regenerace', description: 'Mobilita, protažení, sauna, wellness a prostor pro odpočinek.' },
  { id: 'steps', label: 'Kroky', description: 'Denní kroky a pravidelnost v průběhu týdne.' },
  { id: 'chronicle', label: 'Kronika', description: 'Fotky, poznámky a momenty na tvé cestě.' },
]);

export const WORKOUT_FOCUSES = Object.freeze([
  {id:'unspecified',label:'Bez určení'}, {id:'fullbody',label:'Celé tělo / full body'},
  {id:'upper',label:'Vršek těla'}, {id:'lower',label:'Spodek těla'},
  {id:'push',label:'Push – tlaky'}, {id:'pull',label:'Pull – tahy'},
  {id:'legs',label:'Legs – nohy'}, {id:'custom',label:'Vlastní split'},
]);
export const MOVEMENT_PATTERNS = Object.freeze([
  {id:'squat',label:'Dřep / pohyb přes kolena',short:'Dřep',group:'squat'},
  {id:'hinge',label:'Hinge / pohyb přes kyčle',short:'Hinge',group:'hinge'},
  {id:'horizontal_push',label:'Vodorovný tlak – např. bench, klik',short:'Tlak vodorovně',group:'push'},
  {id:'horizontal_pull',label:'Vodorovný tah – např. přítahy',short:'Tah vodorovně',group:'pull'},
  {id:'vertical_push',label:'Svislý tlak – nad hlavu',short:'Tlak svisle',group:'push'},
  {id:'vertical_pull',label:'Svislý tah – např. shyb, kladka',short:'Tah svisle',group:'pull'},
  {id:'core',label:'Střed těla / stabilizace',short:'Střed těla',group:'core'},
  {id:'carry',label:'Nošení / carry',short:'Nošení',group:'carry'},
  {id:'other',label:'Jiný / izolovaný cvik',short:'Ostatní',group:'other'},
]);

// Additional equipment and grip variants from the ITFIT Síla catalogue (December 2026).
// Keep the public IDs. Map finer-grained patterns to the groups supported by this diary.
const strengthVariants=[
  ['wall-sit','Wall sit · výdrž u zdi','squat','bw','Nohy'],
  ['horizontal-leg-press','Leg press vodorovný','squat','machine','Nohy'],
  ['single-leg-press','Leg press jednou nohou','squat','machine','Nohy'],
  ['pendulum-squat','Kyvadlový dřep','squat','machine','Nohy'],
  ['belt-squat','Belt squat','squat','machine','Nohy'],
  ['v-squat','V-squat','squat','machine','Nohy'],
  ['smith-squat','Dřep na multipressu','squat','machine','Nohy'],
  ['sissy-machine','Sissy dřep s oporou','squat','machine','Nohy'],
  ['hip-thrust-machine','Hip thrust na stroji','hinge','machine','Hýždě'],
  ['reverse-hyperextension','Obrácená hyperextenze (Reverse hypers)','hinge','machine','Hýždě'],
  ['cable-pull-through','Pull-through na spodní kladce','hinge','machine','Hýždě'],
  ['smith-rdl','Rumunský mrtvý tah na multipressu','hinge','machine','Hýždě'],
  ['lying-leg-curl','Zakopávání vleže','other','machine','Nohy'],
  ['seated-leg-curl','Zakopávání vsedě','other','machine','Nohy'],
  ['standing-leg-curl','Zakopávání ve stoje jednonož','other','machine','Nohy'],
  ['single-leg-extension','Předkopávání jednonož','other','machine','Nohy'],
  ['standing-calf','Výpony ve stoje na stroji','other','machine','Nohy'],
  ['seated-calf','Výpony vsedě na stroji','other','machine','Nohy'],
  ['calf-press','Výpony na leg pressu','other','machine','Nohy'],
  ['adduction','Addukce kyčlí na stroji','other','machine','Nohy'],
  ['glute-kickback','Zanožování na stroji','other','machine','Hýždě'],
  ['cable-kickback','Zanožování na spodní kladce','other','machine','Hýždě'],
  ['incline-machine','Tlaky na prsa šikmo na stroji','horizontal_push','machine','Hrudník'],
  ['decline-machine','Tlaky na prsa šikmo dolů na stroji','horizontal_push','machine','Hrudník'],
  ['iso-chest-press','Jednoruční tlak na pákovém stroji','horizontal_push','machine','Hrudník'],
  ['smith-bench','Bench press na multipressu','horizontal_push','machine','Hrudník'],
  ['incline-smith','Šikmý bench na multipressu','horizontal_push','machine','Hrudník'],
  ['pec-deck','Peck deck','other','machine','Hrudník'],
  ['low-cable-fly','Rozpažky na spodních kladkách','other','machine','Hrudník'],
  ['machine-dip','Tlaky dolů na stroji','horizontal_push','machine','Paže'],
  ['assisted-dip','Dipy s dopomocí na stroji','horizontal_push','machine','Hrudník'],
  ['t-bar-supported','T-bar přítahy s oporou','horizontal_pull','machine','Záda'],
  ['high-row-machine','Vysoké přítahy na pákovém stroji','horizontal_pull','machine','Záda'],
  ['low-row-machine','Spodní přítahy na pákovém stroji','horizontal_pull','machine','Záda'],
  ['one-cable-row','Přítah spodní kladky jednoruč','horizontal_pull','machine','Záda'],
  ['neutral-pulldown','Stahování horní kladky neutrálně','vertical_pull','machine','Záda'],
  ['one-pulldown','Stahování horní kladky jednoruč','vertical_pull','machine','Záda'],
  ['straight-pulldown','Stahování kladky nataženými pažemi','vertical_pull','machine','Záda'],
  ['pullover-machine','Pullover na stroji','vertical_pull','machine','Záda'],
  ['reverse-pec-deck','Obrácený peck deck','horizontal_pull','machine','Ramena'],
  ['lateral-machine','Upažování na stroji','other','machine','Ramena'],
  ['lateral-cable','Upažování na kladce','other','machine','Ramena'],
  ['smith-shoulder','Tlak nad hlavu na multipressu','vertical_push','machine','Ramena'],
  ['preacher-machine','Bicepsový zdvih na Scottově stroji','other','machine','Paže'],
  ['cable-curl','Bicepsový zdvih na spodní kladce','other','machine','Paže'],
  ['rope-hammer','Kladivový zdvih s lanem na kladce','other','machine','Paže'],
  ['overhead-cable-triceps','Tricepsová extenze nad hlavou na kladce','other','machine','Paže'],
  ['machine-crunch','Zkracovačky na stroji','core','machine','Střed těla'],
  ['rotary-torso','Rotace trupu na stroji','core','machine','Střed těla'],
  ['cable-woodchop','Diagonální tah na kladce','core','machine','Střed těla'],
  ['incline-db','Tlaky s jednoručkami na šikmé lavici','horizontal_push','free','Hrudník'],
  ['chin-up','Shyb podhmatem','vertical_pull','bw','Záda'],
  ['neutral-pull-up','Shyb neutrálním úchopem','vertical_pull','bw','Záda'],
  ['incline-bench','Bench press na šikmé lavici','horizontal_push','barbell','Hrudník'],
  ['trap-bar','Mrtvý tah s trap barem','hinge','barbell','Nohy'],
  ['db-lateral','Upažování s jednoručkami','other','free','Ramena'],
  ['hammer-curl','Kladivový zdvih s jednoručkami','other','free','Paže'],
  ['db-snatch','Trh s jednoručkou','hinge','free','Celé tělo'],
  ['landmine-row','Přítahy osy v rohu','horizontal_pull','barbell','Záda'],
  ['landmine-rdl','Rumunský tah s osou v rohu','hinge','barbell','Hýždě'],
  ['single-leg-rdl','Rumunský tah jednonož','hinge','free','Hýždě'],
  ['sled-push','Tlačení saní','other','sled','Celé tělo'],
  ['sled-pull','Tažení saní','other','sled','Celé tělo'],
  ['kb-around-body','Kettlebell kolem těla','core','free','Střed těla'],
  ['side-bend','Úklon se zátěží','core','free','Střed těla'],
  ['kb-halo','Kettlebell halo · kolem hlavy','core','free','Ramena'],
].map(([id,name,pattern,equipment,part])=>({id,name,pattern,equipment:[equipment],part,extended:true,strengthVariant:true}));

/** Each exercise has one primary pattern, so adding it never doubles its volume. */
export const EXERCISE_CATALOG = Object.freeze([
  {id:'goblet-squat',name:'Goblet dřep',pattern:'squat',equipment:['free']},
  {id:'back-squat',name:'Dřep s osou',pattern:'squat',equipment:['barbell']},
  {id:'bulgarian-squat',name:'Bulharský dřep',pattern:'squat',equipment:['bw','free']},
  {id:'reverse-lunge',name:'Výpad vzad',pattern:'squat',equipment:['bw','free']},
  {id:'leg-press',name:'Leg press',pattern:'squat',equipment:['machine']},
  {id:'romanian-deadlift',name:'Rumunský mrtvý tah',pattern:'hinge',equipment:['barbell','free']},
  {id:'deadlift',name:'Mrtvý tah',pattern:'hinge',equipment:['barbell']},
  {id:'hip-thrust',name:'Hip thrust',pattern:'hinge',equipment:['bw','barbell']},
  {id:'bench-press',name:'Bench press',pattern:'horizontal_push',equipment:['barbell']},
  {id:'dumbbell-press',name:'Tlaky s jednoručkami vleže',pattern:'horizontal_push',equipment:['free']},
  {id:'push-up',name:'Klik',pattern:'horizontal_push',equipment:['bw']},
  {id:'dumbbell-row',name:'Přítah jednoručky',pattern:'horizontal_pull',equipment:['free']},
  {id:'cable-row',name:'Přítah kladky vsedě',pattern:'horizontal_pull',equipment:['machine']},
  {id:'chest-supported-row',name:'Přítahy s oporou hrudníku',pattern:'horizontal_pull',equipment:['free','machine']},
  {id:'overhead-press',name:'Tlaky nad hlavu',pattern:'vertical_push',equipment:['free','barbell']},
  {id:'pull-up',name:'Shyb',pattern:'vertical_pull',equipment:['bw']},
  {id:'lat-pulldown',name:'Stahování horní kladky',pattern:'vertical_pull',equipment:['machine']},
  {id:'plank',name:'Plank',pattern:'core',equipment:['bw']},
  {id:'dead-bug',name:'Dead bug',pattern:'core',equipment:['bw']},
  {id:'pallof-press',name:'Pallof press',pattern:'core',equipment:['band','machine']},
  {id:'side-plank',name:'Boční plank',pattern:'core',equipment:['bw']},
  {id:'farmer-carry',name:'Farmářská chůze',pattern:'carry',equipment:['free']},
  {id:'biceps-curl',name:'Bicepsový zdvih',pattern:'other',equipment:['free','machine']},
  {id:'triceps-extension',name:'Tricepsová extenze',pattern:'other',equipment:['free','machine']},
  {id:'squat-bodyweight',name:'Dřep – vlastní váha',pattern:'squat',equipment:['bw'],extended:true},
  {id:'front-squat',name:'Čelní dřep',pattern:'squat',equipment:['barbell'],extended:true},
  {id:'landmine-squat',name:'Landmine dřep',pattern:'squat',equipment:['barbell'],extended:true},
  {id:'split-squat',name:'Split squat',pattern:'squat',equipment:['bw','free'],extended:true},
  {id:'forward-lunge',name:'Výpad vpřed',pattern:'squat',equipment:['bw','free'],extended:true},
  {id:'step-up',name:'Step-up',pattern:'squat',equipment:['bw','free'],extended:true},
  {id:'cossack-squat',name:'Cossack dřep',pattern:'squat',equipment:['bw','free'],extended:true},
  {id:'thruster',name:'Thruster',pattern:'squat',equipment:['free','barbell'],extended:true},
  {id:'glute-bridge',name:'Hip raise / glute bridge',pattern:'hinge',equipment:['bw'],extended:true},
  {id:'kettlebell-swing',name:'Kettlebell swing',pattern:'hinge',equipment:['free'],extended:true},
  {id:'sumo-deadlift',name:'Sumo mrtvý tah',pattern:'hinge',equipment:['barbell'],extended:true},
  {id:'kettlebell-clean',name:'Přemístění (clean)',pattern:'hinge',equipment:['free','barbell'],extended:true},
  {id:'floor-press',name:'Floor press',pattern:'horizontal_push',equipment:['free','barbell','band'],extended:true},
  {id:'dips',name:'Dipy',pattern:'horizontal_push',equipment:['bw'],extended:true},
  {id:'landmine-press',name:'Landmine tlak',pattern:'vertical_push',equipment:['barbell'],extended:true},
  {id:'plate-overhead',name:'Kotouč nad hlavu',pattern:'vertical_push',equipment:['free'],extended:true},
  {id:'band-overhead-press',name:'Tlak nad hlavu s expandérem',pattern:'vertical_push',equipment:['band'],extended:true},
  {id:'barbell-row',name:'Přítahy v předklonu',pattern:'horizontal_pull',equipment:['barbell','free','band'],extended:true},
  {id:'band-row',name:'Veslování s expandérem',pattern:'horizontal_pull',equipment:['band'],extended:true},
  {id:'inverted-row',name:'Inverted rows',pattern:'horizontal_pull',equipment:['bw'],extended:true},
  {id:'face-pull',name:'Facepull',pattern:'horizontal_pull',equipment:['band','machine'],extended:true},
  {id:'band-pull-apart',name:'Rozpažky s expandérem',pattern:'horizontal_pull',equipment:['band'],extended:true},
  {id:'pullover',name:'Pullover',pattern:'vertical_pull',equipment:['free','barbell','band'],extended:true},
  {id:'band-pulldown',name:'Stahování expandéru nataženýma rukama',pattern:'vertical_pull',equipment:['band'],extended:true},
  {id:'dead-hang',name:'Vis na hrazdě',pattern:'vertical_pull',equipment:['bw'],extended:true},
  {id:'bird-dog',name:'Bird dog',pattern:'core',equipment:['bw'],extended:true},
  {id:'crunch',name:'Zkracovačky',pattern:'core',equipment:['bw'],extended:true},
  {id:'crucifix-crunch',name:'Křížové zkracovačky',pattern:'core',equipment:['bw'],extended:true},
  {id:'bear-crawl',name:'Bear crawl',pattern:'core',equipment:['bw'],extended:true},
  {id:'ab-wheel',name:'Kolečko (ab wheel)',pattern:'core',equipment:['free'],extended:true},
  {id:'woodchop',name:'Woodchop s expandérem',pattern:'core',equipment:['band'],extended:true},
  {id:'landmine-rotation',name:'Landmine rotace',pattern:'core',equipment:['barbell'],extended:true},
  {id:'turkish-get-up',name:'Turkish get-up',pattern:'core',equipment:['free'],extended:true},
  {id:'suitcase-carry',name:'Suitcase carry',pattern:'carry',equipment:['free'],extended:true},
  {id:'upright-row',name:'Přítahy vzhůru',pattern:'other',equipment:['free','barbell','band'],extended:true},
  {id:'hack-squat',name:'Hack dřep',pattern:'squat',equipment:['machine'],extended:true},
  {id:'back-extension',name:'Hyperextenze',pattern:'hinge',equipment:['machine'],extended:true},
  {id:'chest-press',name:'Chest press (stroj)',pattern:'horizontal_push',equipment:['machine'],extended:true},
  {id:'cable-fly',name:'Rozpažky na kladce / peck deck',pattern:'other',equipment:['machine'],extended:true},
  {id:'shoulder-press-machine',name:'Tlaky na ramena (stroj)',pattern:'vertical_push',equipment:['machine'],extended:true},
  {id:'seated-row-machine',name:'Veslování na stroji',pattern:'horizontal_pull',equipment:['machine'],extended:true},
  {id:'assisted-pull-up',name:'Shyby s dopomocí (stroj)',pattern:'vertical_pull',equipment:['machine'],extended:true},
  {id:'cable-crunch',name:'Zkracovačky na kladce',pattern:'core',equipment:['machine'],extended:true},
  {id:'leg-extension',name:'Předkopávání',pattern:'other',equipment:['machine'],extended:true},
  {id:'leg-curl',name:'Zakopávání',pattern:'other',equipment:['machine'],extended:true},
  {id:'hip-abduction',name:'Abdukce (stroj)',pattern:'other',equipment:['machine'],extended:true},
  {id:'triceps-pushdown',name:'Stahování kladky na triceps',pattern:'other',equipment:['machine'],extended:true},
  ...strengthVariants,
].map(Object.freeze));

/** Strict shared validation for local backups and remote snapshots; old diaries default empty. */
export function librarySettings(input={}) {
  input=input&&typeof input==='object'?input:{};
  const custom=input.customExercises===undefined?[]:input.customExercises;
  const favorites=input.favoriteExercises===undefined?[]:input.favoriteExercises;
  if(!Array.isArray(custom)||custom.length>100)throw new Error('Knihovna může mít nejvýše 100 vlastních cviků.');
  const ids=new Set(EXERCISE_CATALOG.map(exercise=>exercise.id)),customExercises=[];
  for(const exercise of custom) {
    if(!exercise||typeof exercise!=='object'||typeof exercise.id!=='string'||!/^custom-[A-Za-z0-9-]{1,80}$/.test(exercise.id)||ids.has(exercise.id)||typeof exercise.name!=='string'||!exercise.name.trim()||exercise.name.trim().length>100||!MOVEMENT_PATTERNS.some(pattern=>pattern.id===exercise.pattern))throw new Error('Vlastní cvik potřebuje jedinečné ID, název do 100 znaků a platný pohybový vzor.');
    ids.add(exercise.id);customExercises.push({id:exercise.id,name:exercise.name.trim(),pattern:exercise.pattern});
  }
  if(!Array.isArray(favorites)||favorites.length>ids.size||favorites.some(id=>typeof id!=='string'||!ids.has(id))||new Set(favorites).size!==favorites.length)throw new Error('Oblíbené cviky musí odkazovat na jedinečné cviky z knihovny.');
  return {favoriteExercises:[...favorites],customExercises};
}

export function exerciseLibrary(settings={}) {
  return [...EXERCISE_CATALOG,...librarySettings(settings).customExercises];
}

/** Named UI filters operate on primary patterns; carry belongs with the core group. */
export function filterExercises(exercises,filter='all',favoriteIds=[]) {
  const favorites=new Set(favoriteIds);
  return exercises.filter(exercise=>filter==='all'||filter==='favorites'&&favorites.has(exercise.id)||filter==='lower'&&['squat','hinge'].includes(exercise.pattern)||filter==='upper'&&['horizontal_push','horizontal_pull','vertical_push','vertical_pull','other'].includes(exercise.pattern)||filter==='core'&&['core','carry'].includes(exercise.pattern));
}

/** Last actual working sets, excluding the entry being edited and later calendar dates. */
export function lastExerciseUse(entries=[],exercise,{beforeDate=localDate(),excludeEntryId}={}) {
  const normalize=name=>String(name||'').trim().toLocaleLowerCase('cs-CZ').replace(/\s+/g,' ');
  if(!exercise||!normalize(exercise.name)||!parseDate(beforeDate))return null;
  const eligible=(Array.isArray(entries)?entries:[]).filter(entry=>entry&&entry.id!==excludeEntryId&&['strength','home'].includes(entry.type)&&parseDate(entry.date)&&entry.date<=beforeDate).sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt||'').localeCompare(String(a.createdAt||''))||String(b.id).localeCompare(String(a.id)));
  for(const entry of eligible) {
    const recorded=entry.workout?.exercises?.filter(row=>row&&row.pattern===exercise.pattern&&normalize(row.name)===normalize(exercise.name)&&Number.isInteger(row.sets)&&row.sets>=1&&row.sets<=50)||[];
    if(recorded.length)return {date:entry.date,sets:recorded.reduce((total,row)=>total+row.sets,0),entryId:entry.id};
  }
  return null;
}

export function strengthTargets(input={}) {
  const output={};
  for(const key of ['strengthPullPerPush','strengthHingePerSquat']) {
    const value=input?.[key]===undefined?1:Number(input[key]);
    if(!Number.isFinite(value)||value<0.25||value>4||!Number.isInteger(value*4))throw new Error('Cílový poměr musí být od 0,25 do 4 v krocích po 0,25.');
    output[key]=value;
  }
  return output;
}

export const DEFAULT_SETTINGS = Object.freeze({
  ...PERSONAL_DEFAULTS,
  name: 'Moje tempo',
  modules: Object.freeze(MODULES.map((module) => module.id)),
  weeklyMinutes: 150,
  weeklySessions: 3,
  weeklyRecovery: 2,
  dailySteps: 8000,
  strengthPullPerPush: 1,
  strengthHingePerSquat: 1,
  favoriteExercises: Object.freeze([]),
  customExercises: Object.freeze([]),
  weeklyPlan: Object.freeze([]),
  planChecks: Object.freeze([]),
  habits: Object.freeze([]),
  habitChecks: Object.freeze([]),
  trainingSince: '',
  restPeriods: Object.freeze([]),
});

const typeById = new Map(ACTIVITY_TYPES.map((type) => [type.id, type]));
const weekdays = ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'];

export function localDate(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (!Number.isFinite(value.getTime())) throw new TypeError('Neplatné datum.');
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900 || year > 9999) return null;
  const date = new Date(year, month - 1, day, 12);
  return localDate(date) === value ? date : null;
}

function addDays(date, count) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

function numberOrZero(value) {
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : 0;
}

function optionalNumber(value, emptyValue = 0) {
  if (value === '' || value === undefined || value === null) return emptyValue;
  return typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `entry-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Returns errors as Czech messages, and a normalized whitelisted entry. */
export function validateEntry(input, today = localDate()) {
  input = input && typeof input === 'object' ? input : {};
  const errors = [];
  const independent = ['steps','moment','day'].includes(input.type)||input.durationUnknown===true;
  const duration = optionalNumber(input.duration, independent ? 0 : NaN);
  const steps = optionalNumber(input.steps);
  const distance = optionalNumber(input.distance);
  const elevation = optionalNumber(input.elevation);
  const mood = optionalNumber(input.mood, null);
  const title = String(input.title ?? '').trim();
  const note = String(input.note ?? '').trim();
  const date = String(input.date ?? '');

  if (!typeById.has(input.type)) errors.push('Vyber druh aktivity.');
  if (!parseDate(date)) errors.push('Zadej platné datum.');
  else if (date > today) errors.push('Deník je pro dokončené aktivity. Datum nemůže být v budoucnosti.');
  if(input.datePrecision==='week'&&(!['cardio','cycling','tennis','boxing'].includes(input.type)||input.together===true||parseDate(date)?.getDay()!==1))errors.push('Týdenní potvrzení samostatného kardia potřebuje pondělní začátek týdne.');
  if (!Number.isInteger(duration) || duration < (independent ? 0 : 1) || duration > 1440) errors.push(independent ? 'Délka zápisu musí být celé číslo od 0 do 1 440 minut.' : 'Délka aktivity musí být 1 až 1 440 celých minut.');
  if(input.durationUnknown===true&&duration!==0)errors.push('Neznámý čas ponech bez minut.');
  if (!Number.isInteger(steps) || steps < 0 || steps > 200000) errors.push('Kroky musí být celé číslo od 0 do 200 000.');
  if (!Number.isFinite(distance) || distance < 0 || distance > 2000) errors.push('Vzdálenost musí být od 0 do 2 000 km.');
  if (!Number.isInteger(elevation) || elevation < 0 || elevation > 20000) errors.push('Převýšení musí být celé číslo od 0 do 20 000 metrů.');
  if (input.type === 'steps' && (!Number.isInteger(steps) || steps <= 0)) errors.push('Pro zápis kroků zadej kladný počet kroků.');
  if (mood !== null && (!Number.isInteger(mood) || mood < 1 || mood > 5)) errors.push('Nálada musí být na stupnici 1 až 5.');
  if (title.length > 160) errors.push('Název může mít nejvýše 160 znaků.');
  if (note.length > 4000) errors.push('Poznámka může mít nejvýše 4 000 znaků.');
  if (input.type === 'moment' && !title && !note && !(typeof input.photoId === 'string' && input.photoId.trim())) errors.push('Moment do kroniky potřebuje název, poznámku nebo fotografii.');
  let location;
  if (input.location != null) {
    const place=input.location;
    if (!place || typeof place.name !== 'string' || !place.name.trim() || place.name.length > 200 || typeof place.latitude !== 'number' || !Number.isFinite(place.latitude) || Math.abs(place.latitude)>90 || typeof place.longitude !== 'number' || !Number.isFinite(place.longitude) || Math.abs(place.longitude)>180) errors.push('Místo potřebuje název a platné souřadnice.');
    else location={name:place.name.trim(),latitude:place.latitude,longitude:place.longitude};
  }
  let workout;
  let mobilityExercises;
  if(input.mobilityExercises!==undefined) {
    if(input.type!=='mobility'||!validMobilityExercises(input.mobilityExercises))errors.push('Cviky mobility patří k mobilitě. Vyber nejvýše 50 různých cviků; vlastní názvy mohou mít do 100 znaků.');
    else mobilityExercises=[...input.mobilityExercises];
  }
  if(input.workout!=null) {
    const w=input.workout;
    if(!['strength','home'].includes(input.type)||!w||typeof w!=='object'||!WORKOUT_FOCUSES.some(f=>f.id===w.focus)||!Array.isArray(w.exercises)||w.exercises.length>80) errors.push('Silový trénink potřebuje platné zaměření a nejvýše 80 cviků.');
    else {
      const splitName=typeof w.splitName==='string'?w.splitName.trim():'';
      if(splitName.length>80||w.focus==='custom'&&!splitName)errors.push('Vlastní split pojmenuj nejvýše 80 znaky.');
      const exercises=[];
      for(const exercise of w.exercises) {
        if(!exercise||!MOVEMENT_PATTERNS.some(p=>p.id===exercise.pattern)||!Number.isInteger(exercise.sets)||exercise.sets<(exercise.setsUnknown===true?0:1)||exercise.sets>100||exercise.name!=null&&typeof exercise.name!=='string'||typeof exercise.name==='string'&&exercise.name.trim().length>120) {errors.push('U každého cviku vyber pohybový vzor, počet pracovních sérií a název do 120 znaků.');continue;}
        const detail={pattern:exercise.pattern,sets:exercise.sets,name:(exercise.name||'').trim()};
        if(exercise.setsUnknown===true)detail.setsUnknown=true;
        for(const [key,max] of [['reps',10000],['weight',1500]])if(exercise[key]!==undefined&&exercise[key]!==null){const n=Number(exercise[key]);if(!Number.isFinite(n)||n<0||n>max||key==='reps'&&!Number.isInteger(n))errors.push('Neplatné opakování nebo zátěž.');else detail[key]=n;}
        if(exercise.unit==='sec')detail.unit='sec';
        if(exercise.exerciseId!==undefined){
          if(typeof exercise.exerciseId!=='string'||!EXERCISE_CATALOG.some(x=>x.id===exercise.exerciseId)&&!/^custom-[A-Za-z0-9-]{1,80}$/.test(exercise.exerciseId))errors.push('Neplatný cvik z knihovny.');
          else detail.exerciseId=exercise.exerciseId;
        }
        // Reps are always the total. The optional split is for display, never another set.
        if(exercise.repsPerSide!==undefined){
          const n=exercise.repsPerSide;
          if(!Number.isInteger(n)||n<1||2*n!==detail.reps)errors.push('Opakování levou a pravou musí dát dohromady zapsaný počet.');
          else detail.repsPerSide=n;
        }
        exercises.push(detail);
      }
      workout={focus:w.focus,splitName:w.focus==='custom'?splitName:'',exercises};
    }
  }

  const entry = {
    id: typeof input.id === 'string' && input.id ? input.id : makeId(),
    type: input.type,
    date,
    duration,
    steps,
    distance,
    elevation,
    mood,
    title,
    note,
    createdAt: typeof input.createdAt === 'string' && input.createdAt ? input.createdAt : new Date().toISOString(),
  };
  if (typeof input.photoId === 'string' && input.photoId) entry.photoId = input.photoId;
  if (location) entry.location = location;
  if (workout) entry.workout = workout;
  if (mobilityExercises) entry.mobilityExercises = mobilityExercises;
  Object.assign(entry,personalEntry(input,errors));
  return { valid: errors.length === 0, errors, entry };
}

/** Report recorded working sets, never infer exercises from a split label or minutes. */
export function computeStrengthStats(entries=[],settings=DEFAULT_SETTINGS,date=new Date(),period='week') {
  const today=localDate(date),current=parseDate(today);
  const start=localDate(addDays(current,period==='28days'?-27:-((current.getDay()+6)%7)));
  const sessions=entries.filter(entry=>entry&&parseDate(entry.date)&&entry.date>=start&&entry.date<=today&&(entry.type==='strength'||entry.type==='home'&&entry.workout));
  const patterns=MOVEMENT_PATTERNS.map(pattern=>({...pattern,sets:0}));
  const byId=new Map(patterns.map(pattern=>[pattern.id,pattern]));
  let detailedSessions=0;
  const focuses=new Map();
  for(const entry of sessions) {
    const workout=entry.workout;
    if(workout) {
      const focus=WORKOUT_FOCUSES.find(f=>f.id===workout.focus);
      if(focus){const label=workout.focus==='custom'?workout.splitName||focus.label:focus.label;focuses.set(label,(focuses.get(label)||0)+1);}
    }
    let detailed=false;
    for(const exercise of workout?.exercises||[]) {
      const pattern=byId.get(exercise.pattern);
      if(pattern&&Number.isInteger(exercise.sets)&&exercise.sets>=1&&exercise.sets<=100){pattern.sets+=exercise.sets;detailed=true;}
    }
    if(detailed)detailedSessions++;
  }
  const groups=Object.fromEntries(['squat','hinge','push','pull','core','carry','other'].map(group=>[group,patterns.filter(p=>p.group===group).reduce((sum,p)=>sum+p.sets,0)]));
  const targets=strengthTargets(settings);
  const ratio=(numerator,denominator,target)=>({numerator,denominator,target,value:denominator?numerator/denominator:null,status:!numerator&&!denominator?'empty':!denominator?'high':numerator/denominator<target*0.8?'low':numerator/denominator>target*1.2?'high':'within'});
  return {start,end:today,sessions:sessions.length,detailedSessions,unknownSessions:sessions.length-detailedSessions,patterns,groups,totalSets:patterns.reduce((sum,p)=>sum+p.sets,0),focuses:[...focuses].map(([label,count])=>({label,count})),pullPush:ratio(groups.pull,groups.push,targets.strengthPullPerPush),hingeSquat:ratio(groups.hinge,groups.squat,targets.strengthHingePerSquat)};
}

/** Each named exercise counts once per session, independently of recorded sets. */
export function computeExerciseFrequency(entries=[],date=new Date(),period='all') {
  const normalize=name=>name.trim().toLocaleLowerCase('cs-CZ').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const end=localDate(date),current=parseDate(end);
  const start=period==='all'?'':localDate(addDays(current,period==='28days'?-27:-((current.getDay()+6)%7)));
  const sessions=entries.filter(entry=>entry&&parseDate(entry.date)&&entry.datePrecision!=='week'&&entry.date>=start&&entry.date<=end&&isTraining(entry));
  const patterns=MOVEMENT_PATTERNS.map(pattern=>({...pattern,count:0})),byPattern=new Map(patterns.map(p=>[p.id,p])),exercises=new Map();
  let detailedSessions=0;
  for(const entry of sessions){
    const seen=new Set();
    for(const exercise of entry.workout?.exercises||[]){
      const pattern=byPattern.get(exercise.pattern);if(!pattern)continue;
      const name=exercise.name?.trim()||pattern.short,key=exercise.pattern+':'+normalize(name);
      if(seen.has(key))continue;seen.add(key);pattern.count++;
      const row=exercises.get(key)||{name,pattern:pattern.id,count:0,lastDate:entry.date};row.count++;if(entry.date>row.lastDate)row.lastDate=entry.date;exercises.set(key,row);
    }
    if(seen.size)detailedSessions++;
  }
  const groups=Object.fromEntries(['hinge','squat','pull','push','core','carry','other'].map(group=>[group,patterns.filter(p=>p.group===group).reduce((n,p)=>n+p.count,0)]));
  return {start,end,sessions:sessions.length,detailedSessions,patterns,groups,exercises:[...exercises.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'cs'))};
}

/**
 * Stats use the selected date's local Monday–Sunday week and calendar month.
 * Movement minutes and sessions exclude recovery; steps sum all log entries.
 * daysActive counts distinct movement days in that week. typeBreakdown is weekly.
 */
export function computeStats(entries = [], settings = DEFAULT_SETTINGS, date = new Date()) {
  const today = localDate(date);
  const current = parseDate(today);
  const monday = addDays(current, -((current.getDay() + 6) % 7));
  const sunday = localDate(addDays(monday, 6));
  const mondayKey = localDate(monday);
  const validEntries = Array.isArray(entries) ? entries.filter((entry) => entry && typeById.has(entry.type) && parseDate(entry.date)) : [];
  const weekEntries = validEntries.filter((entry) => entry.date >= mondayKey && entry.date <= sunday);
  const movement = weekEntries.filter((entry) => typeById.get(entry.type).category === 'movement');
  const recovery = weekEntries.filter((entry) => typeById.get(entry.type).category === 'recovery');
  const weekMinutes = movement.reduce((total, entry) => total + numberOrZero(entry.duration), 0);
  const weekSteps = weekEntries.reduce((total, entry) => total + numberOrZero(entry.steps), 0);

  function summarizeDay(day) {
    const dayEntries = validEntries.filter((entry) => entry.date === day&&entry.datePrecision!=='week');
    return {
      date: day,
      minutes: dayEntries.filter((entry) => typeById.get(entry.type).category === 'movement').reduce((total, entry) => total + numberOrZero(entry.duration), 0),
      recoveryMinutes: dayEntries.filter((entry) => typeById.get(entry.type).category === 'recovery').reduce((total, entry) => total + numberOrZero(entry.duration), 0),
      steps: dayEntries.reduce((total, entry) => total + numberOrZero(entry.steps), 0),
      hasActivity: dayEntries.length > 0,
    };
  }

  const daysInMonth = new Date(current.getFullYear(), current.getMonth() + 1, 0, 12).getDate();
  const weeklyTarget = Number(settings?.weeklyMinutes) > 0 ? Number(settings.weeklyMinutes) : DEFAULT_SETTINGS.weeklyMinutes;
  return {
    weekMinutes,
    weekSessions: movement.length,
    weekRecovery: recovery.length,
    todaySteps: validEntries.filter((entry) => entry.date === today&&entry.datePrecision!=='week').reduce((total, entry) => total + numberOrZero(entry.steps), 0),
    weekSteps,
    weekHikes: movement.filter(entry => entry.type === 'hiking').length,
    weekDistance: movement.reduce((total, entry) => total + numberOrZero(entry.distance), 0),
    weekElevation: movement.reduce((total, entry) => total + numberOrZero(entry.elevation), 0),
    weekGoalPercent: Math.round((weekMinutes / weeklyTarget) * 100),
    daysActive: new Set(movement.filter(entry=>entry.datePrecision!=='week').map((entry) => entry.date)).size,
    weekDaily: Array.from({ length: 7 }, (_, index) => ({ ...summarizeDay(localDate(addDays(monday, index))), label: weekdays[index] })),
    monthDays: Array.from({ length: daysInMonth }, (_, index) => summarizeDay(localDate(new Date(current.getFullYear(), current.getMonth(), index + 1, 12)))),
    typeBreakdown: ACTIVITY_TYPES.map((type) => {
      const matching = weekEntries.filter((entry) => entry.type === type.id);
      return { id: type.id, label: type.label, color: type.color, minutes: matching.reduce((total, entry) => total + numberOrZero(entry.duration), 0), count: matching.length };
    }),
    recentEntries: [...validEntries].sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')) || String(b.id ?? '').localeCompare(String(a.id ?? ''))),
  };
}

/** A training is a gym or home workout; walks, sport and recovery remain separate activities. */
export const isTraining = entry => ['strength','home'].includes(entry?.type);
export const isJointTraining = entry => entry?.together===true&&(ACTIVITY_TYPES.some(type=>type.id===entry.type&&type.category==='movement')||entry.type==='mobility');
export const isCardio = entry => ['cardio','cycling','tennis','boxing'].includes(entry?.type);
export function entryDateRange(entry) {
  const first=parseDate(entry.date);
  return {start:entry.date,end:entry.datePrecision==='week'&&first?localDate(addDays(first,6)):entry.date,weekly:entry.datePrecision==='week'};
}

/** Continue a confirmed joint-workout number without inventing dated historical records. */
export function jointTrainingHistory(entries=[],settings={},date=new Date()) {
  const today=localDate(date);
  const records=(Array.isArray(entries)?entries:[]).filter(e=>isJointTraining(e)&&parseDate(e.date)&&e.date<=today).sort((a,b)=>a.date.localeCompare(b.date)||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id)));
  const anchor=settings.jointTrainingAnchor,index=anchor?records.findIndex(e=>e.id===anchor.entryId):-1;
  const anchored=index>=0&&Number.isSafeInteger(anchor.number)&&anchor.number>=index+1&&anchor.number<=1000000;
  const offset=anchored?anchor.number-index-1:0;
  return {anchored,needsAnchor:!!anchor&&!anchored,count:offset+records.length,recorded:records.length,ordinals:new Map(records.map((e,i)=>[e.id,offset+i+1]))};
}

/** Calendar windows include today and never average over time before recorded history. */
export function computeTrainingStats(entries = [], settings = {}, date = new Date()) {
  const today=localDate(date),current=parseDate(today);
  const training=(Array.isArray(entries)?entries:[]).filter(entry=>isTraining(entry)&&parseDate(entry.date)&&entry.date<=today);
  const first=training.map(entry=>entry.date).sort()[0]||'';
  const configured=parseDate(settings.trainingSince)&&settings.trainingSince<=today?settings.trainingSince:'';
  const historyStart=[first,configured].filter(Boolean).sort()[0]||'';
  const ordinal=key=>{const [year,month,day]=key.split('-').map(Number);return Date.UTC(year,month-1,day)/86400000;};
  const periods=[1,6,12].map(months=>{
    const boundary=new Date(current.getFullYear(),current.getMonth()-months,1,12);
    boundary.setDate(Math.min(current.getDate(),new Date(boundary.getFullYear(),boundary.getMonth()+1,0).getDate()));
    const windowStart=localDate(addDays(boundary,1));
    const start=historyStart?(historyStart>windowStart?historyStart:windowStart):'';
    const selected=training.filter(entry=>entry.date>=windowStart);
    const days=start?ordinal(today)-ordinal(start)+1:0;
    return {months,start,end:today,windowStart,days,count:selected.length,together:selected.filter(entry=>entry.together===true).length,weeklyAverage:days>=7?selected.length*7/days:null};
  });
  return {total:training.length,together:training.filter(entry=>entry.together===true).length,historyStart,periods};
}

/** Large chronicle cards are explicit moments or photos. Routine records stay compact. */
export function chronicleGroups(entries = []) {
  const featured=[],routine=[];
  for(const entry of entries)(entry.type==='moment'||entry.photoId?featured:routine).push(entry);
  return {featured,routine};
}

/** Transparent rule-based reflections, not medical or AI-generated advice. */
export function generateInsights(entries = [], settings = DEFAULT_SETTINGS, date = new Date()) {
  const stats = computeStats(entries, settings, date);
  if (!entries.length) return ['Začni jedním zápisem. Přehled se postupně přizpůsobí tomu, co skutečně děláš.'];
  const insights = [];
  if(activeRest(settings,localDate(date)))return ['Plnění plánu a cílů má teď pauzu. Skutečné zápisy zůstávají ve všech přehledech.',`Tento týden máš zapsáno ${stats.weekMinutes} minut pohybu a ${stats.weekRecovery} regeneračních aktivit.`];
  if (!stats.weekDaily.some((day) => day.hasActivity)) {
    insights.push('Tento týden zatím nemáš žádný zápis. I krátká procházka nebo chvíle odpočinku se počítá.');
  } else if (settings?.modules?.includes('movement') && stats.weekGoalPercent >= 100) {
    insights.push(`Týdenní cíl pohybu máš splněný na ${stats.weekGoalPercent} %. Dopřej si prostor také pro odpočinek.`);
  } else if (settings?.modules?.includes('movement')) {
    const target = Number(settings?.weeklyMinutes) > 0 ? Number(settings.weeklyMinutes) : DEFAULT_SETTINGS.weeklyMinutes;
    insights.push(`Do tvého cíle zbývá ${Math.max(0, target - stats.weekMinutes)} minut pohybu. Rozděl si je podle svých možností.`);
  } else if (settings?.modules?.includes('steps') && stats.weekSteps > 0) {
    insights.push(`Tento týden máš zaznamenáno ${stats.weekSteps.toLocaleString('cs-CZ')} kroků. Zápisy postupně vytvářejí přehled tvé pravidelnosti.`);
  } else {
    insights.push('I drobné momenty mají v deníku své místo. V kronice se k nim můžeš kdykoliv vrátit.');
  }
  if (stats.weekSessions > 0 && stats.weekRecovery === 0 && settings?.modules?.includes('recovery')) {
    insights.push('Pohyb už v deníku máš, regeneraci zatím ne. Můžeš si poznamenat i lehké protažení nebo odpočinek.');
  } else if (stats.weekRecovery > 0) {
    insights.push(`Tento týden máš ${stats.weekRecovery} ${stats.weekRecovery === 1 ? 'zápis regenerace' : stats.weekRecovery < 5 ? 'zápisy regenerace' : 'zápisů regenerace'}. I odpočinek má v přehledu své místo.`);
  }
  if (stats.daysActive >= 3) insights.push(`Pohyb sis zaznamenal v ${stats.daysActive} dnech tohoto týdne. V přehledu tak vidíš svou pravidelnost.`);
  return insights.slice(0, 3);
}

function csvCell(value) {
  let text = String(value ?? '');
  // Spreadsheet applications may execute formulas even after CSV quote escaping.
  if (/^[\s\u0000-\u001f]*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function exportCSV(entries = []) {
  const rows = [['Datum', 'Aktivita', 'Název', 'Minuty', 'Kroky', 'Nálada', 'Poznámka', 'Vzdálenost (km)', 'Převýšení (m)', 'Místo', 'Zeměpisná šířka', 'Zeměpisná délka', 'Zaměření tréninku', 'Cviky a pracovní série', 'Cviky mobility']];
  for (const entry of entries) rows.push([entry.datePrecision==='week'?'Týden '+entry.date+' – '+entryDateRange(entry).end:entry.date, typeById.get(entry.type)?.label ?? entry.type, entry.title, entry.duration, entry.steps ?? 0, entry.mood ?? '', entry.note, entry.distance ?? 0, entry.elevation ?? 0, entry.location?.name ?? '', entry.location?.latitude ?? '', entry.location?.longitude ?? '',workoutLabel(entry.workout),workoutExercises(entry.workout),mobilityExerciseNames(entry.mobilityExercises||[]).join(', ')]);
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`;
}

export function workoutLabel(workout) {
  if(!workout)return '';
  return workout.focus==='custom'?workout.splitName:WORKOUT_FOCUSES.find(focus=>focus.id===workout.focus)?.label||'';
}
function workoutExercises(workout) {
  return (workout?.exercises||[]).map(exercise=>`${exercise.name||MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern)?.short||'Cvik'} (${MOVEMENT_PATTERNS.find(pattern=>pattern.id===exercise.pattern)?.short||'ostatní'}): ${exercise.sets} sérií`).join('\n');
}

function icalEscape(value) {
  return String(value ?? '').replaceAll('\\', '\\\\').replace(/\r\n|\r|\n/g, '\\n').replaceAll(';', '\\;').replaceAll(',', '\\,');
}

function foldICalLine(line) {
  const lines = [];
  let current = '';
  let length = 0;
  const encoder = new TextEncoder();
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (length + size > 75) {
      lines.push(current);
      current = ' ';
      length = 1;
    }
    current += character;
    length += size;
  }
  lines.push(current);
  return lines.join('\r\n');
}

/** Downloadable all-day calendar events, importable into Google Calendar. */
export function exportICS(entries = []) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moje tempo//Osobni denik//CS', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Moje tempo'];
  for (const entry of entries) {
    const day = parseDate(entry.date);
    if (!day||entry.datePrecision==='week') continue;
    const description = [numberOrZero(entry.duration) > 0 ? `${numberOrZero(entry.duration)} minut` : '', entry.steps ? `${entry.steps} kroků` : '', entry.distance ? `${entry.distance} km` : '', entry.elevation ? `Nastoupáno ${entry.elevation} m` : '', workoutLabel(entry.workout),workoutExercises(entry.workout),mobilityExerciseNames(entry.mobilityExercises||[]).join(', '),entry.note].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${encodeURIComponent(String(entry.id || `${entry.date}-${entry.type}`))}@mojetempo.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${entry.date.replaceAll('-', '')}`,
      `DTEND;VALUE=DATE:${localDate(addDays(day, 1)).replaceAll('-', '')}`,
      `SUMMARY:${icalEscape(entry.title || typeById.get(entry.type)?.label || 'Aktivita')}`,
      `DESCRIPTION:${icalEscape(description)}`,
      ...(entry.location?[`LOCATION:${icalEscape(entry.location.name)}`,`GEO:${entry.location.latitude};${entry.location.longitude}`]:[]),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(foldICalLine).join('\r\n')}\r\n`;
}

/** Isolated sample entries. Callers must clearly label demo mode and never merge it into a real diary. */
export function createDemoEntries(date = new Date()) {
  const today = parseDate(localDate(date));
  const samples = [
    { days: 0, type: 'strength', duration: 55, steps: 2400, mood: 4, title: 'Čas pro sebe', note: 'Klidný trénink celého těla. Dobrý pocit po poslední sérii.' },
    { days: 0, type: 'steps', duration: 0, steps: 3200, mood: 4, title: 'Mezi schůzkami', note: 'Další kroky během dne mimo zaznamenaný trénink.' },
    { days: 1, type: 'cycling', duration: 45, steps: 0, mood: 5, title: 'Na chvíli vypnout', note: 'Podvečerní jízda podél řeky. Vlastní tempo, čistá hlava.' },
    { days: 1, type: 'sauna', duration: 25, steps: 0, mood: 5, title: 'Teplo a klid', note: 'Po pohybu chvíle regenerace.' },
    { days: 2, type: 'walking', duration: 35, steps: 6200, distance: 3.8, mood: 4, title: 'Delší cestou domů', note: 'Místo tramvaje procházka parkem.', location:{name:'Stromovka, Praha',latitude:50.105,longitude:14.417} },
    { days: 3, type: 'home', duration: 25, steps: 1800, mood: 3, title: 'I málo je něco', note: 'Krátký domácí trénink mezi pracovními úkoly.' },
    { days: 4, type: 'recovery', duration: 20, steps: 0, mood: 4, title: 'Zpomalit', note: 'Lehké protažení a večer bez spěchu.' },
    { days: 5, type: 'hiking', duration: 120, steps: 12500, distance: 8.5, elevation: 420, mood: 5, title: 'Víkend venku', note: 'Ukázkový výšlap: čerstvý vzduch a nový výhled.', location:{name:'Praděd',latitude:50.083,longitude:17.231} },
    { days: 5, type: 'moment', duration: 0, steps: 0, mood: 5, title: 'Výhled, který zůstal v hlavě', note: 'Ne všechno potřebuje stopky. Někdy si chceš uchovat jen moment.' },
    { days: 6, type: 'strength', duration: 50, steps: 2100, mood: 4, title: 'Další malý krok', note: 'Technika a soustředění.' },
    { days: 8, type: 'cycling', duration: 65, steps: 0, mood: 5, title: 'Za město', note: 'Ukázkový záznam výletu.' },
    { days: 10, type: 'wellness', duration: 60, steps: 0, mood: 5, title: 'Volnější den', note: 'Ukázkový záznam odpočinku.' },
    { days: 12, type: 'cardio', duration: 30, steps: 3800, mood: 4, title: 'Pravidelně po svém', note: 'Ukázkový záznam pohybu.' },
    { days: 15, type: 'walking', duration: 40, steps: 7000, mood: 4, title: 'První zápis', note: 'Ukázková data slouží jen k prohlédnutí přehledu.' },
  ];
  return samples.map(({ days, ...entry }, index) => ({ ...entry,...(entry.type==='strength'?{workout:{focus:days===0?'fullbody':'upper',splitName:'',exercises:(days===0?['squat','hinge','horizontal_push','horizontal_pull']:['horizontal_push','horizontal_pull']).map(pattern=>({pattern,name:'',sets:3}))}}:{}), id: `demo-${index}`, date: localDate(addDays(today, -days)), createdAt: addDays(today, -days).toISOString() }));
}
