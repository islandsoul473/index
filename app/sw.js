'use strict';
const CACHE='island-soul-mobile-assets-v1';
const base=new URL('./',self.location.href);
const core=['offline.html','mobile.css?v=1','mobile.js?v=1','style.css?v=94','app.js?v=94','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','harbour.webp','forest.webp','beach.webp','van.webp','logo.webp','icon.webp'];
const urls=new Set(core.map(path=>new URL(path,base).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...urls])).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('island-soul-mobile-assets-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  // Never cache Appwrite API, session callbacks, submissions or other origins.
  if(request.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).catch(()=>caches.match(new URL('offline.html',base).href)));
    return;
  }
  if(!urls.has(url.href))return;
  event.respondWith(caches.match(request).then(hit=>hit||fetch(request)));
});
