const C="roti-v17",F=["./","index.html","scene3d.js","manifest.webmanifest","icon-192.png","icon-512.png","gambar/pemandu.webp",...[1,2,3,4,5,6].map(i=>`gambar/cerita-${i}.webp`),...Array.from({length:16},(_,i)=>`gambar/roti-${i}.webp`)];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith("roti-")).map(x=>caches.delete(x)))))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||!e.request.url.startsWith(self.registration.scope))return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
