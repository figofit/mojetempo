// Run after build_olda. No credentials, writes, or private response bodies in CI logs.
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

const serviceWorker=await readFile(new URL('../olda-dist/service-worker.js',import.meta.url),'utf8');
const release=serviceWorker.match(/olda-original-shared-([0-9a-f]{64})/)?.[1];
assert.ok(release,'Missing Olda build ID');
const get=path=>fetch('https://olda.itfit.cz/'+path,{cache:'no-store',signal:AbortSignal.timeout(15000)});
const deadline=Date.now()+9*60_000;
for(;;){
  try{
    const response=await get('service-worker.js');
    assert.ok(response.ok&&(await response.text()).includes(release),'Waiting for the Olda service worker');
    const page=await get('');
    assert.ok(page.ok&&(await page.text()).includes('name="tempo-build" content="'+release+'"'),'Waiting for matching HTML');
    const status=await get('api/status');
    assert.ok(status.ok&&(await status.json()).available,'Database binding unavailable');
    const guest=await get('api/public-diary');
    await guest.body?.cancel();
    assert.equal(guest.status,404,'Anonymous diary access must be closed');
    console.log('Verified Olda '+release);
    break;
  }catch(error){
    if(Date.now()>deadline)throw error;
    console.log(error.message);
    await delay(12_000);
  }
}
