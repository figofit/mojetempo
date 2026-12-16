// Síla ships its own service and offline shell. Keep its rendering and all its
// account requests intact. Extend only the known admin row in the public module.
// On an unrelated upstream layout, leave it alone. /ucet/sprava/ still works.
const verified = "${user.verifiedAt?'E-mail ověřený':'E-mail bez ověření'}</small>";
const resetAction = '<a class="secondary" target="_blank" rel="noopener noreferrer" href="/ucet/sprava/#${offset}/${encodeURIComponent(user.id)}" aria-label="Obnovit přístup pro ${esc(user.login)}">Obnovit přístup</a>';

export async function accountAsset(request,env) {
  const clean=new Request(request);
  for(const name of ['If-None-Match','If-Modified-Since','Range','If-Range'])clean.headers.delete(name);
  const upstream=await env.SILA_SERVICE.fetch(clean);
  if(upstream.status!==200||!/(java|ecma)script/i.test(upstream.headers.get('Content-Type')||''))return upstream;
  const source=await upstream.text();
  let patched=source;
  if(new URL(request.url).pathname==='/service-worker.js'){
    // A changed cache key lets existing installs pick up the admin entry.
    patched=source.replace(/const cacheName='(itfit-strength-shell-[a-f0-9]+)'/, "const cacheName='$1-accounts-v1'");
  }else if(source.includes('function accountAdminView(')&&source.includes('users.map(user=>')&&!source.includes('/ucet/sprava/')){
    patched=source.replace(verified+'</li>',()=>verified+resetAction+'</li>');
  }
  const headers=new Headers(upstream.headers);
  for(const name of ['Content-Encoding','Content-Length','Content-MD5','ETag','Last-Modified','Accept-Ranges','Digest'])headers.delete(name);
  headers.set('Cache-Control','no-cache');
  return new Response(patched,{headers});
}
