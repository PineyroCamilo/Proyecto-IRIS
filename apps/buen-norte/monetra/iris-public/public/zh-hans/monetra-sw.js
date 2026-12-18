const base=self.registration.scope;
const cacheKey='monetra-shell-v3-'+new URL(base).pathname;
async function putShell(response){
 const html=await response.clone().text();
 const resources=[...html.matchAll(/(?:src|href)="(\/_astro\/[A-Za-z0-9_.-]+\.(?:css|js))"/g)].map(m=>m[1]);
 if(!resources.some(x=>x.includes('Monetra.')))throw Error('Missing bundle');
 const store=await caches.open(cacheKey);
 const all=[...new Set([...resources,'/monetra/costa.webp','/monetra/DMSans_400Regular.ttf','/monetra/DMSans_700Bold.ttf','/monetra/icon-192.png','/monetra/icon-512.png',base+'app.webmanifest'])];
 await store.addAll(all);
 await store.put(base,response);
}
self.addEventListener('install',e=>e.waitUntil(fetch(base,{cache:'reload'}).then(putShell).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin)return;
 if(r.mode==='navigate'&&u.pathname===new URL(base).pathname){
  const refresh=fetch(r).then(async response=>{
    if(response.ok){const cache=await caches.open(cacheKey);const prior=await cache.match(base);if(!prior||await prior.text()!==await response.clone().text())await putShell(response.clone())}
    return response
  });
  e.respondWith(refresh.catch(()=>caches.open(cacheKey).then(c=>c.match(base))));return
 }
 if(u.pathname.startsWith('/_astro/')||u.pathname.startsWith('/monetra/')||u.href===base+'app.webmanifest')e.respondWith(caches.open(cacheKey).then(async c=>(await c.match(r))||fetch(r)));
});
