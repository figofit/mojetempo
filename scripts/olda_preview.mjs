// Local preview of Olda's client: builds olda-dist and serves it through the shared Worker over an
// in-memory SQLite. Only synthetic fixture accounts and illustrative data; nothing touches production.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {buildOlda} from './build_olda.mjs';
import {testDatabase,fixtureSetupLink} from '../tests/test-db.mjs';
import {DEFAULT_SETTINGS} from '../domain.mjs';
import {personalSettings} from '../personal.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),dist=path.join(root,'olda-dist'),port=Number(process.env.PORT||8894);
await buildOlda();
const bundle=path.join(root,'node_modules/.cache/olda-preview-worker.mjs');
await build({entryPoints:[path.join(root,'clients/olda/server/shared-worker.mjs')],outfile:bundle,bundle:true,format:'esm',platform:'neutral',loader:{'.sql':'text'},logLevel:'silent'});
const worker=(await import(pathToFileURL(bundle).href+'?'+Date.now())).default;
const {db,sqlite}=testDatabase(),password='Only-local-fixture-2026!';
const env={DB:db,OLDA_PRESENTATION:JSON.stringify({name:'Olda',salutation:'Oldo',dedication:'Ukázkový vzkaz pro lokální náhled. Skutečný text je jen v nasazení.',signature:'Michal'})};
await worker.fetch(new Request('http://localhost/api/session'),env);
const register=async login=>{const res=await worker.fetch(new Request('http://localhost/api/account-setup/complete',{method:'POST',headers:{Origin:'http://localhost','Content-Type':'application/json'},body:JSON.stringify({token:fixtureSetupLink(sqlite,login),password})}),env);const value=await res.json();if(!res.ok)throw new Error(value.error);return value.user;};
const owner=await register('olda@example.test'),coach=await register('michal@example.test');env.ADMIN_ACCOUNT_ID=coach.id;
await db.prepare('INSERT INTO diary_links VALUES(?,?,?,?)').bind('olda',owner.id,coach.id,Date.now()).run();

