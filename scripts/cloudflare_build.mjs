/** Deploy the same independent app to Pages using the existing Workers Builds credentials.
 * Pages supports an external DNS CNAME; a Workers Custom Domain requires a Cloudflare zone.
 * Local builds and GitHub test jobs only package files and never contact the account API.
 */
import {writeFile,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {buildPublic,preparePages,ROOT} from './build_pages.mjs';
import {buildOlda} from './build_olda.mjs';

export const PROJECT='figofit-mojetempo';
export const DOMAIN='moje.itfit.cz';
export const DATABASE='mojetempo-db';
export const STRENGTH_SERVICE='itfit-silovy-denik';
export function pagesConfig(database,strength=false) {
  const base=`name = "${PROJECT}"\npages_build_output_dir = "./public"\ncompatibility_date = "2026-10-29"\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "${DATABASE}"\ndatabase_id = "${database.uuid}"\n`;
  return base+(strength?`[[services]]\nbinding = "SILA_SERVICE"\nservice = "${STRENGTH_SERVICE}"\n`:'');
}

function hideSecrets(value,environment=process.env) {
  let message=String(value||'');
  for(const secret of [environment.CLOUDFLARE_API_TOKEN,environment.CF_API_TOKEN])if(secret)message=message.replaceAll(secret,'[skryto]');
  return message;
}
function redact(value,environment=process.env) {
  return hideSecrets(value||'Neznámá chyba',environment).replace(/[\r\n\t]+/g,' ').slice(0,1000);
}
export function deploymentError(error,environment=process.env) {
  const cause=typeof error?.cause?.code==='string'?` (${error.cause.code.replace(/[^A-Z0-9_]/g,'')})`:'';
  return `MOJE_TEMPO_DEPLOY_ERROR | ${redact(error?.stage||'nasazení',environment)} | ${redact(error?.message,environment)}${cause}`;
}

export function accountFromWrangler(environment=process.env,execute=spawnSync) {
  const cli=join(ROOT,'node_modules/wrangler/bin/wrangler.js');
  const result=execute(process.execPath,[cli,'whoami','--json'],{cwd:ROOT,encoding:'utf8',env:{...environment,WRANGLER_SEND_METRICS:'false'}});
  let info;
  try{if(result.status===0)info=JSON.parse(result.stdout);}catch{/* Report configuration only; never print raw account metadata. */}
  const accounts=info?.loggedIn&&Array.isArray(info.accounts)?info.accounts:[];
  if(accounts.length===1&&typeof accounts[0].id==='string'&&/^[a-f0-9]{32}$/i.test(accounts[0].id))return accounts[0].id;
  throw new Error(accounts.length>1?'Wrangler má přístup k více účtům. V nastavení buildu nastav CLOUDFLARE_ACCOUNT_ID pro účet s aplikací mojetempo.':'Wrangler nedokázal určit účet. V nastavení buildu nastav CLOUDFLARE_ACCOUNT_ID pro účet s aplikací mojetempo.');
}

export function wranglerFailure(result,environment=process.env) {
  const output=`${result.stderr||''}\n${result.stdout||''}`.replace(/\u001b\[[0-9;]*m/g,'');
  const lines=output.split('\n');
  const start=lines.findIndex(line=>/\[ERROR\]|^\s*Error(?: \[[^\]]+\])?:/.test(line));
  const detail=start<0?(result.error?.code||result.signal||'Wrangler nevrátil podrobnost chyby.'):lines.slice(start,start+4).filter(line=>line.trim()).join(' ');
  return new Error(`Odeslání do Pages selhalo (exit ${result.status??'unknown'}): ${redact(detail,environment)}`);
}

/** Cloudflare's own API sometimes answers 5xx or drops the connection; those uploads are safe to repeat. */
export function transientWranglerFailure(result) {
  const output=`${result?.stderr||''}\n${result?.stdout||''}`;
  return result?.status!==0&&/-> 5\d\d |malformed response from the API|upstream connect error|ECONNRESET|ETIMEDOUT|fetch failed/i.test(output);
}
export async function runWrangler(args,options,{execute=spawnSync,attempts=3,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),report=console.log}={}) {
  let result;
  for(let attempt=1;attempt<=attempts;attempt++) {
    result=execute(process.execPath,args,options);
    if(result.status===0||!transientWranglerFailure(result)||attempt===attempts)return result;
    report(`[Moje tempo] Cloudflare API dočasně nedostupné, zkouším znovu (${attempt+1}/${attempts}).`);
    await delay(15000*attempt);
  }
  return result;
}

