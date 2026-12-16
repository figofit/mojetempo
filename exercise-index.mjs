/** Lookup for the personal training diary. Search may suggest a variant. Only an
 * exact, unambiguous alias or a stored catalogue ID can join performance history. */
import {EXERCISE_CATALOG,MOVEMENT_PATTERNS} from './domain.mjs';

export const fold=value=>String(value??'').toLocaleLowerCase('cs-CZ').normalize('NFD')
  .replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const names={'pull-up':'Shyb nadhmatem','cable-fly':'Rozpažky na protisměrných kladkách'};
const synonyms={
  'dumbbell-row':['Přítahy v předklonu s jednoručkou','Přítahy v předklonu jednoruč','Přítah v předklonu jednoruč',
    'Přítahy v předklonu jednoručkou','Přítah v předklonu s jednoručkou','Přítah v předklonu jednoručkou',
    'Přítahy jednoruč','Přítah jednoruč','Přítahy jednoručkou','Přítah jednoručkou','Přítahy jednoručky',
    'Přítahy s jednoručkou','Přítah s jednoručkou','Přítahy v předklonu jednoručka','Přítahy v předklonu s JČ',
    'Přítahy jednoruč v předklonu','Přítah jednoručky v předklonu','DB row','One arm dumbbell row','One arm row'],
  'barbell-row':['Přítahy s velkou činkou','Přítahy v předklonu s velkou činkou','Přítahy velké činky v předklonu','Přítahy s osou v předklonu','Přítahy v předklonu s osou','Bent over barbell row'],
  'cable-row':['Veslování na spodní kladce','Přítahy spodní kladky vsedě','Seated cable row'],
  'kettlebell-swing':['Swing','KB swing','Kettlebell swing obouruč'],
  'deadlift':['Klasický mrtvý tah','Klasický deadlift','DL'],
  'romanian-deadlift':['RDL','Rumunský tah','Rumunský deadlift'],
  'bench-press':['Benchpress','Bench','Benč','Bench press s osou'],
  'dumbbell-press':['Tlaky s jednoručkami na rovné lavici','Dumbbell bench press','DB bench press'],
  'face-pull':['Face pull','Přítahy lana k obličeji'],
  'back-squat':['Zadní dřep','Dřep s činkou na zádech'],
  'bulgarian-squat':['Bulharské dřepy','Bulgarian split squat','Bulhary'],
  'goblet-squat':['Pohárový dřep'],'leg-press':['Legpress'],
  'pull-up':['Shyby','Shyby nadhmatem'],'chin-up':['Shyby podhmatem'],
  'lat-pulldown':['Stahování kladky na prsa','Stahování horní kladky na hrudník'],
  'push-up':['Kliky'],'overhead-press':['OHP','Tlak nad hlavou'],
  'db-lateral':['Upažování jednoručkami'],'plank':['Prkno'],'side-plank':['Boční prkno'],
  'pec-deck':['Peck deck','Butterfly'],'back-extension':['Hyperextenze na lavici'],
  'incline-db':['Šikmé tlaky s jednoručkami'],'farmer-carry':['Farmářská procházka','Farmers walk'],
  'triceps-pushdown':['Tricepsová kladka'],'wall-sit':['Wall sit','Sed u zdi']
};
const hints={
  'dumbbell-row':'záda jednoručka jednoručky jednoručkou přítah v předklonu o lavičku jednoruční veslování jednoručkami JČ',
  'barbell-row':'velká činka osou obouruč veslování předklonu',
  'cable-row':'přitahování kladka veslo low row','one-cable-row':'přítahy kladka jednou rukou',
  'bench-press':'benč prsa hrudník tlaky velká činka','chest-press':'prsní tlaky prsa',
  'dumbbell-press':'tlaky na prsa jednoručky','lat-pulldown':'záda kladka lat pulldown široký',
  'back-squat':'činka dřepy záda','goblet-squat':'dřepy kettlebell','bulgarian-squat':'výpady',
  'leg-curl':'zadní stehna hamstringy','leg-extension':'přední stehna kvadriceps',
  'face-pull':'zadní ramena','reverse-pec-deck':'zadní delty zadní ramena',
  'glute-bridge':'most mosty pánev','hip-thrust':'pánev zadek hýždě',
  'farmer-carry':'farmář','triceps-extension':'triceps francouzský tlak',
  'biceps-curl':'biceps zdvihy bicepsové','db-lateral':'upažování ramena rozpažky',
  'assisted-pull-up':'gravitron shyby','smith-squat':'smith machine',
  'cable-fly':'crossover prsa protisměrné kladky','dead-bug':'mrtvý brouk',
  'trap-bar':'hex bar deadlift','sled-push':'tlačení saně','sled-pull':'tahání saně',
  'chest-supported-row':'přítahy vleže lavice chest supported row','kb-halo':'kettlebell'
};
const body={squat:'Nohy',hinge:'Hýždě',horizontal_pull:'Záda',horizontal_push:'Hrudník',
  vertical_pull:'Záda',vertical_push:'Ramena',core:'Střed těla',carry:'Celé tělo',other:'Paže'};
