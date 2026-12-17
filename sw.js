const V='eurotrip-v30';
const PRE=['/','/manifest.json','/favicon.svg','/apple-touch-icon.png','/docs/carro-alamo-alemanha.pdf','/docs/carro-carwiz-polonia.pdf','/docs/hotel-bad-goisern-metzgerwirt.pdf','/docs/hotel-berlim-social-hub.pdf','/docs/hotel-budapeste-eurostars.pdf','/docs/hotel-innsbruck-holiday-inn.pdf','/docs/hotel-munique-ibis.pdf','/docs/hotel-praga-adler.pdf','/docs/passeio-auschwitz-fatura.pdf','/docs/passeio-auschwitz-ingressos.pdf','/docs/passeio-schindler-ingressos.pdf','/docs/passeio-schindler-recibo.pdf','/docs/hotel-cracovia-1891-garni.pdf','/docs/hotel-zakopane-airbnb-recibo.pdf','/docs/trem-berlim-katowice.pdf','/docs/trem-katowice-praga.pdf','/docs/trem-munique-berlim.pdf'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(PRE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  if(u.origin===location.origin&&u.pathname.startsWith('/api/')&&!/^\/api\/(todo|diary)$/.test(u.pathname)&&!u.pathname.startsWith('/api/diary/img/'))return;
  const net=()=>fetch(r).then(res=>{if(res.ok&&(u.origin===location.origin||/unpkg|tile\.openstreetmap/.test(u.host))){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res});
  if(r.mode==='navigate'||u.pathname.startsWith('/api/')){e.respondWith(net().catch(()=>caches.match(r).then(m=>m||caches.match('/'))));return}
  if(u.origin===location.origin||/unpkg|tile\.openstreetmap/.test(u.host)){e.respondWith(caches.match(r).then(m=>{const p=net().catch(()=>m);return m||p}))}
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():self.clients.openWindow('/')))});
