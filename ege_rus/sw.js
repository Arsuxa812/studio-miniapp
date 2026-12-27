const VERSION="5.0.2";
const CACHE="ege2027-v"+VERSION;
const ASSETS=["./index.html","./styles.css","./questions.js","./subjects_extra.js","./answers.js","./duel.js","./blitz.js","./app.js","./v5_upgrade.js","./oge_bank.json","./ege_full_variants.json","./manifest.json","./privacy.html","./terms.html","./icon-192.png","./icon-512.png"];
const urls = new Set(ASSETS.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll([...urls].map(url=>new Request(url,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>/^ege2027-v\d+(?:\.\d+)*$/.test(k) && k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const u=new URL(req.url);
  u.search="";u.hash="";
  if(u.href===self.registration.scope) u.pathname+="index.html";
  if(!urls.has(u.href))return;
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(u.href))||fetch(req)));
});
