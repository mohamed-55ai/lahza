/* Lahza studio — local records use wall-clock intervals; no data is sent by default. */
const L=(ar,english)=>en?english:ar
const home=location.protocol.startsWith('http')?location.href.split('#')[0].split('?')[0]:'https://lahza.ampleanchovy512.chatgpt.site/'
const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el}
const button=(label,fn,cls='')=>{const b=node('button',cls,label);b.type='button';b.onclick=fn;return b}
const box=(...children)=>{const b=node('div','studioRow');b.append(...children);return b}
const hint=t=>node('p','hint',t)
const heading=t=>node('h3','',t)
const jsonPref=(k,d)=>{try{return JSON.parse(pref(k,JSON.stringify(d)))}catch{return d}}
let toastTicket
function toast(t){if($('studio').open){$('studioContent').prepend(hint(t));return}$('flash').textContent=t;$('flash').hidden=false;clearTimeout(toastTicket);toastTicket=setTimeout(()=>$('flash').hidden=true,3800)}
const colors=['#edbd77','#6ed3c5','#8bbafa','#c5a4ff','#ff9386']
let projectColor=0,group=''
function projectUI(){
 $('project').placeholder=L('المشروع (اختياري)','Project (optional)')
 $('project').setAttribute('aria-label',$('project').placeholder)
 $('colors').replaceChildren()
 colors.forEach((c,i)=>{
 const b=button('',()=>{projectColor=i;projectUI()})
 b.style.background=c;b.setAttribute('aria-label',L('لون ','Color ')+(i+1));b.setAttribute('aria-pressed',projectColor===i)
 $('colors').append(b)
 })
}
function projectTags(){
 const groups=[...new Set(list.map(a=>a.project).filter(Boolean))]
 if(!groups.includes(group))group=''
 $('groups').replaceChildren();$('groups').hidden=!groups.length
 for(const name of ['',...groups]){
  const b=button(name||L('الكل','All'),()=>{group=name;projectTags();filterTasks()})
  b.setAttribute('aria-pressed',group===name);$('groups').append(b)
 }
}
function markTask(a,el){
 if(!a.project&&a.color==null)return
 const badge=node('span','projectTag',a.project||'')
 badge.style.setProperty('--tag',colors[a.color]||colors[0])
 el.querySelector('.details').prepend(badge)
}
const validEntry=e=>Array.isArray(e)&&e.length===4&&Number.isSafeInteger(e[0])&&Number.isSafeInteger(e[1])&&e[0]>0&&e[1]<8640000000000000&&e[1]>=e[0]&&e[1]-e[0]<=365*86400000&&e.slice(2).every(t=>typeof t==='string'&&t.length<=120)
const logs=()=>{const rows=jsonPref('history',[]);return Array.isArray(rows)?rows.filter(validEntry):[]}
let tracked=null,nextFlush=0
function logRange(from,to,a){
 if(!from||to<=from||!Number.isFinite(to))return
 const entries=logs(),id=a?.id||'',line=entries.find(row=>row[0]===from&&row[2]===id)
 if(line){if(line[1]>=to)return;line[1]=to}
 else entries.push([from,to,id,a?.title||''])
 savePref('history',JSON.stringify(entries.slice(-8000)))
}
function logClock(s,a){if(s?.start!=null&&!s.break)logRange(s.start,Math.min(Date.now(),s.start+s.duration-s.ms),a)}
function flush(){
 if(tracked)logRange(tracked.from,Math.min(Date.now(),tracked.end),tracked.a)
 nextFlush=Date.now()+15000
}
function observeClock(){
 const s=states[0],from=s.start
 if(tracked&&(tracked.from!==from||s.break||tracked.a!==task)){flush();tracked=null}
 if(from!==null&&!s.break)tracked={from,end:from+s.duration-s.ms,a:task}
}
addEventListener('pagehide',flush)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
function midnight(time,offset=0){
 const d=new Date(time);return +new Date(d.getFullYear(),d.getMonth(),d.getDate()+offset)
}
function totals(){
 flush()
 const days=new Map(),now=Date.now(),today=midnight(now)
 let through=0
 for(let [start,end,id,title] of logs().sort((a,b)=>a[0]-b[0])){
  start=Math.max(start,through);end=Math.min(now,end)
  if(end<=start)continue
  through=end
  while(start<end){
   const day=midnight(start),stop=Math.min(end,midnight(day,1))
   const rec=days.get(day)||{total:0,tasks:new Map()}
   rec.total+=stop-start
   const row=rec.tasks.get(id)||{title,ms:0};row.ms+=stop-start;rec.tasks.set(id,row)
   days.set(day,rec);start=stop
  }
 }
 const goal=Math.max(1,Math.min(1440,Number(pref('goal','60'))||60))
 const time=day=>days.get(day)?.total||0
 let streak=0
 for(let d=time(today)>=goal*60000?today:midnight(today,-1);time(d)>=goal*60000;d=midnight(d,-1))streak++
 return {goal,time,days,today,streak}
}
const durationText=ms=>ms>0&&ms<60000?Math.floor(ms/1000)+L(' ث',' s'):Math.floor(ms/60000)+L(' د',' min')
let period=1
function insights(panel){
 const {goal,time,days,today,streak}=totals(),total=time(today)
 const hero=node('div','heroStat'),ring=node('div','goalRing')
 ring.style.setProperty('--progress',Math.min(100,total/600/goal)+'%')
 ring.append(node('strong','',Math.floor(total/60000)),node('small','',L('دقيقة اليوم','min today')))
 const side=node('div');side.append(heading(L('هدفك اليومي','Daily goal')),node('b','',durationText(goal*60000)),hint(L('أيام متتالية حققت فيها هدفك · ','Goal streak · ')+streak+L('',' days')))
 hero.append(ring,side);panel.append(hero)
 const input=node('input');input.type='number';input.min=1;input.max=1440;input.value=goal;input.setAttribute('aria-label',L('الهدف بالدقائق','Goal in minutes'))
 panel.append(box(input,button(L('حفظ الهدف بالدقائق','Set goal in minutes'),()=>{
 if(!input.value||!input.checkValidity()){input.reportValidity();return}
 savePref('goal',input.value);studioPage()
 })))
 panel.append(heading(L('آخر ١٢ أسبوع','Last 12 weeks')))
 const grid=node('div','activity')
 for(let i=83;i>=0;i--){
  const day=midnight(today,-i),sq=node('i')
  sq.style.opacity=.12+Math.min(.88,time(day)/(goal*60000)*.88)
  sq.title=new Date(day).toLocaleDateString(en?'en':'ar-EG')+' · '+durationText(time(day))
  grid.append(sq)
 }
 panel.append(grid)
 const choices=box()
 for(let [n,t] of [[1,L('اليوم','Today')],[7,L('٧ أيام','7 days')],[30,L('٣٠ يوم','30 days')]]){
  const b=button(t,()=>{period=n;studioPage()});b.setAttribute('aria-pressed',n===period);choices.append(b)
 }
 panel.append(choices)
 let count=0;const byTask=new Map()
 for(const [k,v] of days)if(k>=midnight(today,1-period)){
 count+=v.total;for(let [id,a] of v.tasks){const row=byTask.get(id)||{title:a.title,ms:0};row.ms+=a.ms;byTask.set(id,row)}
 }
 panel.append(heading(L('إجمالي التركيز · ','Focus time · ')+durationText(count)))
 if(!count)panel.append(hint(L('ابدأ المؤقّت أو بومودورو لتسجيل وقتك هنا.','Start a timer or Pomodoro session to log focus time.')))
 for(const [id,row] of [...byTask].sort((a,b)=>b[1].ms-a[1].ms)){
 const line=box(node('span','',list.find(x=>x.id===id)?.title||row.title||L('بدون مهمة','Unassigned')),node('b','',durationText(row.ms)))
 line.classList.add('report');panel.append(line)
 }
 panel.append(button(L('حفظ بطاقة الإنجاز','Save progress card'),card,'primary'))
}
function download(data,name){
 const a=node('a');a.href=URL.createObjectURL(data);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function card(){
 const {time,today,streak,goal}=totals(),c=node('canvas');c.width=1200;c.height=630
 const ctx=c.getContext('2d'),gold='#ffe1a5'
 const bg=ctx.createRadialGradient(600,420,0,600,420,750);bg.addColorStop(0,'#295477');bg.addColorStop(1,'#071224')
 ctx.fillStyle=bg;ctx.fillRect(0,0,1200,630)
 let rand=randomizer(87)
 for(let i=0;i<250;i++){ctx.fillStyle='#fff2cc99';ctx.fillRect(rand()*1200,rand()*630,1+rand()*2,2)}
 ctx.textAlign='center';ctx.fillStyle=gold;ctx.font='bold 48px Georgia';ctx.fillText('Lahza  ·  لحظة',600,96)
 ctx.font='32px Segoe UI';ctx.fillText(new Date(today).toLocaleDateString(en?'en-GB':'ar-EG',{dateStyle:'long'}),600,170)
 ctx.font='bold 118px Segoe UI';ctx.fillStyle='white';ctx.fillText(durationText(time(today)),600,335)
 ctx.font='38px Segoe UI';ctx.fillText(L('تركيز اليوم','Focused today'),600,414)
 ctx.fillStyle=gold;ctx.font='30px Segoe UI';ctx.fillText(L('الهدف ','Goal ')+durationText(goal*60000)+'   ·   '+L('أيام متتالية ','Streak ')+streak,600,508)
 ctx.font='24px Segoe UI';ctx.fillText(new URL(home).host,600,582)
 c.toBlob(blob=>download(blob,'Lahza-'+today+'.png'))
}

const studioTabs=['stats','scene','audio','tools','share']
let pane='stats',mini=null,idleTimer,cinema=false
function studioPage(){
 const panel=$('studioContent')
 panel.replaceChildren();panel.scrollTop=0
 $('studioHeader').textContent=L('مساحتك','Your space')
 $('studioClose').title=L('إغلاق','Close')
 const names=L(['تقدّمي','المشهد','الصوت','أدوات','مشاركة'],['Progress','Scene','Sound','Tools','Share'])
 $('studioNav').replaceChildren()
 studioTabs.forEach((id,i)=>{
 const b=button(names[i],()=>{pane=id;studioPage();$('studioNav').children[i].focus()})
 b.setAttribute('aria-pressed',id===pane);$('studioNav').append(b)
 })
 ;({stats:insights,scene:scenes,audio:soundStudio,tools:toolbox,share:sharing})[pane](panel)
}
function openStudio(id='stats'){
 pane=id;studioPage()
 if(!$('studio').open)$('studio').showModal()
}
$('studioButton').onclick=()=>openStudio()
$('studioClose').onclick=()=>$('studio').close()
$('studio').addEventListener('click',e=>{if(e.target===$('studio')){
 const r=$('studio').getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('studio').close()
}})
function wake(){
 if(!cinema)return
 clearTimeout(idleTimer);document.body.classList.remove('quiet')
 idleTimer=setTimeout(()=>{
 if(cinema&&active().start!==null&&!document.querySelector('dialog[open]')&&$('tasks').hidden&&!document.querySelector(':focus-visible'))document.body.classList.add('quiet')
 },3200)
}
function toggleCinema(){
 cinema=!cinema;document.body.classList.toggle('cinema',cinema)
 document.body.classList.remove('quiet')
 $('exitCinema').hidden=!cinema
 if($('studio').open)$('studio').close()
 if(cinema){document.activeElement.blur();wake()}
}
$('exitCinema').onclick=toggleCinema
for(const event of ['pointermove','pointerdown','keydown','focusin'])addEventListener(event,wake,{passive:true})
document.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable],aside')||document.querySelector('dialog[open]'))return
 if(e.key==='Escape'&&cinema)toggleCinema()
 if(e.code==='KeyC')toggleCinema()
 if(e.code==='KeyM')$('sound').click()
 if(e.code==='KeyP')floatClock()
 if(e.code==='KeyS')openStudio()
})
function paintMini(){
 if(!mini||mini.closed)return
 try{if(!mini.document.getElementById('miniTime')){mini=null;return}}catch{mini=null;return}
 const doc=mini.document
 doc.documentElement.dir=en?'ltr':'rtl'
 doc.title=$('digits').textContent
 doc.getElementById('miniName').textContent=task?.title||(pomo?$('pLabel').textContent:mode?tr('ساعة إيقاف'):tr('المؤقّت'))
 doc.getElementById('miniTime').textContent=$('digits').textContent
 const b=doc.getElementById('miniGo');b.textContent=$('go').textContent;b.disabled=!!task?.done
}
async function floatClock(){
 try{
 if(mini&&!mini.closed){mini.close();mini=null;return}
 mini=window.documentPictureInPicture?await window.documentPictureInPicture.requestWindow({width:320,height:188}):window.open('','_blank','popup,width=340,height=215')
 if(!mini)throw Error()
 mini.document.body.innerHTML='<style>body{background:radial-gradient(ellipse at bottom,#234561,#0b1427);color:#ffe2ae;display:grid;place-content:center;justify-items:center;height:100dvh;margin:0;font:16px system-ui;gap:6px}strong{font-size:min(14vw,29vh);color:white;font-weight:400;font-variant-numeric:tabular-nums}button{border:0;border-radius:22px;background:#f6d499;padding:8px 26px;font:600 15px system-ui;cursor:pointer}span{max-width:88vw;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}</style><span id="miniName"></span><strong dir="ltr" id="miniTime"></strong><button id="miniGo"></button>'
 mini.document.getElementById('miniGo').onclick=()=>$('go').click()
 $('studio').close();paintMini()
 }catch{toast(L('تعذر فتح النافذة. اسمح بالنوافذ المنبثقة.','Allow pop-ups to open the mini timer.'))}
}
addEventListener('pagehide',()=>{if(mini&&!mini.closed)mini.close()})
setInterval(()=>{if(mini&&!mini.closed){if(document.hidden)update(false);paintMini()}},250)
function announce(){
 if(pref('notify','0')!=='1'||!('Notification'in window)||Notification.permission!=='granted')return
 const body=pomo?(states[0].complete?L('اكتملت الجولات','Cycle complete'):states[0].break?L('حان وقت الراحة','Time for a break'):L('بدأ التركيز','Focus has started')):tr('انتهى وقت المؤقّت')
 const options={body,icon:'./icon-192.png',tag:'lahza-session'}
 try{if(navigator.serviceWorker?.controller)navigator.serviceWorker.ready.then(reg=>reg.showNotification('Lahza',options)).catch(()=>{})
 else new Notification('Lahza',options)}catch{}
}
function snapshot(){
 flush();for(const a of list){logClock(a,a);logClock(a.pomo,a)}
 const tasks=list.map(a=>{const item=structuredClone(a);holdTask(item);return item})
 return {app:'lahza',version:2,tasks,history:logs(),goal:totals().goal}
}
function checkData(data){
 if(!data||data.app!=='lahza'||data.version!==2||!Array.isArray(data.tasks)||!Array.isArray(data.history)||data.tasks.length>3000||data.history.length>8000||!data.history.every(validEntry)||!Number.isInteger(data.goal)||data.goal<1||data.goal>1440)throw Error('Invalid backup')
 const unique=new Set()
 for(const t of data.tasks){
 if(!validClock(t,true)||typeof t.title!=='string'||!t.title.trim()||t.title.length>100||typeof t.id!=='string'||!/^[a-z0-9]{1,80}$/i.test(t.id)||unique.has(t.id)||t.start!==null||typeof t.done!=='boolean'||typeof t.high!=='boolean'||(t.pomo&&(!validCycle(t.pomo)||t.pomo.start!==null||typeof t.pomo.complete!=='boolean'||typeof t.pomo.break!=='boolean'))||(t.project!=null&&(typeof t.project!=='string'||t.project.length>40))||(t.color!=null&&(!Number.isInteger(t.color)||!colors[t.color])))throw Error('Invalid task')
 unique.add(t.id)
 }
 return data
}
function applyData(data){
 checkData(data)
 if(list.some(busy)||base.start!==null||states[1].start!==null||solo.start!==null){alert(L('أوقف المؤقّتات مؤقتًا قبل الاستعادة.','Pause all timers before restoring.'));return false}
 if(!confirm(L('استبدال بيانات الجهاز بنسخة تضم ','Replace this device’s data with ')+data.tasks.length+L(' مهمة و',' tasks and ')+data.history.length+L(' فترة تركيز؟',' focus intervals?')))return false
 const old=snapshot()
 function put(d){localStorage.setItem('lahza.history',JSON.stringify(d.history));localStorage.setItem(key,JSON.stringify(d.tasks));localStorage.setItem('lahza.goal',String(d.goal))}
 try{put(data)}catch{put(old);throw Error()}
 return true
}
function toolbox(panel){
 panel.append(heading(L('أثناء العمل','While you work')),box(button(L('وضع سينمائي','Cinema mode'),toggleCinema),button(window.documentPictureInPicture?L('مؤقّت عائم','Floating timer'):L('نافذة صغيرة','Mini window'),floatClock)))
 const notify=button('',async()=>{
 if(pref('notify','0')==='1'){savePref('notify','0');studioPage();return}
 try{
 if(!('Notification'in window)||await Notification.requestPermission()!=='granted')throw Error()
 savePref('notify','1');studioPage()
 }catch{alert(L('الإشعارات غير متاحة أو غير مسموحة.','Notifications unavailable or blocked.'))}
 })
 notify.textContent=(pref('notify','0')==='1'?L('إيقاف الإشعارات','Disable notifications'):L('تفعيل الإشعارات','Enable notifications'))
 panel.append(box(notify,button(L('ملء الشاشة','Full screen'),()=>{$('studio').close();$('full').click()})))
 panel.append(heading(L('نسخة احتياطية','Backup')),hint(L('المهام وإعدادات الجولات والهدف وسجل التركيز.','Includes tasks, cycle settings, goal and focus history.')))
 const input=node('input');input.type='file';input.accept='.json';input.hidden=true
 input.onchange=async()=>{
 const f=input.files[0];if(!f)return
 try{if(f.size>4500000)throw Error();if(applyData(JSON.parse(await f.text())))location.reload()}
 catch{alert(L('تعذر استعادة هذا الملف. راجع صيغته ومساحة التخزين.','Cannot restore this file. Check format and available storage.'))}
 input.value=''
 }
 panel.append(input,box(button(L('تصدير','Export JSON'),()=>download(new Blob([JSON.stringify(snapshot())],{type:'application/json'}),'Lahza-backup.json')),button(L('استعادة','Restore'),()=>input.click())))
 cloudControls(panel)
 panel.append(heading(L('اختصارات','Shortcuts')))
 for(const [k,v] of [['Space',L('تشغيل أو إيقاف','Start or pause')],['C / Esc',L('سينما أو خروج','Cinema or exit')],['P',L('مؤقّت مصغّر','Mini timer')],['M',L('كتم التنبيه','Mute alarm')],['S',L('تقدّمي','Progress')],['← →',L('تغيير الساعة','Switch clock')]])panel.append(box(node('kbd','',k),node('span','',v)))
}
function studioSync(){
 $('studioButton').title=L('مساحتك · الإحصائيات والصوت والأدوات','Your space · progress, audio and tools')
 $('exitCinema').textContent=L('خروج','Exit')
 if(cinema)wake()
 if($('studio').open&&pane==='stats'&&$('studioNav').childElementCount&&!$('studioContent').contains(document.activeElement))studioPage()
 paintMini()
}


