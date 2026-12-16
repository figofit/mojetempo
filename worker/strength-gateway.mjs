import tempo from './index.mjs';
import {linkedStrength} from './legend-gateway.mjs';
import {accountAsset} from './strength-accounts.mjs';

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    const path=url.pathname;
    if(path==='/tempo'||(path==='/'&&url.searchParams.has('denik'))) {
      url.pathname='/tempo/';
      return Response.redirect(url.href,307);
    }
    if(path==='/sila'){
      url.pathname='/sila/';
      return Response.redirect(url.href,307);
    }
    if(path.startsWith('/tempo/')){
      url.pathname=path.slice('/tempo'.length);
      if(url.pathname==='/index.html')url.pathname='/';
      return tempo.fetch(new Request(url,request),env,ctx);
    }
    if(path==='/api/strength')return linkedStrength(request,env);
    if(request.method==='GET'&&(path==='/sila/accounts.mjs'||path==='/service-worker.js'))return accountAsset(request,env);
    if(['/','/index.html','/manifest.webmanifest','/service-worker.js'].includes(path)||path.startsWith('/sila/')){
      return env.SILA_SERVICE.fetch(request);
    }
    return tempo.fetch(request,env,ctx);
  }
};
