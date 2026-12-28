// Deploy only behind Sites, which validates visitor identity before routing requests.
const api=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
async function backup(req,env,url){
 const user=req.headers.get('oai-authenticated-user-id')
 if(!user)return api({error:'signin'},401)
 if(!env.BUCKET)return api({error:'storage'},503)
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lahza/account/'+user))
 const account=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
 const file='private/'+encodeURIComponent(user)+'/backup.json'
 if(req.method==='GET'){
  const record=await env.BUCKET.get(file)
  if(!record)return api({account,revision:null,data:null})
  return api({account,revision:record.etag,data:await record.json()})
 }
 if(!['PUT','DELETE'].includes(req.method))return api({error:'method'},405)
 if(req.headers.get('origin')!==url.origin)return api({error:'origin'},403)
 if(req.headers.get('X-Lahza-Account')!==account)return api({error:'account'},412)
 const revision=req.headers.get('X-Lahza-Revision')
 if(!revision||revision.length>150)return api({error:'revision'},428)
 let body='null'
 if(req.method==='PUT'){
  if(!req.headers.get('Content-Type')?.startsWith('application/json'))return api({error:'type'},415)
  const length=Number(req.headers.get('content-length'))
  if(!req.body||length>4500000)return api({error:'size'},413)
  const reader=req.body.getReader(),decoder=new TextDecoder()
  let size=0
  body=''
  while(true){
   const part=await reader.read()
   if(part.done)break
   size+=part.value.byteLength
   if(size>4500000){await reader.cancel();return api({error:'size'},413)}
   body+=decoder.decode(part.value,{stream:true})
  }
  body+=decoder.decode()
  try{
   const d=JSON.parse(body)
   if(d.app!=='lahza'||d.version!==2||!Array.isArray(d.tasks)||!Array.isArray(d.history)||d.history.length>8000||d.tasks.length>3000)throw Error()
  }catch{return api({error:'format'},400)}
 }
 // An empty revision replaces the old data atomically on delete.
 const saved=await env.BUCKET.put(file,body,{onlyIf:revision==='new'?{etagDoesNotMatch:'*'}:{etagMatches:revision}})
 return saved?api({revision:saved.etag}):api({error:'conflict'},409)
}
export default {
 async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/api/backup'){
  try{return await backup(req,env,url)}catch{return api({error:'storage'},503)}
 }
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(!['GET','HEAD'].includes(req.method)||!Object.hasOwn(files,path))return new Response('Not found',{status:404})
 const [mime,encoded]=files[path]
 const headers={'Content-Type':mime,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
 const bytes=Uint8Array.from(atob(encoded),x=>x.charCodeAt(0))
 if(mime==='audio/mpeg'){
  headers['Accept-Ranges']='bytes'
  headers['Cache-Control']='public, max-age=86400'
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range')||'')
  if(range&&req.method==='GET'){
   const start=Number(range[1]),end=range[2]?Math.min(+range[2],bytes.length-1):bytes.length-1
   if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.length}})
   headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes.length
   return new Response(bytes.slice(start,end+1),{status:206,headers})
  }
 }
 return new Response(req.method==='HEAD'?null:bytes,{headers})
 }
}