// Project a rotating four-column brass frame and a curved glass surface.
let sculpt=pref('glass','0')==='1',azimuth=.49
function sculpture(p,flow,t){
 const yaw=azimuth+(flow?.09*Math.sin(t/7000):0),tilt=.137
 function point(x,y,z){
  const k=920/(920-z)
  return [x*k,(y+z*tilt)*k]
 }
 function disc(y,r,h){
  const width=r*Math.sqrt(1+r*r/846400)
  const top=point(0,y,-r)[1],bot=point(0,y,r)[1]
  const rim=grad(-width,0,width,0,metal)
  g.fillStyle=rim;g.fillRect(-width,(top+bot)/2,width*2,h)
  oval(0,(top+bot)/2+h,width,Math.abs(bot-top)/2,rim,'#efcf8d',1)
  oval(0,(top+bot)/2,width,Math.abs(bot-top)/2,grad(0,top,0,bot,['#f4d59d','#45260f','#bb7d40','#fff0b1']),'#fff2bf')
  oval(0,(top+bot)/2,width*.91,Math.abs(bot-top)*.44,'#49301d','#dca260')
 }
 const pillars=Array.from({length:4},(_,i)=>[101*Math.cos(yaw+i*pi/2),101*Math.sin(yaw+i*pi/2)]).sort((a,b)=>a[1]-b[1])
 function pillar([x,z]){
  const [X,Y]=point(x,-144,z),end=point(x,139,z)[1],w=4*920/(920-z)
  const gold=grad(X-w,0,X+w,0,metal)
  g.fillStyle=gold;g.fillRect(X-w,Y,w*2,end-Y)
  for(const y of [Y+14,end-14]){
   g.fillRect(X-w-1,y-14,w*2+2,28)
   for(const r of [-10,0,9])oval(X,y+r,w+2,2,gold,'#895830',.5)
  }
 }
 oval(0,168,124,18,'#00000021')
 disc(138,112,10)
 pillars.slice(0,2).forEach(pillar)
 shape(bulb,grad(-78,0,78,0,['#cedeffb0','#4b9bbc22','#10233839','#305a722a','#daf6ffab']),'#f9edcef0',1.5)
 g.save();g.clip(bulb);sandScene(p,flow,t)
 // Glass rim highlights trace the normal at each latitude of the bulb.
 for(const sign of [-1,1]){
  for(const [s,width,c] of [[-1.28,.07,'#fff9e8ba'],[-.89,.105,'#fffdf886'],[-.62,.025,'#ffffffe0'],[.98,.064,'#fffefa90'],[1.34,.045,'#a8dffdbe']]){
   const path=new Path2D()
   for(const edge of [1,-1])for(let j=0;j<=124;j+=2){
    const y=6+(edge>0?j:124-j),r=radii[y]
    const a=s+.22*Math.sin(yaw*2+y/75)+edge*width*Math.sin(pi*(y-6)/124)
    const [X,Y]=point(r*Math.sin(a),sign*y,r*Math.cos(a))
    path.lineTo(X,Y)
   }
   shape(path,c)
  }
 }
 g.restore()
 pillars.slice(2).forEach(pillar)
 disc(-157,112,12)
}
$('art').addEventListener('pointermove',e=>{
 if(!sculpt||style||reduce.matches||e.pointerType==='touch')return
 const rect=$('art').getBoundingClientRect()
 azimuth=.48+.65*((e.clientX-rect.left)/rect.width-.5)
 if(active().start===null)draw(mode?active().ms%60000/60000:active().ms/active().duration,false,active().ms,0)
})
const sceneList=[
 ['classic','قمم','Peaks','#0b1931,#446489'],
 ['rain','مطر','Rain','#16304e,#5a788d'],
 ['forest','غابة','Forest','#143446,#387269'],
 ['ocean','بحر','Sea','#185589,#66bdbc'],
 ['sunset','غروب','Sunset','#513055,#de8459']
]
let scene=pref('scene','classic')
function landscape(){
 const layer=$('weather');layer.replaceChildren()
 if(scene==='classic')return
 const c=node('canvas'),w=c.width=Math.floor(innerWidth*1.25),h=c.height=Math.floor(innerHeight*1.25),ctx=c.getContext('2d'),r=randomizer(362)
 layer.append(c)
 const fade=ctx.createLinearGradient(0,0,0,h)
 const palette={forest:['#1648330d','#22876d40'],rain:['#142e4438','#61859f50'],sunset:['#b639530b','#e6623733','#e8805877','#93403a44'],ocean:['#128dbc0d','#1c9dbe38']}[scene]
 if(!palette)return
 palette.forEach((s,i)=>fade.addColorStop(i/(palette.length-1),s))
 ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
 if(scene==='rain')for(let i=0;i<2;i++){
  const a=node('i');a.style.animationDuration=2.7-i*1.1+'s';a.style.opacity=.45+.3*i;a.style.backgroundSize=(47+29*i)+'px '+(43+i*14)+'px';layer.append(a)
 }
 if(scene==='forest'){
  for(let j=0;j<3;j++)for(let i=0;i<150;i++){
   const x=w*r(),edge=Math.abs(x/w-.5)*2,y=h*(.95+.035*j-.25*edge**4),s=(.05+.23*edge**5)*h*(.3+r()*.8)
   ctx.fillStyle=(day?['#58847880','#39676090','#244a4cd0']:['#172e3899','#102c35bf','#081923ee'])[j]
   ctx.beginPath();ctx.moveTo(x,y-s)
   for(let k=0;k<9;k++){
    const a=y-s+s*(k+1)/9,b=s*(k+3)/64
    ctx.lineTo(x+b,a);ctx.lineTo(x+.35*b,a-.03*s)
   }
   ctx.lineTo(x+s*.12,y+h*.1);ctx.lineTo(x-s*.12,y+h*.1)
   for(let k=8;k>=0;k--){
    const a=y-s+s*(k+1)/9,b=s*(k+3)/64
    ctx.lineTo(x-b,a);ctx.lineTo(x-.35*b,a-.03*s)
   }
   ctx.fill()
  }
 }
 if(scene==='ocean'){
  for(let k=0;k<5;k++){
   const wave=node('div','wave')
   wave.style.setProperty('--n',k);layer.append(wave)
  }
 }
 if(scene==='sunset'||scene==='forest')layer.append(node('div','sceneMist '+scene))
 if(!reduce.matches)layer.animate([{opacity:.15},{opacity:1}],{duration:540})
}
document.addEventListener('visibilitychange',()=>$('weather').classList.toggle('off',document.hidden))
function scenes(panel){
 panel.append(heading(L('اختر الأجواء','Choose an atmosphere')))
 const grid=node('div','scenes')
 for(const [id,ar,english,paint] of sceneList){
 const b=button(L(ar,english),()=>{scene=id;savePref('scene',id);landscape();studioPage()})
 b.style.backgroundImage='linear-gradient(150deg,'+paint+')'
 b.setAttribute('aria-pressed',scene===id);grid.append(b)
 }
 panel.append(grid,heading(L('الساعة الرملية','Hourglass')))
 const row=box()
 for(const yes of [false,true]){
 const b=button(yes?L('مجسّمة','3D frame'):L('كلاسيكية','Classic'),()=>{
 sculpt=yes;savePref('glass',yes?'1':'0');style=0;savePref('clock','0');$('studio').close();update()
 })
 b.setAttribute('aria-pressed',sculpt===yes);row.append(b)
 }
 panel.append(row,button(L('وضع سينمائي','Cinema mode'),toggleCinema,'primary'))
}



