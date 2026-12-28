const prefix='lahza:'+self.registration.scope+':',cacheName=prefix+'a29b7e66f9e7'
const assets=['./index.html','./studio.js','./studio.css','./manifest.webmanifest','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
 await clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const request=event.request,u=new URL(request.url)
 if(request.method!=='GET'||u.origin!==self.location.origin)return
 const key=u.pathname===new URL(self.registration.scope).pathname?'./index.html':assets.find(path=>new URL(path,self.registration.scope).pathname===u.pathname)
 if(!key)return
 event.respondWith((async()=>{
 try{const response=await fetch(request);if(response.ok)return response}catch{}
 return (await (await caches.open(cacheName)).match(key))||Response.error()
 })())
})
