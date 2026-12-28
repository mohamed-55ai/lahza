const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright')
const host='https://lahza.ampleanchovy512.chatgpt.site'
const database=new Map()
let n=0
const env={BUCKET:{
 async get(key){return database.get(key)},
 async put(key,body,{onlyIf}){
  const old=database.get(key)
  if(onlyIf.etagDoesNotMatch==='*'?old:old?.etag!==onlyIf.etagMatches)return null
  const object={etag:'v'+ ++n,json:async()=>JSON.parse(body)}
  database.set(key,object)
  return object
 }
}}
;(async()=>{
 require('node:child_process').execFileSync(process.execPath,['server/build.mjs'])
 const worker=(await import('data:text/javascript;base64,'+fs.readFileSync('dist/server/index.js').toString('base64'))).default
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
 const errors=[]
 async function device(id){
  const profile={id,offline:false}
  const p=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}})
  p.setDefaultTimeout(25000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(host+'/**',async route=>{
   const req=route.request()
   if(profile.offline&&req.url().includes('/api/'))return route.abort()
   const headers=await req.allHeaders()
   if(profile.id)headers['oai-authenticated-user-id']=profile.id
   const request=new Request(req.url(),{method:req.method(),headers,body:req.postDataBuffer()||undefined})
   const resp=await worker.fetch(request,env)
   await route.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:Buffer.from(await resp.arrayBuffer())})
  })
  await p.goto(host+'/#sync')
  await p.waitForFunction(()=>!syncBusy)
  return Object.assign(p,{profile})
 }
 try{
  fs.mkdirSync('test-results',{recursive:true})
  const [a,b]=await Promise.all([device('one'),device('one')])
  const read=p=>p.evaluate(()=>list.map(t=>t.title).sort())
  const add=(p,text)=>p.evaluate(text=>{
   $('taskName').value=text;$('taskForm').requestSubmit();clearTimeout(syncTicket)
  },text)
  const sync=p=>p.evaluate(()=>runSync())
  await add(a,'Research')
  await a.click('#syncToggle');await a.waitForFunction(()=>!syncBusy);assert(await a.evaluate(()=>enabledAccount()),await a.evaluate(()=>syncNotice))
  await b.click('#syncToggle');await b.waitForFunction(()=>!syncBusy);assert(await b.evaluate(()=>enabledAccount()),await b.evaluate(()=>syncNotice))
  assert.deepEqual(await read(b),['Research'])
  await a.evaluate(()=>savePref('goal','75'));await add(a,'Thesis');await add(b,'Interview')
  await sync(a);await sync(b);await sync(a)
  assert.deepEqual(await read(a),['Interview','Research','Thesis'])
  assert.equal(await b.evaluate(()=>totals().goal),75)
  await b.reload();await b.waitForFunction(()=>!syncBusy)
  await b.evaluate(()=>{list=list.filter(t=>t.title!=='Thesis');write();clearTimeout(syncTicket)})
  await sync(b);await sync(a)
  assert.deepEqual(await read(a),['Interview','Research'])
  a.profile.offline=true;await add(a,'Offline');await sync(a)
  assert((await read(a)).includes('Offline'))
  a.profile.offline=false;await sync(a);await sync(b)
  assert.deepEqual(await read(a),await read(b))
  const change=(p,title)=>p.evaluate(title=>{list.find(t=>t.title==='Research').title=title;write();clearTimeout(syncTicket)},title)
  await change(a,'First');await change(b,'Second')
  await sync(a);await sync(b)
  assert(await b.evaluate(()=>syncConflict))
  assert((await read(b)).includes('Second'))
  b.on('dialog',d=>d.accept())
  await b.evaluate(()=>runSync('pull'))
  assert.deepEqual(await read(a),await read(b))
  b.profile.id='two';await sync(b)
  assert.equal(await b.evaluate(()=>enabledAccount()),'')
  assert.equal(database.size,1)
  a.profile.id=null;await sync(a)
  assert.equal(await a.evaluate(()=>enabledAccount()),'')
  const link=await a.getAttribute('.cloudBox a','href')
  assert.equal(link,'/signin-with-chatgpt?return_to=%2F%23sync')
  await a.evaluate(()=>openStudio('audio'))
  for(const button of await a.locator('.soundRow button:first-child').all())await button.click()
  await a.waitForFunction(()=>channels.every(c=>c.track.duration>40&&c.track.currentTime>0))
  await a.evaluate(()=>channels.forEach(c=>c.track.currentTime=c.track.duration-.3))
  await a.waitForTimeout(900)
  assert(await a.evaluate(()=>channels.every(c=>!c.track.paused&&c.track.currentTime<5)))
  await a.screenshot({path:'test-results/mixer.png'})
  assert.deepEqual(errors,[])
  console.log('PASS two profiles, opt-in, updates, disjoint merge, conflict, deletion, offline retry, sign-out, account switch, MP3 loops')
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(-720),err.stack?.split('\n').slice(-2).join('\n').slice(-300));process.exitCode=1})
