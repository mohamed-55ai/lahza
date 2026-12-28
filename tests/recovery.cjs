const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
 try{
  const p=await browser.newPage({reducedMotion:'reduce'})
  p.setDefaultTimeout(12000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(require('url').pathToFileURL(process.cwd()+'/public/index.html').href)
  await p.click('#language')
  await p.click('#jobs');await p.fill('#taskName','Archive');await p.click('#add')
  await p.evaluate(async()=>{
   workspace.preferences.name='A'
   workspace.preferences.journal.push({title:'Entry',note:'Saved',rating:3,at:Date.now()})
   workspace.save();await workspace.backup()
   workspace.preferences.name='B';workspace.save()
   workspace.open('settings')
  })
  p.on('dialog',d=>d.accept())
  await Promise.all([p.waitForEvent('load'),p.getByText('Restore',{exact:true}).first().click()])
  assert.deepEqual(await p.evaluate(()=>[workspace.preferences.name,workspace.preferences.journal[0].note,list[0].title]),['A','Saved','Archive'])
  assert(await p.evaluate(()=>{
   const bad=workspace.fullCopy()
   bad.tasks=[];bad.local.journal[0].rating=-5
   try{workspace.restoreCopy(bad);return false}catch{return JSON.parse(localStorage.getItem(key)).length===1}
  }))
  assert(await p.evaluate(()=>workspace.restoreCopy(snapshot())))
  await p.reload()
  assert.equal(await p.evaluate(()=>workspace.preferences.journal[0].note),'Saved')
  assert.deepEqual(errors,[])
  console.log('PASS device recovery, invalid file rejection and v2 compatibility')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
