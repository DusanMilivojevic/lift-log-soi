const CACHE="lift-log-soi-v49";
const APP_SHELL=new URL("./",self.registration.scope).href;
const PRECACHE=[APP_SHELL,new URL("manifest.webmanifest",self.registration.scope).href,new URL("exercise-form-sprite.png",self.registration.scope).href,new URL("coaching.js?v=2",self.registration.scope).href,new URL("data-tools.js?v=2",self.registration.scope).href,new URL("coach-engine.js?v=2",self.registration.scope).href,new URL("ai-coach.js?v=9",self.registration.scope).href,new URL("ask-coach-engine.js?v=1",self.registration.scope).href,new URL("ask-coach.js?v=1",self.registration.scope).href,new URL("design-system.css?v=15",self.registration.scope).href,new URL("stopwatch-fix.js?v=1",self.registration.scope).href];

self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PRECACHE)));self.skipWaiting();});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});

async function enhancedPage(response){
  if(!response)return response;
  const html=await response.text();
  let enhanced=html;
  if(!enhanced.includes('coaching.js'))enhanced=enhanced.replace('</body>','<script src="./coaching.js?v=2"></script></body>');
  if(!enhanced.includes('stopwatch-fix.js'))enhanced=enhanced.replace('</body>','<script src="./stopwatch-fix.js?v=1"></script></body>');
  if(!enhanced.includes('ai-coach.js'))enhanced=enhanced.replace('</body>','<script src="./ai-coach.js?v=9"></script></body>');
  if(!enhanced.includes('ask-coach-engine.js'))enhanced=enhanced.replace('</body>','<script src="./ask-coach-engine.js?v=1"></script></body>');
  if(!enhanced.includes('ask-coach.js'))enhanced=enhanced.replace('</body>','<script src="./ask-coach.js?v=1"></script></body>');
  return new Response(enhanced,{status:response.status,statusText:response.statusText,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}});
}

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  if(event.request.mode==="navigate"){
    event.respondWith((async()=>{
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        if(response.ok&&!response.redirected){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(APP_SHELL,copy)));return enhancedPage(response)}
        return response;
      }catch(e){return enhancedPage(await caches.match(APP_SHELL))}
    })());
    return;
  }
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{if(response.ok&&!response.redirected&&response.type==="basic"){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)))}return response})));
});
