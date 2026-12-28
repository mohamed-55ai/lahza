const prefix='lahza:'+self.registration.scope+':',cacheName=prefix+'v3-a5a10acb865e'
const assets=['./index.html','./studio.js','./studio.css','./workspace.js','./workspace.css','./manifest.webmanifest','./icon-192.png','./icon-512.png','./rain.mp3','./sea.mp3','./forest.mp3','./cafe.mp3']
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
 if(key.endsWith('.mp3')){
  const hit=await (await caches.open(cacheName)).match(key)
  if(hit){
   const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range')||'')
   if(!range)return hit
   const bytes=await hit.arrayBuffer()
   const start=Number(range[1]),end=range[2]?Math.min(+range[2],bytes.byteLength-1):bytes.byteLength-1
   if(start>end)return new Response(null,{status:416})
   return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+bytes.byteLength,'Accept-Ranges':'bytes'}})
  }
 }
 try{const response=await fetch(request);if(response.ok)return response}catch{}
 return (await (await caches.open(cacheName)).match(key))||Response.error()
 })())
})