export function cloudflareAPI(accountId,token,fetcher=fetch) {
  return async function call(path,method='GET',data) {
    const response=await fetcher(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}${path}`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(30000)});
    let value;try{value=await response.json();}catch{throw new Error(`Cloudflare API ${method} ${path.split('?')[0]}: HTTP ${response.status}.`);}
    if(!response.ok||value.success===false) {
      const code=value.errors?.[0]?.code;
      const detail=value.errors?.[0]?.message;
      const scope=path.startsWith('/pages/')?'Cloudflare Pages Edit':path.startsWith('/d1/')?'D1 Edit':'přístup k účtu';
      const permission=[401,403].includes(response.status)?` Ověř oprávnění ${scope} nasazovacího tokenu pro tento účet.`:'';
      const error=new Error(`Cloudflare API ${method} ${path.split('?')[0]}: HTTP ${response.status}, kód ${code||'unknown'}.${detail?' '+redact(detail,{CLOUDFLARE_API_TOKEN:token}):''}${permission}`);
      error.status=response.status;error.code=code;throw error;
    }
    return value.result;
  };
}
export async function ensureProject(api) {
  const databases=await api(`/d1/database?name=${DATABASE}&per_page=100`);
  let database=databases.find(item=>item.name===DATABASE);
  if(!database)database=await api('/d1/database','POST',{name:DATABASE});
  if(!database?.uuid)throw new Error('Cloudflare nevrátilo ID samostatné databáze Moje tempo.');
  let project;
  try{project=await api(`/pages/projects/${PROJECT}`);}catch(error){if(error.status!==404&&error.code!==8000007)throw error;}
  const deployment={compatibility_date:'2026-10-29',d1_databases:{DB:{id:database.uuid}}};
  if(!project)project=await api('/pages/projects','POST',{name:PROJECT,production_branch:'main',deployment_configs:{production:deployment,preview:deployment}});
  else if(project.deployment_configs?.production?.d1_databases?.DB?.id!==database.uuid||project.deployment_configs?.preview?.d1_databases?.DB?.id!==database.uuid) {
    project=await api(`/pages/projects/${PROJECT}`,'PATCH',{deployment_configs:{production:deployment,preview:deployment}});
  }
  if(project.name!==PROJECT||project.subdomain!==`${PROJECT}.pages.dev`)throw new Error('Cloudflare vrátilo neočekávaný projekt Pages. Nasazení bylo zastaveno.');
  return {project,database};
}
export async function attachDomain(api) {
  const domains=await api(`/pages/projects/${PROJECT}/domains`);
  if(domains.some(domain=>domain.name===DOMAIN))return;
  await api(`/pages/projects/${PROJECT}/domains`,'POST',{name:DOMAIN});
}
export async function ensureOldaBinding(api,database) {
  const project=await api('/pages/projects/olda-itfit');
  if(project.name!=='olda-itfit'||project.subdomain!=='olda-itfit.pages.dev')throw new Error('Původní Oldův projekt nebyl ověřen.');
  const linked=await api(`/d1/database/${database.uuid}/query`,'POST',{sql:"SELECT id FROM diary_links WHERE id='olda'"});
  if(!linked[0]?.results?.length)throw new Error('Nejdřív převeď původní data a přiřaď skutečný Oldův účet.');
  if(project.deployment_configs?.production?.d1_databases?.DB?.id!==database.uuid||project.deployment_configs?.preview?.d1_databases?.DB?.id!==database.uuid)await api('/pages/projects/olda-itfit','PATCH',{deployment_configs:{production:{d1_databases:{DB:{id:database.uuid}}},preview:{d1_databases:{DB:{id:database.uuid}}}}});
}
export async function deployOriginalOlda({api,database,accountId,token}) {
  await ensureOldaBinding(api,database);
  const directory=await mkdtemp(join(tmpdir(),'olda-original-pages-')),publicDir=join(directory,'public');
  try {
    await buildOlda({output:publicDir});
    await writeFile(join(directory,'wrangler.toml'),`name = "olda-itfit"\npages_build_output_dir = "./public"\ncompatibility_date = "2026-10-29"\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "${DATABASE}"\ndatabase_id = "${database.uuid}"\n`);
    const environment={...process.env,CLOUDFLARE_ACCOUNT_ID:accountId,CLOUDFLARE_API_TOKEN:token,WRANGLER_SEND_METRICS:'false'};
    const result=await runWrangler([join(ROOT,'node_modules/wrangler/bin/wrangler.js'),'pages','deploy',publicDir,'--project-name','olda-itfit','--branch','main','--force'],{cwd:directory,encoding:'utf8',maxBuffer:8*1024*1024,env:environment});
    if(result.stdout)process.stdout.write(hideSecrets(result.stdout,environment));
    if(result.stderr)process.stderr.write(hideSecrets(result.stderr,environment));
    if(result.status!==0)throw wranglerFailure(result,environment);
    console.log('Původní Oldova aplikace deployed: https://olda.itfit.cz/');
  }finally{await rm(directory,{recursive:true,force:true});}
}
export function requestedTarget(execute=spawnSync) {
  const target=execute('git',['log','-1','--format=%(trailers:key=ITFIT-Deploy,valueonly)'],{cwd:ROOT,encoding:'utf8'});
  if(target.status!==0)throw new Error('Nelze ověřit cíl nasazení z posledního commitu.');
  if(target.stdout.trim()!=='olda')return target.stdout.trim();
  const gateway=execute('git',['log','-1','--format=%(trailers:key=ITFIT-Gateway,valueonly)'],{cwd:ROOT,encoding:'utf8'});
  if(gateway.status!==0)throw new Error('Nelze ověřit cíl nasazení Síly.');
  return gateway.stdout.trim()==='legend'?'olda-legend':'olda';
}

// A joint release reuses the existing gateway and the existing shared database.
// Do not create projects, attach domains or change bindings when deploying the link.
export async function legendTargets(api){
  const databases=await api(`/d1/database?name=${DATABASE}&per_page=100`);
  const database=databases.find(item=>item.name===DATABASE);
  const project=await api(`/pages/projects/${PROJECT}`);
  const config=project?.deployment_configs?.production;
  if(!database?.uuid||project.name!==PROJECT||project.subdomain!==PROJECT+'.pages.dev'||
     config?.d1_databases?.DB?.id!==database.uuid||config?.services?.SILA_SERVICE?.service!==STRENGTH_SERVICE)
    throw new Error('Propojení vyžaduje stávající bránu Síly a stejný deník ITFIT.');
  return {database,project};
}
export async function deployPages({accountId,token}) {
  const api=cloudflareAPI(accountId,token);
  const target=requestedTarget();
  if(target==='olda'){
    const databases=await api(`/d1/database?name=${DATABASE}&per_page=100`);
    const database=databases.find(item=>item.name===DATABASE);
    if(!database?.uuid)throw new Error('Chybí původní databáze Oldova deníku.');
    return deployOriginalOlda({api,database,accountId,token});
  }
  console.log('[Moje tempo] Krok: samostatná databáze D1 a projekt Pages');
  const {database,project}=target==='olda-legend'?await legendTargets(api):await ensureProject(api);
  const strength=project.deployment_configs?.production?.services?.SILA_SERVICE?.service===STRENGTH_SERVICE;
  console.log('[Moje tempo] Krok: sestavení serverové části pro Pages');
  const stage=await preparePages({strength});
  try {
    await writeFile(join(stage.directory,'wrangler.toml'),pagesConfig(database,strength));
    const cli=join(ROOT,'node_modules/wrangler/bin/wrangler.js');
    console.log('[Moje tempo] Krok: odeslání aplikace do Pages');
    // Pages discovers wrangler.toml from cwd and rejects the global --config flag.
    const environment={...process.env,CLOUDFLARE_ACCOUNT_ID:accountId,CLOUDFLARE_API_TOKEN:token,WRANGLER_SEND_METRICS:'false'};
    const result=await runWrangler([cli,'pages','deploy',stage.publicDir,'--project-name',PROJECT,'--branch','main','--force'],{cwd:stage.directory,encoding:'utf8',maxBuffer:8*1024*1024,env:environment});
    // Keep the original CLI error in the final diagnostic, not just "custom build failed".
    if(result.stdout)process.stdout.write(hideSecrets(result.stdout,environment));
    if(result.stderr)process.stderr.write(hideSecrets(result.stderr,environment));
    if(result.status!==0)throw wranglerFailure(result,environment);
    if(target!=='olda-legend'){
      console.log('[Moje tempo] Krok: připojení moje.itfit.cz k projektu Pages');
      await attachDomain(api);
    }
    // A gateway-only release does not publish a new version of the separate coached diary.
    if(target!=='strength-gateway'){
      console.log('[Moje tempo] Krok: původní Oldova aplikace se stejnou D1');
      await deployOriginalOlda({api,database,accountId,token});
    }
    console.log(`Moje tempo Pages deployed: https://${PROJECT}.pages.dev/`);
    console.log(`DNS CNAME: moje -> ${PROJECT}.pages.dev ; vlastní doména ${DOMAIN}`);
  }finally{await rm(stage.directory,{recursive:true,force:true});}
}

export async function runBuild({environment=process.env,build=buildPublic,deploy=deployPages,resolveAccount=accountFromWrangler,report=console.log}={}) {
  let stage='sestavení veřejné aplikace';
  try {
    build();
    // WORKERS_CI=1 is the documented service flag, not a user-specific credential.
    if(environment.WORKERS_CI!=='1'){report('Local build only; Cloudflare Pages deployment runs in Workers Builds.');return;}
    stage='přístup k účtu Cloudflare';
    const token=environment.CLOUDFLARE_API_TOKEN||environment.CF_API_TOKEN;
    if(!token)throw new Error('Workers Builds nepředalo CLOUDFLARE_API_TOKEN. V nastavení buildu připoj nasazovací token s oprávněním Pages Edit a D1 Edit. Hodnotu tokenu neposílej do chatu.');
    const accountId=environment.CLOUDFLARE_ACCOUNT_ID||environment.CF_ACCOUNT_ID||await resolveAccount(environment);
    stage='nasazení Pages a D1';
    await deploy({accountId,token});
  }catch(error){error.stage=stage;throw error;}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try{await runBuild();}
  catch(error){console.error(deploymentError(error));process.exitCode=1;}
}
