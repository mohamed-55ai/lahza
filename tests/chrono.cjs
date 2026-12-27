require('node:fs').mkdirSync('test-results', {recursive:true})
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
 try{
 const p=await b.newPage({viewport:{width:1366,height:850}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/public/index.html').href)
 await p.click('#next')
 const result=await p.evaluate(()=>{
 let samples=[]
 for(mode of [0,1]){
 const s=active()
 for(let ms of [0,15000,59999,60000,60001,91000,1499000,1500000]){
 let angles=[],original=g.rotate
 g.rotate=function(angle){angles.push(angle);return original.call(this,angle)}
 s.ms=ms;update();g.rotate=original
 samples.push({mode,ms,angles:angles.slice(-2),time:$('digits').textContent})
 }
 s.ms=0
 }
 mode=0;base.ms=372000;update()
 return samples
 })
 for(let {mode,ms,angles,time} of result){
 assert(Math.abs(angles[0]-2*Math.PI*(mode?ms:-Math.ceil((1500000-ms)/1000)*1000)/3600000)<1e-8)
 assert(Math.abs(angles[1]-2*Math.PI*(mode?ms:-Math.ceil((1500000-ms)/1000)*1000)/60000)<1e-8)
 if(ms===60000)assert.equal(time,mode?'01:00.00':'24:00')
 }
 console.log('PASS hands',result.length)
 await p.waitForTimeout(300);await p.screenshot({path:'test-results/analog.png'})
 const data=await p.evaluate(async()=>{
 const ctx=new OfflineAudioContext(1,504000,48000)
 chime(ctx)
 const a=(await ctx.startRendering()).getChannelData(0)
 const levels=[]
 for(let i=0;i<a.length;i+=24000){let max=0;for(let j=i;j<i+24000;j++)max=Math.max(max,Math.abs(a[j]));levels.push(max)}
 const pcm=new Int16Array(480000)
 for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(a[i]*32767)
 const bytes=new Uint8Array(pcm.buffer)
 let raw=''
 for(let i=0;i<bytes.length;i+=4096)raw+=String.fromCharCode(...bytes.subarray(i,i+4096))
 return {levels,raw:btoa(raw)}
 })
 console.log('half-second peaks',data.levels.map(x=>x.toFixed(4)))
 assert.equal(data.levels[20],0);for(let i=0;i<20;i++)assert(data.levels[i]>.001)
 const audio=Buffer.from(data.raw,'base64'),h=Buffer.alloc(44)
 h.write('RIFF');h.writeUInt32LE(audio.length+36,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(48000,24);h.writeUInt32LE(96000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(audio.length,40)
 fs.writeFileSync('test-results/Chime.wav',Buffer.concat([h,audio]))
 await p.click('#edit');await p.fill('#mm','00');await p.fill('#ss','04');await p.click('#save')
 await p.evaluate(()=>{
 let orig=g.rotate,buf=[];window.live=[];g.rotate=function(a){buf.push(a);return orig.call(this,a)}
 new MutationObserver(()=>{live.push([$('digits').textContent,...buf.slice(-2)])}).observe($('digits'),{childList:true})
 })
 await p.click('#go')
 await p.waitForSelector('#stopAlarm:visible')
 const samples=await p.evaluate(()=>live)
 console.log(samples)
 assert.equal(samples.at(-1)[0],'00:00')
 for(let [time,m,s] of samples){
 let sec=Number(time.slice(-2))
 assert(Math.abs(-s*30/Math.PI-sec)<1e-6)
 assert(Math.abs(-m*1800/Math.PI-sec)<1e-6)
 }
 assert(samples.length>=4)
 await p.waitForTimeout(9200)
 assert(await p.evaluate(()=>!!ringing&&audio.state==='running'))
 await p.waitForFunction(()=>!ringing,null,{timeout:2500})
 await p.click('#go');await p.waitForSelector('#stopAlarm:visible');await p.click('#stopAlarm')
 assert(await p.evaluate(()=>sound&&!ringing))
 await p.click('#go');await p.waitForSelector('#stopAlarm:visible');await p.click('#sound')
 assert(await p.evaluate(()=>!sound&&!ringing));assert.deepEqual(errors,[])
 console.log('PASS 10s alarm, replay and mute')
 }finally{await b.close()}
})()