const channels=['rain','sea','cafe','fire'].map(id=>{
 const track=new Audio();track.loop=true
 track.volume=Number(pref('vol.'+id,'35'))/100
 return {id,track,name:''}
})
function soundStudio(panel){
 panel.append(heading(L('جرس الانتهاء','End chime')))
 const bells=box()
 for(const [rate,ar,label] of [['0.75','دافئ','Warm'],['1','كريستال','Crystal'],['1.25','لامع','Bright']]){
 const b=button(L(ar,label),()=>{
 savePref('bell',rate)
 if(sound){silence();unlock();if(audio){ringing=chime(audio);ringing.src.stop(audio.currentTime+1.24)}}
 studioPage()
 })
 b.setAttribute('aria-pressed',pref('bell','1')===rate);bells.append(b)
 }
 panel.append(bells,hint(sound?L('اضغط للمعاينة. الجرس يتكرر ١٠ ثوانٍ عند الانتهاء.','Tap to preview. The alarm repeats for 10 seconds.'):L('الجرس مكتوم. فعّله من أعلى الصفحة.','The alarm is muted. Enable it in the header.')))
 panel.append(heading(L('مزج الأصوات','Ambient mixer')),hint(L('اختار ملفات من جهازك للجلسة. تفضل محلية وتشتغل في حلقة لحد ما توقفها أو تقفل الصفحة.','Choose your own files for this session. Audio stays on this device and loops until stopped or the page closes.')))
 const labels=L(['مطر','بحر','مقهى','مدفأة'],['Rain','Sea','Café','Fire'])
 channels.forEach((channel,i)=>{
 const {track,id}=channel,label=labels[i],f=node('input')
 f.type='file';f.hidden=true;f.accept='audio/*'
 const play=button('',async()=>{
 if(!track.src){f.click();return}
 if(!track.paused){track.pause();sync();return}
 try{await track.play();sync()}catch{alert(L('تعذّر تشغيل الملف. جرّب ملفًا آخر.','Unable to play. Choose another file.'))}
 })
 const sync=()=>{play.textContent=label+' · '+(!track.src?L('اختيار','Load'):track.paused?L('تشغيل','Play'):L('إيقاف','Pause'));play.setAttribute('aria-pressed',!track.paused)}
 sync()
 f.onchange=()=>{
 const file=f.files[0];if(!file)return
 track.pause();if(track.src)URL.revokeObjectURL(track.src)
 track.src=URL.createObjectURL(file);channel.name=file.name
 studioPage()
 }
 const volume=node('input');volume.type='range';volume.min=0;volume.max=100;volume.value=Math.round(track.volume*100)
 volume.setAttribute('aria-label',label+L(' · مستوى الصوت',' · volume'))
 volume.oninput=()=>{track.volume=Number(volume.value)/100;savePref('vol.'+id,volume.value)}
 const row=box(play,volume)
 if(track.src){const swap=button(L('تغيير','Change'),()=>f.click());swap.title=channel.name;row.append(swap)}
 panel.append(f,row)
 })
 panel.append(button(L('إيقاف الكل','Pause all'),()=>{channels.forEach(c=>c.track.pause());studioPage()}))
}