const regions={
  'face-pull':'Ramena','band-pull-apart':'Ramena','upright-row':'Ramena',
  'leg-extension':'Nohy','leg-curl':'Nohy','hip-abduction':'Hýždě','cable-fly':'Hrudník',
  'thruster':'Celé tělo','turkish-get-up':'Celé tělo','kettlebell-clean':'Celé tělo'
};
const variants={'dumbbell-row':'v předklonu s jednoručkou','barbell-row':'s velkou činkou'};
const equipment={bw:'vlastní váha',machine:'stroj',barbell:'osa velká činka',free:'volná váha',band:'guma expandér',sled:'saně'};
const shortPattern=new Map(MOVEMENT_PATTERNS.map(p=>[p.id,p.short]));
const sideArms=new Set(['dumbbell-row','one-cable-row','one-pulldown','iso-chest-press','db-snatch']);
const sideLegs=new Set(['bulgarian-squat','reverse-lunge','forward-lunge','step-up','split-squat','single-leg-press',
  'single-leg-extension','standing-leg-curl','single-leg-rdl','cossack-squat','glute-kickback','cable-kickback']);
const timed=new Set(['plank','side-plank','dead-hang','wall-sit','suitcase-carry','farmer-carry','bear-crawl']);
export const timedExercise=name=>timed.has(lookupExercise(name)?.id);
export const legendPlace=value=>['legend','legend gym','gym legend','legendgym'].includes(fold(value));
export const parts=['Záda','Hrudník','Nohy','Hýždě','Ramena','Paže','Střed těla','Celé tělo'];

const byId=new Map(),byName=new Map();
for(const e of EXERCISE_CATALOG){
  const name=names[e.id]||e.name;
  const item={...e,name,key:fold(name),part:e.part||regions[e.id]||body[e.pattern]};
  byId.set(e.id,item);
  for(const label of [e.name,name,e.id,...(synonyms[e.id]||[])]){
    const key=fold(label);
    if(byName.has(key)&&byName.get(key)!==item)throw new Error('Dvojznačný název cviku: '+key);
    byName.set(key,item);
  }
}
export const lookupExercise=(name,id)=>byId.get(id)||byName.get(fold(name))||null;
export const exerciseKey=(name,id)=>lookupExercise(name,id)?.key||String(name||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ');
export function splitKind(name){
  const id=lookupExercise(name)?.id;
  return sideArms.has(id)?'arm':sideLegs.has(id)?'leg':null;
}
export function sideText(n){return `${n} levou + ${n} pravou`;}

function indexed(exercise,history,favorites) {
  const {name,id,key,part,pattern}=exercise;
  const terms=[name,id,history?.name,part,variants[id],shortPattern.get(pattern),...(synonyms[id]||[]),hints[id],
    ...(exercise.equipment||[]).map(e=>equipment[e])];
  if(part==='Hrudník')terms.push('prsa');
  if(part==='Střed těla')terms.push('břicho core');
  return {...exercise,key:key||exerciseKey(name),history,variant:variants[id],favorite:favorites.has(id),
    words:fold(terms.join(' ')).split(' '),primary:fold(name)};
}

// Old custom names are useful even when there is no separate library entry.
export function exerciseOptions(settings={},timeline=[]){
  const favorites=new Set(settings.favoriteExercises||[]);
  const recent=new Map(timeline.map(item=>[item.key,item]));
  const known=new Map([...byId.values()].map(item=>[item.key,item]));
  for(const item of settings.customExercises||[]){
    const key=exerciseKey(item.name);
    if(!known.has(key))known.set(key,{...item,key,part:'Vlastní'});
  }
  for(const {key,name,pattern} of timeline)if(!known.has(key))known.set(key,{key,name,pattern,part:'Vlastní'});
  return [...known.values()].map(e=>indexed(e,recent.get(e.key),favorites));
}
const stem=word=>word.replace(/^pritah(y|ovani|u|em)?$/,'pritah').replace(/^jednoruc.*$/,'jednoruc')
  .replace(/^predklon(u|em)?$/,'predklon').replace(/^klad(k[auey]|ce|kami)$/,'klad')
  .replace(/^(shyb|klik|drep|tlak|vypad|zdvih|tah)y$/,'$1').replace(/^os(ou|a)$/,'osa')
  .replace(/^(velk|cink)(a|u|ou|e|y|ami)$/,'$1');
export function searchExercises(options,query='',part='Vše'){
  const text=fold(query),exact=lookupExercise(query)?.key;
  const tokens=text.split(' ').filter(t=>t&&!['s','se','v','ve','z','na','u','a','do','o'].includes(t)).map(stem);
  const score=item=>{
    if(!text)return 0;
    if(item.key===exact||item.primary===text)return 500;
    const familiar=item.history?135:item.favorite?100:0;
    if(item.primary.startsWith(text))return 180+familiar;
    if(item.primary.includes(text))return 155+familiar;
    if(!tokens.length||!tokens.every(t=>item.words.some(w=>w.startsWith(t)||stem(w)===t)))return -1;
    const title=item.primary.split(' ');
    return familiar+Math.min(150,40+tokens.reduce((n,t)=>n+(title.some(w=>w.startsWith(t)||stem(w)===t)?14:0),0));
  };
  return options.filter(e=>part==='Vše'||(part==='Moje'?(e.history||e.favorite||e.part==='Vlastní'):e.part===part))
    .map(item=>({item,score:score(item)})).filter(r=>r.score>=0).sort((a,b)=>b.score-a.score||
      Number(b.item.favorite)-Number(a.item.favorite)||(b.item.history?.last?.date||'').localeCompare(a.item.history?.last?.date||'')||
      a.item.name.localeCompare(b.item.name,'cs')).map(r=>r.item);
}
