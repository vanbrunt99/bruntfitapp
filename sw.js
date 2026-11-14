// BruntFit App — service worker: la app funciona sin internet y se actualiza sola al abrirla con conexión.
const CACHE='bruntfit-v3.1';
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{ self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).catch(()=>{})); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!=='bf-share').map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const req=e.request, url=new URL(req.url);
  // Recibir un PDF compartido desde otra app (Android: Compartir → BruntFit)
  if(req.method==='POST'&&url.pathname.endsWith('/compartir')){
    e.respondWith((async()=>{ try{ const fd=await req.formData(); const f=fd.get('file')||fd.getAll('file')[0];
      if(f&&f.size){ const c=await caches.open('bf-share'); await c.put(new URL('shared-file',self.registration.scope).href,new Response(f,{headers:{'Content-Type':f.type||'application/pdf','X-Name':encodeURIComponent(f.name||'rutina.pdf')}})); } }catch(err){}
      return Response.redirect(new URL('./?compartido=1',self.registration.scope).href,303); })()); return; }
  if(req.method!=='GET') return;
  // Páginas: primero internet (para recibir actualizaciones), si no hay, la copia guardada
  if(req.mode==='navigate'){ e.respondWith(fetch(req).then(r=>{ const cp=r.clone(); caches.open(CACHE).then(c=>c.put('./index.html',cp)); return r; }).catch(()=>caches.match('./index.html').then(r=>r||caches.match('./')))); return; }
  // Librerías (lector de PDF, QR) y fuentes: se guardan para usarlas sin internet
  if(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)||url.origin===location.origin){
    e.respondWith(caches.match(req).then(hit=>{ const net=fetch(req).then(r=>{ if(r&&(r.ok||r.type==='opaque')){ const cp=r.clone(); caches.open(CACHE).then(c=>c.put(req,cp)); } return r; }).catch(()=>hit); return hit||net; })); }
});