function shareBox(panel,hash){
 const url=home+hash
 const output=node('textarea');output.readOnly=true;output.value=url;output.dir='ltr'
 output.setAttribute('aria-label',L('رابط المشاركة','Share link'))
 const copy=button(L('نسخ الرابط','Copy link'),async()=>{
 try{await navigator.clipboard.writeText(url);copy.textContent=L('تم النسخ','Copied')}
 catch{output.select();copy.textContent=L('انسخ النص المحدد','Copy selected text')}
 })
 const row=box(copy)
 if(navigator.share)row.append(button(L('مشاركة','Share'),()=>navigator.share({title:'Lahza',url}).catch(()=>{})))
 panel.replaceChildren(output,row)
}
function sharing(panel){
 const minutes=node('input');minutes.type='number';minutes.min=1;minutes.max=180;minutes.value=25;minutes.setAttribute('aria-label',L('مدة الغرفة بالدقائق','Room minutes'))
 const invitation=node('div'),profile=node('div')
 panel.append(heading(L('غرفة تركيز','Focus room')),hint(L('ابدأ مع أصحابك بنفس وقت الانتهاء. كل واحد يتحكم في مؤقّته محليًا.','Share a finish time with friends. Each person controls their own timer.')))
 panel.append(box(minutes,button(L('إنشاء دعوة الآن','Create invite now'),()=>{
 if(!minutes.value||!minutes.reportValidity())return
 const hash='#room='+Date.now()+'.'+minutes.value
 shareBox(invitation,hash)
 invitation.append(button(L('دخول الغرفة','Join room'),()=>joinRoom(hash),'primary'))
 })),invitation)
 const alias=node('input');alias.autocomplete='nickname';alias.maxLength=40;alias.placeholder=L('اسم العرض','Display name');alias.value=pref('alias','');alias.dir='auto'
 alias.setAttribute('aria-label',alias.placeholder)
 const include=node('input');include.type='checkbox';include.style.cssText='width:auto;display:inline-block;vertical-align:middle;margin-inline-end:6px'
 const label=node('label');label.append(include,L('عرض دقائق اليوم والأيام المتتالية','Include today’s minutes and streak'))
 panel.append(heading(L('بطاقتك الشخصية','Personal profile')),hint(L('الرابط يعرض لقطة ثابتة يقدر أي شخص معاه الرابط يشوفها. لا يحتوي على أسماء المهام.','Anyone with the link can read this snapshot. Task names stay private.')),alias,label)
 const clear=()=>profile.replaceChildren()
 include.onchange=alias.oninput=clear
 panel.append(box(button(L('إنشاء رابط','Create link'),()=>{
 alias.required=true;if(!alias.value.trim()){alias.value='';alias.reportValidity();return}
 savePref('alias',alias.value.trim())
 const {today,time,streak}=totals()
 const info=[alias.value.trim(),today]
 if(include.checked)info.push(Math.floor(time(today)/60000),streak)
 shareBox(profile,'#profile='+encodeURIComponent(JSON.stringify(info)))
 }),button(L('حفظ صورة الإنجاز','Save progress card'),card)),profile)
}
function joinRoom(hash){
 const m=/^#room=(\d{13})\.(\d{1,3})$/.exec(hash),end=m&&Number(m[1])+Number(m[2])*60000
 if(!m||Number(m[1])>Date.now()+60000||Number(m[2])>180||Number(m[2])<1||end<=Date.now()){alert(L('الدعوة انتهت أو غير صالحة.','Expired or invalid invitation.'));return}
 if((active().start!==null||base.start!==null||base.ms>0)&&!confirm(L('استبدال المؤقّت الحالي بجلسة الغرفة؟','Replace your current timer with the room timer?')))return
 if(end<=Date.now())return
 $('studio').close();history.replaceState(null,'','#timer');enterRoute();unlock()
 const now=Date.now()
 Object.assign(base,{start:now,ms:0,duration:Math.max(1,end-now)})
 update()
}
function incoming(){
 const hash=location.hash
 if(hash==='#studio'){openStudio();return}
 if(!/^#(profile|room)=/.test(hash))return
 const title=$('studioHeader'),panel=$('studioContent')
 $('studioNav').replaceChildren();panel.replaceChildren()
 $('studioClose').title=L('إغلاق','Close')
 if(hash.startsWith('#room=')){
 title.textContent=L('دعوة لجلسة تركيز','Focus invitation')
 const m=/^#room=(\d{13})\.(\d{1,3})$/.exec(hash)
 const end=m&&Number(m[1])+Number(m[2])*60000
 if(m&&Number(m[2])>=1&&Number(m[2])<=180&&end>Date.now()&&+m[1]<=Date.now()+60000){
 panel.append(heading(L('نركّز سوا لحد ','Focus together until ')+new Date(end).toLocaleTimeString(en?'en':'ar-EG')),button(L('دخول الغرفة','Join room'),()=>joinRoom(hash),'primary'))
 }else panel.append(hint(L('الدعوة انتهت أو غير صالحة.','Expired or invalid invitation.')))
 }else{
 title.textContent=L('بطاقة لحظة','Lahza profile')
 try{
 if(hash.length>1100)throw Error()
 const info=JSON.parse(decodeURIComponent(hash.slice(9)))
 if(!Array.isArray(info)||![2,4].includes(info.length)||typeof info[0]!=='string'||info[0].length>40||!Number.isSafeInteger(info[1])||info[1]<0||info[1]>Date.now()+86400000||info.slice(2).some(n=>!Number.isInteger(n)||n<0||n>100000))throw Error()
 panel.append(heading(info[0]),hint(new Date(info[1]).toLocaleDateString(en?'en':'ar-EG')))
 if(info.length===4)panel.append(heading(info[2]+L(' دقيقة تركيز',' focus minutes')),hint(L('أيام متتالية · ','Streak · ')+info[3]))
 panel.append(hint(L('لقطة شاركها صاحب الرابط.','Snapshot provided by the sender.')))
 }catch{panel.append(hint(L('الرابط غير صالح.','Invalid link.')))}
 }
 $('studio').showModal()
}


function cloudControls(panel){
 if(location.origin!=='https://lahza.ampleanchovy512.chatgpt.site')return
 const controls=node('div'),status=hint('')
 panel.append(heading(L('المزامنة بين الأجهزة','Sync across devices')),hint(L('تقدر تحفظ نسخة من مهامك وسجلّك وهدفك في حسابك وتستعيدها يدويًا على جهاز تاني.','Manually save tasks, history and goal to your account and restore them on another device.')),controls,status)
 const auth=signIn=>{
 const a=node('a','',signIn?L('تسجيل الدخول بحساب ChatGPT','Sign in with ChatGPT'):L('تسجيل الخروج','Sign out'))
 a.target='_top';a.href=(signIn?'/signin-with-chatgpt':'/signout-with-chatgpt')+'?return_to=%2F%23studio'
 return a
 }
 let revision=null
 async function run(method){
 if(method==='PUT'&&revision&&!confirm(L('استبدال النسخة السحابية ببيانات هذا الجهاز؟','Replace your cloud copy with this device’s data?')))return
 if(method==='DELETE'&&!confirm(L('مسح النسخة السحابية فقط؟','Delete only your cloud backup?')))return
 controls.replaceChildren();status.textContent=L('جاري الاتصال…','Connecting…')
 try{
 const response=await fetch('/api/backup',{method,cache:'no-store',headers:method==='GET'?{}:{'Content-Type':'application/json','X-Lahza-Revision':revision||'new'},body:method==='PUT'?JSON.stringify(snapshot()):undefined})
 if(response.status===401){status.textContent='';controls.append(auth(true));return}
 if(!response.ok)throw Error(String(response.status))
 const result=await response.json()
 if(!controls.isConnected)return
 revision=result.revision
 const row=box(button(L('حفظ في الحساب','Save to account'),()=>run('PUT')))
 if(result.data||method==='PUT'){
 row.append(button(L('استعادة من الحساب','Restore from account'),async()=>{
 try{
 const res=await fetch('/api/backup',{cache:'no-store'})
 if(!res.ok)throw Error()
 const latest=await res.json()
 if(latest.revision!==revision){await run('GET');return}
 if(applyData(latest.data))location.reload()
 }catch{status.textContent=L('تعذّرت الاستعادة.','Restore failed.')}
 }),button(L('مسح السحابة','Delete cloud copy'),()=>run('DELETE')))
 }
 controls.append(row,auth(false))
 status.textContent=method==='GET'?(result.data?L('نسخة سحابية متاحة','Cloud copy available'):L('مفيش نسخة محفوظة','No saved backup')):method==='PUT'?L('تم الحفظ','Saved'):L('تم مسح النسخة','Cloud copy deleted')
 }catch(err){
 status.textContent=err.message==='409'?L('النسخة اتغيّرت من جهاز آخر. افتحها من جديد قبل الحفظ.','Another device changed your backup. Reconnect before saving.'):L('تعذر الاتصال بالحساب. النسخة المحلية متاحة.','Account unavailable. Local backup is still available.')
 connect()
 }
 }
 function connect(){controls.replaceChildren(button(L('فتح حسابي','Connect account'),()=>run('GET')))}
 connect()
}
