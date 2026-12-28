// Deploy only behind Sites, which validates visitor identity before routing requests.
const api=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
async function backup(req,env,url){
 const user=req.headers.get('oai-authenticated-user-id')
 if(!user)return api({error:'signin'},401)
 if(!env.BUCKET)return api({error:'storage'},503)
 const file='private/'+encodeURIComponent(user)+'/backup.json'
 if(req.method==='GET'){
  const record=await env.BUCKET.get(file)
  if(!record)return api({revision:null,data:null})
  return api({revision:record.etag,data:await record.json()})
 }
 if(!['PUT','DELETE'].includes(req.method))return api({error:'method'},405)
 if(req.headers.get('origin')!==url.origin)return api({error:'origin'},403)
 const revision=req.headers.get('X-Lahza-Revision')
 if(!revision||revision.length>150)return api({error:'revision'},428)
 let body='null'
 if(req.method==='PUT'){
  if(!req.headers.get('Content-Type')?.startsWith('application/json'))return api({error:'type'},415)
  const length=Number(req.headers.get('content-length'))
  if(!length||length>4500000)return api({error:'size'},413)
  body=await req.text()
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
 return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(encoded),x=>x.charCodeAt(0)),{headers})
 }
}
