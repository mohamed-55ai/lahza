require('node:fs').mkdirSync('test-results', {recursive:true})
const {chromium}=require('playwright')
const http=require('node:http'),fs=require('fs'),assert=require('node:assert/strict')
const server=http.createServer((req,res)=>{
 const f=req.url==='/'?'index.html':req.url.substring(1)
 if(!['studio.js','studio.css','manifest.webmanifest','index.html','sw.js','icon-192.png','icon-512.png'].includes(f))return res.writeHead(404).end()
 res.setHeader('Content-Type',f.endsWith('.css')?'text/css':f.endsWith('.js')?'application/javascript':f.endsWith('.png')?'image/png':f.endsWith('.html')?'text/html; charset=utf-8':'application/manifest+json')
 res.end(fs.readFileSync('public/'+f))
})
server.listen(0,'127.0.0.1',async()=>{
 let b
 try{
 b=await chromium.launch({headless:true,channel:process.argv[2]||'chrome',args:['--disable-gpu']})
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 await p.goto('http://127.0.0.1:'+server.address().port+'/')
 await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 await p.tap('#theme');await p.tap('#language');await p.tap('#jobs')
 await p.fill('#taskName','Studio session');await p.tap('#add')
 await p.context().setOffline(true);await p.reload()
 await p.waitForSelector('#go')
 assert.equal(await p.innerText('#go'),'Start')
 assert.equal(await p.innerText('#count'),'1')
 await p.tap('#jobs');await p.tap('.startTask');await p.waitForSelector('body.focus')
 await p.tap('#go');await p.waitForTimeout(1150)
 await p.screenshot({path:'test-results/mobile-focus.png'})
 assert.equal(await p.evaluate(()=>task.start!==null),true)
 await p.tap('#go');await p.tap('#complete');assert(await p.isHidden('#actions'))
 assert.deepEqual(errors,[])
 console.log('PASS first install, offline reload, touch, persistence, task focus, completion',b.version())
 }finally{if(b)await b.close();server.close()}
})