// Illustrative history: the joint counter continues from 131, like the real diary, but every number here is made up.
const row=(name,pattern,sets,reps,weight)=>({pattern,name,sets,reps,weight});
const strength=(id,date,together,title,exercises,extra={})=>({id,type:'strength',date,duration:0,durationUnknown:true,together,title,note:'',steps:0,distance:0,elevation:0,mood:null,createdAt:date+'T12:00:00.000Z',...(exercises?{workout:{focus:'unspecified',splitName:'',exercises}}:{}),...extra});
const entries=[
  strength('routine-mon-2026-11-02','2026-11-02',false,'Legend Gym'),
  strength('preview-joint-1104','2026-11-04',true,'Spolu s Michalem',[row('Goblet dřep','squat',3,10,16),row('Bench press','horizontal_push',3,8,40),row('Přítah jednoruč','horizontal_pull',3,12,14),row('Rumunský mrtvý tah','hinge',3,10,40)]),
  {id:'preview-box-1105',type:'boxing',date:'2026-11-05',duration:0,durationUnknown:true,title:'Box',note:'',steps:0,distance:0,elevation:0,mood:null,together:false,createdAt:'2026-11-05T12:00:00.000Z'},
  strength('routine-fri-2026-11-06','2026-11-06',false,'Legend Gym'),
  strength('preview-solo-1126','2026-11-26',false,'Trénink sám',[row('Goblet dřep','squat',3,12,16),row('Leg press','squat',3,12,80)]),
  strength('preview-joint-1202','2026-12-02',true,'Společný trénink',[row('Goblet dřep','squat',3,10,20),row('Bench press','horizontal_push',3,8,40),row('Bench press','horizontal_push',1,6,42.5),row('Přítah jednoruč','horizontal_pull',3,12,16)],{energy:4,note:'Dřep už technicky čistě, příště 22 kg.'}),
  // Two made-up ticks by the owner, so Michal's "Olda si odškrtl sám" card has something to show.
  {...strength('ping-2026-12-03-preview1','2026-12-03',false,''),type:'boxing',title:'Box',by:'owner',createdAt:'2026-12-03T18:05:00.000Z'},
  {...strength('ping-2026-12-04-preview2','2026-12-04',false,'Legend Gym'),by:'owner',createdAt:'2026-12-04T17:40:00.000Z'},
];
const settings={...DEFAULT_SETTINGS,modules:['movement','steps','chronicle'],
  trainingRoutine:[{id:'routine-mon',weekday:0,label:'Legend Gym',together:false,since:'2026-11-02'},{id:'routine-wed',weekday:2,label:'Spolu s Michalem',together:true,since:'2026-11-02'},{id:'routine-fri',weekday:4,label:'Legend Gym',together:false,since:'2026-11-02'}],
  weeklyCardio:{target:2,label:'Kardio (box, tenis, atd.)',since:'2026-11-02'},
  jointTrainingAnchor:{entryId:'preview-joint-1104',number:131},
  trainingHistory:{startDate:'2022-11-09',startCertainty:'probable',through:'2026-11-04',total:131,coach:'Michal',client:'Olda',source:'Ukázková data lokálního náhledu.',years:[{year:2022,count:5},{year:2023,count:30},{year:2024,count:40},{year:2025,count:34},{year:2026,count:22}],cooperation:{certainty:'estimated',source:'Ukázková data.',years:[{year:1,count:30},{year:2,count:38},{year:3,count:36},{year:4,count:27}]},highlights:[]},
  weekGoal:{since:'2026-10-12',target:3},
  weekReports:[{id:'week-2026-10-12',week:'2026-10-12',solo:1,cardio:null,approx:true,status:'',said:''},{id:'week-2026-10-19',week:'2026-10-19',solo:null,cardio:null,approx:false,status:'sick',said:'Chřipka'},{id:'week-2026-10-26',week:'2026-10-26',solo:null,cardio:null,approx:false,status:'sick',said:''},{id:'week-2026-11-23',week:'2026-11-23',solo:2,cardio:1,approx:false,status:'',said:'2× Legend, jednou tenis'}],
  coachNote:{text:'Do středy ještě 1× sám: dřep, přítahy a 20 minut kolo.',date:'2026-12-02'},
  // Spolu: made-up quests, care notes and links (example.com), nothing from the real diary.
  quests:[
    {id:'quest-preview-1',title:'Zeptat se Oldy: co mu mimo práci bere nejvíc času?',owner:'michal',area:'jine',kind:'',status:'open',agenda:true,due:null,note:'',createdAt:'2026-12-02',doneAt:null},
    {id:'quest-preview-2',title:'Dovolená 23. 12. – 2. 1.: web, Google a Firmy',owner:'michal',area:'google',kind:'away',status:'open',agenda:true,due:'2026-12-23',note:'',createdAt:'2026-12-02',doneAt:null},
    {id:'quest-preview-3',title:'Vybrat 2 témata na příspěvky',owner:'olda',area:'site',kind:'',status:'open',agenda:true,due:null,note:'',createdAt:'2026-12-02',doneAt:null},
    {id:'quest-preview-4',title:'Dřep 25 kg × 10',owner:'spolu',area:'trenink',kind:'',status:'open',agenda:false,due:null,note:'',createdAt:'2026-11-04',doneAt:null},
    {id:'quest-preview-5',title:'Nová šablona prezentace',owner:'michal',area:'prezentace',kind:'',status:'done',agenda:false,due:null,note:'',createdAt:'2026-11-04',doneAt:'2026-11-26'},
  ],
  workLog:[{id:'log-preview-1',date:'2026-11-20',area:'site',text:'Příspěvek o chůzi v zimě'},{id:'log-preview-2',date:'2026-12-01',area:'web',text:'Aktualizace a záloha webu'},{id:'log-preview-3',date:'2026-12-01',area:'google',text:'Kontrola otevírací doby'}],
  collabLinks:[{id:'link-preview-web',label:'Ukázkový web',area:'web',url:'https://example.com/',note:''},{id:'link-preview-site',label:'Ukázkové sítě',area:'site',url:'https://example.org/',note:'Instagram a Facebook'},{id:'link-preview-google',label:'Google profil a Firmy',area:'google',url:'',note:''}],
  greeting:{text:'Oldo, díky za letošní rok. Ukázkové přání pro lokální náhled.',from:'2026-12-01',until:'2027-01-06'},
  habits:['mobility','protein'],habitChecks:[{id:'2026-12-04:mobility',date:'2026-12-04',habitId:'mobility'}]};
// Choose an illustrative milestone for a local save. No real diary is read or changed.
if(process.env.OLDA_PREVIEW==='return'){
  entries.splice(entries.findIndex(e=>e.id==='preview-joint-1202'),1);
}else if(['photo','wonder'].includes(process.env.OLDA_PREVIEW)){
  const delta=process.env.OLDA_PREVIEW==='photo'?7:17;
  settings.jointTrainingAnchor.number+=delta;
  settings.trainingHistory.total+=delta;
  settings.trainingHistory.years.at(-1).count+=delta;
  settings.trainingHistory.cooperation.years.at(-1).count+=delta;
}
personalSettings(settings);
await db.prepare('UPDATE diaries SET state=? WHERE account_id=?').bind(JSON.stringify({version:1,entries,settings,onboardingComplete:true}),owner.id).run();

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const ASSETS={fetch:async request=>{const url=new URL(request.url),file=path.resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(dist+path.sep))return new Response('Forbidden',{status:403});if(!fs.existsSync(file))return new Response('Not found',{status:404});return new Response(fs.readFileSync(file),{headers:{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}});}};
http.createServer(async(req,res)=>{
  try{
    const parts=[];for await(const part of req)parts.push(part);
    const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers:req.headers,...(parts.length?{body:Buffer.concat(parts)}:{})});
    const response=await worker.fetch(request,{...env,ASSETS},{waitUntil(){}});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){res.writeHead(500);res.end(error.message);}
}).listen(port,'127.0.0.1',()=>console.log(`Olda preview: http://localhost:${port}/ · fixture účty olda@example.test / michal@example.test`));
