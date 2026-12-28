// Local workspace. Private extras deliberately stay outside the cloud snapshot.
const workspace=(()=>{
const dialog=$('workspace'),body=$('workBody'),nav=$('workNav')
const defaults=()=>({notes:{},order:[],queue:[],templates:[],journal:[],weekly:300,mixes:[],name:''})
let data=load(),page='board',selected='',dbPromise,backupTimer,activeQueue='',dragged=''
function load(){
 const value=jsonPref('desk3',null)
 return valid(value)?{...defaults(),...value}:defaults()
}
function valid(d){
 return !!d&&typeof d==='object'&&typeof d.name==='string'&&Number.isInteger(d.weekly)&&d.weekly>0&&d.weekly<=10080&&
 ['order','queue'].every(k=>Array.isArray(d[k])&&d[k].every(id=>typeof id==='string'&&/^[a-z0-9]+$/i.test(id)))&&
 d.name.length<=36&&Array.isArray(d.templates)&&d.templates.every(t=>t&&['focus','rest','rounds'].every((k,i)=>Number.isInteger(t[k])&&t[k]>0&&t[k]<=[180,60,12][i])&&typeof t.title==='string'&&t.title.length<=40)&&
 Array.isArray(d.journal)&&d.journal.every(j=>j&&typeof j.title==='string'&&typeof j.note==='string'&&j.note.length<=2000&&Number.isSafeInteger(j.at)&&Number.isInteger(j.rating)&&j.rating>=1&&j.rating<=5)&&
 Array.isArray(d.mixes)&&d.mixes.every(m=>m&&typeof m.name==='string'&&m.levels&&typeof m.levels==='object'&&Object.values(m.levels).every(v=>Number.isFinite(v)&&v>=0&&v<=1))&&
 d.notes&&typeof d.notes==='object'&&!Array.isArray(d.notes)&&Object.entries(d.notes).every(([k,v])=>/^[a-z0-9]+$/i.test(k)&&v&&typeof v.note==='string'&&Array.isArray(v.steps)&&v.steps.every(x=>x&&typeof x.title==='string'&&typeof x.done==='boolean')&&[0,1,7].includes(v.repeat)&&Number.isFinite(v.due))
}
function meta(id){
 if(!Object.hasOwn(data.notes,id))data.notes[id]={note:'',repeat:0,due:0,steps:[],doing:false}
 return data.notes[id]
}
function save(){
 try{localStorage.setItem('lahza.desk3',JSON.stringify(data))}catch{warn()}
 changed()
}
function database(){
 return dbPromise??=new Promise((resolve,reject)=>{
  const req=indexedDB.open('lahza-device',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('items')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
}
async function device(k,v){
 const db=await database()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('items',v===undefined?'readonly':'readwrite'),s=tx.objectStore('items')
  const req=v===undefined?s.get(k):v===null?s.delete(k):s.put(v,k)
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
let backing=false,again=false,failed=false,copying=false
function changed(){
 if(copying)return
 if(!backupTimer)backupTimer=setTimeout(backup,1800)
}
function fullCopy(){return {...snapshot(),local:structuredClone(data)}}
async function backup(){
 clearTimeout(backupTimer);backupTimer=0
 if(backing){again=true;return}
 backing=true
 try{
  const prior=await device('versions')||[],now=Date.now()
  copying=true
  const copy=fullCopy()
  copying=false
  if(!prior.length&&!copy.tasks.length&&!copy.history.length&&sameValue(copy.local,defaults()))return
  if(prior.length&&sameValue(prior[0].copy,copy))return
  if(prior.length>1&&now-prior[0].at<900000)prior.shift()
  await device('versions',[{at:now,copy},...prior.slice(0,9)])
  failed=false
 }catch{failed=true}
 finally{copying=false;backing=false;if(again){again=false;changed()}}
}
function restoreCopy(copy){
 if(copy.local&&!valid(copy.local))throw Error('Invalid workspace')
 const old=snapshot()
 if(!applyData(copy))return false
 try{if(copy.local)localStorage.setItem('lahza.desk3',JSON.stringify(copy.local))}
 catch(err){installBackup(old);throw err}
 return true
}
const action=(t,f,primary=false)=>button(t,f,primary?'primary':'')
const label=(t,input)=>{const l=node('label');l.append(node('span','',t),input);return l}
function field(type,value,title,max=100){
 const x=node('input');x.type=type;x.value=value;x.placeholder=title;x.maxLength=max;x.setAttribute('aria-label',title);return x
}
function pick(text,checked,click){
 const b=action(text,click);b.setAttribute('aria-pressed',checked);return b
}
const titles=()=>({board:L('لوحتي','Board'),day:L('يومي','Day plan'),reports:L('تحليل','Insights'),awards:L('إنجازات','Awards'),journal:L('يومياتي','Journal'),settings:L('تخصيص','Personalize')})
function open(id='board',key=''){
 if($('studio').open)$('studio').close()
 if(!$('tasks').hidden)openList(false)
 page=id;selected=key
 if(!dialog.open)dialog.showModal()
 paint()
}
function paint(){
 $('workTitle').textContent=titles()[page]||L('لحظة','Lahza')
 $('workClose').title=L('إغلاق','Close')
 nav.replaceChildren()
 for(const [id,text] of Object.entries(titles()))nav.append(pick(text,page===id,()=>open(id)))
 body.replaceChildren();body.scrollTop=0
 ;({board,day:planner,reports,awards,journal,settings,palette})[page]()
}
$('workClose').onclick=()=>dialog.close()
$('boardOpen').onclick=()=>open()
$('workOpen').onclick=()=>open('palette')
function syncLabels(){
 $('boardOpen').textContent=L('لوحة المهام والتخطيط','Board & daily plan')
 $('workOpen').textContent=L('مساحة العمل','Workspace')
 $('workOpen').title=L('بحث وأوامر · Ctrl + K','Search commands · Ctrl + K')
}
const ordered=()=>[...list].sort((a,b)=>{
 const rank=id=>{const i=data.order.indexOf(id);return i<0?1e6:i}
 return rank(a.id)-rank(b.id)
})
function completed(a){
 const m=meta(a.id);m.doing=false
 if(a.done){
  data.queue=data.queue.filter(id=>id!==a.id)
  if(m.repeat)m.due=midnight(Date.now(),m.repeat)
 }else m.due=0
 save()
}
function recurring(){
 const ready=list.filter(a=>a.done&&data.notes[a.id]?.repeat&&meta(a.id).due>0&&meta(a.id).due<=Date.now())
 if(!ready.length)return
 for(const a of ready){
  const m=meta(a.id),id=a.id+'r'+m.due.toString(36)
  const next=id.length<=80?id:'r'+m.due.toString(36)+a.id.slice(-40)
  if(!list.some(v=>v.id===next)){
   list.unshift({id:next,title:a.title,project:a.project||'',color:a.color||0,high:a.high,duration:a.duration,start:null,ms:0,done:false})
   data.notes[next]={...structuredClone(m),due:0,steps:m.steps.map(x=>({...x,done:false}))}
  }
  m.repeat=m.due=0
 }
 write();save();render()
}
function stage(a){return a.done?2:busy(a)||meta(a.id).doing?1:0}
const lanes=()=>L(['للعمل','قيد التنفيذ','اكتملت'],['To do','In progress','Done'])
function move(id,to,before){
 const a=list.find(t=>t.id===id)
 if(!a||id===before)return
 if(a.done!==(to===2))finish(a)
 if(to===0&&busy(a)){holdTask(a);write();update()}
 meta(id).doing=to===1
 const ids=ordered().map(t=>t.id).filter(k=>k!==id)
 let i=ids.indexOf(before)
 if(i<0)i=ids.length
 ids.splice(i,0,id);data.order=ids;save();paint()
}
function drop(el,to,before){
 el.ondragover=e=>{if(dragged){e.preventDefault();e.stopPropagation();el.classList.add('over')}}
 el.ondragleave=()=>el.classList.remove('over')
 el.ondrop=e=>{e.preventDefault();e.stopPropagation();el.classList.remove('over');move(dragged,to,before);dragged=''}
}
function shift(ids,i,step){
 const j=i+step
 if(j<0||j>=ids.length)return
 ;[ids[i],ids[j]]=[ids[j],ids[i]]
}
function arrows(seq,id,fn){
 const i=seq.indexOf(id),row=box()
 for(const n of [-1,1]){
  const b=action(n<0?'↑':'↓',()=>{shift(seq,i,n);fn(seq);save();paint()})
  b.title=n<0?L('لأعلى','Move up'):L('لأسفل','Move down')
  b.disabled=i+n<0||i+n>=seq.length;row.append(b)
 }
 return row
}
function board(){
 const a=list.find(x=>x.id===selected)
 if(a){details(a);return}
 const top=box(action(L('＋ مهمة','＋ Task'),()=>{dialog.close();openList(true);$('taskName').focus()},true),action(L('تخطيط اليوم','Plan today'),()=>open('day')))
 const grid=node('div','kanban')
 body.append(top,grid)
 lanes().forEach((name,i)=>{
  const col=node('div','lane'),items=ordered().filter(x=>stage(x)===i)
  col.append(heading(name+' · '+items.length));drop(col,i);grid.append(col)
  if(!items.length)col.append(hint(L('اسحب مهمة هنا','Drop a task here')))
  for(const t of items){
   const m=meta(t.id),card=node('div','ticket')
   card.dataset.task=t.id;card.draggable=true
   card.style.setProperty('--accent',colors[t.color]||colors[0])
   card.ondragstart=e=>{dragged=t.id;e.dataTransfer.setData('text/plain',t.id)}
   card.ondragend=()=>{dragged='';grid.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))}
   drop(card,i,t.id)
   const summary=[t.project,t.high?L('أولوية','Priority'):'',durationText(t.duration),m.repeat?L('متكررة','Repeats'):'',m.steps.length?m.steps.filter(x=>x.done).length+'/'+m.steps.length:''].filter(Boolean)
   card.append(button(t.title,()=>open('board',t.id),'taskLink'),hint(summary.join(' · ')))
   const controls=arrows(items.map(x=>x.id),t.id,seq=>{data.order=seq.concat(ordered().map(t=>t.id).filter(id=>!seq.includes(id)))})
   if(i!==2)controls.prepend(action(L('ابدأ','Start'),()=>launch(t.id),true))
   controls.append(action(i===2?L('إعادة فتح','Reopen'):i===1?L('إتمام','Finish'):L('للعمل الآن','Move to active'),()=>move(t.id,(i+1)%3)))
   card.append(controls);col.append(card)
  }
 })
}
function details(t){
 const m=meta(t.id)
 body.append(action(L('رجوع للوحة','Back to board'),()=>open()),heading(t.title))
 const row=box()
 lanes().forEach((n,i)=>row.append(pick(n,stage(t)===i,()=>move(t.id,i))))
 const note=node('textarea');note.value=m.note;note.maxLength=3000;note.rows=3
 note.oninput=()=>{m.note=note.value;save()}
 body.append(row,label(L('ملاحظات خاصة على الجهاز','Private device notes'),note),heading(L('المهام الفرعية','Subtasks')))
 const input=field('text','',L('خطوة جديدة','New step'))
 const add=()=>{if(input.value.trim()){m.steps.push({title:input.value.trim(),done:false});save();paint();$('newStep').focus()}}
 input.id='newStep';input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add()}}
 for(const [i,x] of m.steps.entries()){
  const c=node('input');c.type='checkbox';c.checked=x.done;c.onchange=()=>{x.done=c.checked;save()}
  const l=node('label','step');l.append(c,node('span','',x.title))
  body.append(box(l,action(L('حذف','Remove'),()=>{m.steps.splice(i,1);save();paint()})))
 }
 body.append(box(input,action(L('إضافة','Add'),add,true)),heading(L('بعد إتمام المهمة','After completion')))
 const buttons=box()
 for(const [days,name] of [[0,L('بدون تكرار','Once')],[1,L('يومي','Daily')],[7,L('أسبوعي','Weekly')]])buttons.append(pick(name,m.repeat===days,()=>{
  m.repeat=days;m.due=t.done&&days?midnight(Date.now(),days):0;save();paint()
 }))
 body.append(buttons)
 if(m.due)body.append(hint(new Date(m.due).toLocaleDateString(en?'en':'ar-EG')))
 if(!t.done)body.append(box(queueButton(t),action(L('بدء التركيز','Start focus'),()=>launch(t.id),true)))
}


function queueButton(t){
 const inQueue=data.queue.includes(t.id)
 return pick(inQueue?L('إزالة من الطابور','Remove from queue'):L('＋ الطابور','＋ Queue'),inQueue,()=>{
  if(inQueue)data.queue=data.queue.filter(id=>id!==t.id)
  else data.queue.push(t.id)
  save();paint()
 })
}
function closePanels(){
 dialog.close()
 if($('studio').open)$('studio').close()
 if(!$('tasks').hidden)openList(false)
}
function launch(id,queued=false){
 const t=list.find(x=>x.id===id&&!x.done)
 if(!t)return
 closePanels()
 activeQueue=queued?id:''
 history.pushState(null,'','#task='+id);route()
 meta(id).doing=true;save()
 if(task===t&&!busy(t))$('go').click()
}
function quick(minutes,plan){
 if([base,states[1],solo,...list].some(s=>s.start!==null||cycleRunning(s))&&!confirm(L('إيقاف الجلسة الحالية وبدء جلسة جديدة؟','Pause current session and start another?')))return
 closePanels();activeQueue=''
 if(states[1].start!==null){states[1].ms=elapsed(states[1]);states[1].start=null}
 pause(base)
 if(plan)solo=newCycle(plan)
 history.pushState(null,'',plan?'#pomodoro':'#timer');route()
 if(!plan)Object.assign(base,{ms:0,start:null,duration:minutes*60000})
 update();$('go').click()
}
function pendingTasks(){
 return data.queue.map(id=>list.find(t=>t.id===id&&!t.done)).filter(Boolean)
}
function ended(){
 if(!activeQueue||pendingTasks().length<2)ambience.fade()
 const id=task?.id
 if(!id||activeQueue!==id||pomo)return
 activeQueue=''
 data.queue=data.queue.filter(k=>k!==id);save()
 queueMicrotask(()=>{
  if(task?.id!==id||task.start!==null||task.ms!==task.duration)return
  if(!task.done)finish(task)
  const next=pendingTasks()[0]
  if(next){launch(next.id,true);toast(L('المهمة التالية · ','Up next · ')+next.title)}
 })
}
function planner(){
 const start=field('time',data.time||'09:00',L('بداية اليوم','Start time'))
 start.onchange=()=>{if(start.value){data.time=start.value;save();paint()}}
 const available=ordered().filter(t=>!t.done)
 const remaining=t=>Math.max(0,t.duration-elapsed(t))||t.duration
 const smart=action(L('ترتيب ذكي','Smart order'),()=>{
  data.queue=available.sort((a,b)=>Number(b.high)-Number(a.high)||remaining(a)-remaining(b)).map(t=>t.id)
  save();paint()
 })
 const queue=pendingTasks()
 body.append(box(label(L('بداية الخطة','Plan starts'),start),smart),hint(L('الأولوية العالية أولاً، ثم المهام الأقصر. الأوقات تقديرية. تشغيل الطابور يُتمّ كل مهمة تلقائيًا عند انتهاء وقتها ويبدأ التالية.','High priority first, then shortest remaining time. Times are estimates. Running the queue completes each timed task and starts the next automatically.')))
 const [h,m]=start.value.split(':').map(Number)
 let at=new Date().setHours(h||0,m||0,0,0)
 const time=n=>new Date(n).toLocaleTimeString(en?'en-GB':'ar-EG',{hour:'2-digit',minute:'2-digit'})
 if(queue.length){
  body.append(action(L('تشغيل الطابور','Run queue'),()=>launch(queue[0].id,true),true))
  for(const t of queue){
   const end=at+remaining(t)
   const row=arrows(queue.map(t=>t.id),t.id,seq=>data.queue=seq);row.classList.add('scheduleItem')
   row.prepend(node('b','',time(at)+' – '+time(end)),node('span','fill',t.title))
   row.append(queueButton(t));body.append(row);at=end
  }
 }
 body.append(heading(L('المهام المتاحة','Available tasks')))
 for(const t of available.filter(x=>!queue.includes(x)))body.append(box(node('span','fill',t.title),hint(durationText(remaining(t))),queueButton(t)))
 if(!available.length)body.append(action(L('إضافة مهمة','Add a task'),()=>{closePanels();openList(true)}))
 body.append(heading(L('بدء سريع','Quick start')),box(...[10,25,50].map(n=>action(durationText(n*60000),()=>quick(n)))))
 const presets=[{title:L('مذاكرة','Study'),focus:25,rest:5,rounds:4},{title:L('شغل','Work'),focus:50,rest:10,rounds:2},{title:L('قراءة','Read'),focus:20,rest:3,rounds:2}]
 body.append(heading(L('قوالب بومودورو','Pomodoro templates')))
 for(const [i,p] of [...presets,...data.templates].entries()){
  const row=box(node('b','fill',p.title),hint(p.focus+' + '+p.rest+' × '+p.rounds),action(L('ابدأ','Start'),()=>quick(0,p)))
  if(i>=3)row.append(action(L('حذف','Delete'),()=>{data.templates.splice(i-3,1);save();paint()}))
  body.append(row)
 }
 const title=field('text','',L('اسم القالب','Template name'),40)
 const inputs=[25,5,4].map((v,i)=>{
  const x=field('number',v,L(['تركيز','راحة','جولات'],['Focus','Break','Rounds'])[i]);x.min=1;x.max=[180,60,12][i];x.required=true;return x
 })
 title.required=true
 body.append(box(title,...inputs.map(x=>label(x.placeholder,x)),action(L('احفظ القالب','Save template'),()=>{
  if(![title,...inputs].every(x=>x.reportValidity())||!title.value.trim())return
  const [focus,rest,rounds]=inputs.map(x=>Number(x.value))
  data.templates.push({title:title.value.trim(),focus,rest,rounds});save();paint()
 })))
}
function palette(){
 const query=field('search','',L('ابحث عن أمر أو مهمة…','Search commands and tasks…')),results=node('div','commands')
 const actions=[
  ...Object.entries(titles()).map(([id,name])=>[name,()=>open(id)]),
  ...[5,10,25,50].map(n=>[L('ابدأ · ','Start · ')+durationText(n*60000),()=>quick(n)]),
  ...['stats','scene','audio','tools','share'].map((id,i)=>[L(['تقدمي','المشهد','الصوت','أدوات','مشاركة'],['Progress','Scene','Sound','Tools','Share'])[i],()=>{closePanels();openStudio(id)}]),
  [L('الهدوء','Zen'),()=>{closePanels();zen()}],[L('تنفّس','Breathe'),()=>{closePanels();breathing()}],
  [L('مؤقت عائم','Mini timer'),()=>{closePanels();floatClock()}],
  ...list.filter(t=>!t.done).map(t=>[t.title,()=>launch(t.id)])]
 query.oninput=()=>{
  const items=actions.filter(([name])=>name.toLowerCase().includes(query.value.trim().toLowerCase()))
  results.replaceChildren(...items.map(([name,fn])=>action(name,fn)))
  if(!items.length)results.append(hint(L('جرّب كلمة أخرى','Try another word')))
 }
 query.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing)results.querySelector('button')?.click()
  if(e.key==='ArrowDown')results.querySelector('button')?.focus()
 }
 results.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  const next=e.key==='ArrowUp'?e.target.previousElementSibling:e.target.nextElementSibling
  ;(next||query).focus()
 }
 body.append(query,results);query.oninput();query.focus()
}
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'&&!e.altKey&&!e.repeat){
  if(document.querySelector('dialog[open]:not(#workspace,#studio)'))return
  e.preventDefault();open('palette')
 }
},true)


let range=7
function metrics(){
 const {days,time,today,goal,streak}=totals()
 const sum=(n,offset=0)=>Array.from({length:n},(_,i)=>time(midnight(today,-offset-i))).reduce((a,b)=>a+b,0)
 const hours=Array(24).fill(0),start=midnight(today,1-range),now=Date.now()
 let end=0,count=0
 for(const [from,to] of logs().sort((a,b)=>a[0]-b[0])){
  const stop=Math.min(now,to)
  let t=Math.max(from,start,end)
  if(stop<=t)continue
  if(!count||t>end)count++
  end=stop
  while(t<stop){
   const d=new Date(t),h=d.getHours(),next=Math.min(stop,t+3600000-d.getMinutes()*60000-d.getSeconds()*1000-d.getMilliseconds())
   hours[h]+=next-t;t=next
  }
 }
 const total=sum(range),max=Math.max(...hours)
 const week=sum(7),last=sum(7,7),all=[...days.values()].reduce((v,d)=>v+d.total,0)
 return {sum,total,week,last,all,hours,avg:count?total/count:0,peak:max?pad(hours.indexOf(max))+':00':'—',today,time,goal,streak}
}
function tiles(rows){
 const grid=node('div','metrics')
 for(const [name,value] of rows){
  const el=node('div');el.append(hint(name),node('strong','',value));grid.append(el)
 }
 return grid
}
function reports(){
 const {total,week,last,hours,avg,peak,today,time,goal}=metrics()
 const periodName=L(['اليوم','آخر ٧ أيام','آخر ٣٠ يوم'],['Today','Last 7 days','Last 30 days'])
 const idx=[1,7,30].indexOf(range)
 const diff=week-last
 body.append(heading('Lahza  ·  '+periodName[idx]+'  ·  '+new Date().toLocaleDateString(en?'en':'ar-EG')),
 box(...[1,7,30].map((n,i)=>pick(periodName[i],idx===i,()=>{range=n;paint()}))),
 tiles([[L('التركيز','Focus'),durationText(total)],[L('متوسط الفترة المتصلة','Mean uninterrupted span'),durationText(avg)],[L('ساعة الذروة','Peak hour'),peak],[L('آخر أسبوع مقابل السابق','7 days vs previous'),(diff<0?'−':diff>0?'+':'')+durationText(Math.abs(diff))]]))
 const points=range===1?hours.map((ms,i)=>[pad(i)+':00',ms]):Array.from({length:range},(_,i)=>{
  const date=midnight(today,i+1-range)
  return [new Date(date).toLocaleDateString(en?'en-GB':'ar-EG',{month:'short',day:'numeric'}),time(date)]
 })
 const chart=node('div','focusChart'),detail=node('output','focusDetail'),max=Math.max(1,...points.map(v=>v[1]))
 for(const [name,value] of points){
  const describe=()=>{detail.textContent=name+' · '+durationText(value)}
  const b=button('',describe);b.title=name+' · '+durationText(value);b.setAttribute('aria-label',b.title);b.onfocus=b.onpointerenter=describe
  b.style.setProperty('--bar',Math.max(2,value/max*100)+'%')
  chart.append(b)
 }
 const scale=box(node('small','fill',points[0][0]),node('small','',points.at(-1)[0]));scale.dir='ltr'
 chart.children[points.findIndex(v=>v[1]===max)]?.click()
 if(!detail.textContent)chart.lastChild.click()
 body.append(chart,scale,detail,heading(L('تقويم التركيز · ١٢ أسبوع','Focus calendar · 12 weeks')))
 const calendar=node('div','calendar')
 for(let i=83;i>=0;i--){
  const date=midnight(today,-i),value=time(date)
  const name=new Date(date).toLocaleDateString(en?'en-GB':'ar-EG')+' · '+durationText(value)
  const b=button('',()=>{detail.textContent=name});b.title=name;b.setAttribute('aria-label',name)
  b.style.setProperty('--amount',Math.max(10,Math.min(100,value/(goal*600)))+'%')
  b.onfocus=b.onpointerenter=b.onclick;calendar.append(b)
 }
 const target=field('number',data.weekly,L('دقائق الأسبوع','Weekly minutes'));target.min=1;target.max=10080;target.required=true
 body.append(calendar,heading(L('هدف آخر ٧ أيام','Rolling weekly goal')+' · '+durationText(week)+' / '+durationText(data.weekly*60000)),
 box(target,action(L('حفظ هدف الأسبوع','Set weekly minutes'),()=>{if(target.reportValidity()){data.weekly=Number(target.value);save();paint()}}),
 action(L('طباعة أو حفظ PDF','Print or save PDF'),()=>window.print(),true)))
}
function awards(){
 const {all,time,today,goal,streak,week}=metrics()
 const xp=Math.floor(all/60000),daily=time(today)
 body.append(tiles([[L('المستوى','Level'),1+Math.floor(xp/300)],['XP',xp],[L('أيام متتالية','Day streak'),streak]]),hint(L('كل دقيقة تركيز بنقطة. كل ٣٠٠ نقطة ترفع مستواك.','One XP per focused minute. Level up every 300 XP.')))
 for(const [title,amount,target] of [[L('تحدي اليوم','Today’s challenge'),daily,goal],[L('تحدي الأسبوع','Weekly challenge'),week,data.weekly]]){
  const track=node('progress');track.max=target;track.value=amount/60000;track.setAttribute('aria-label',title)
  body.append(heading(title+' · '+durationText(amount)+' / '+durationText(target*60000)),track)
 }
 const cards=node('div','medals')
 for(const [earned,n] of [[xp>=1,L('أول دقيقة','First minute')],[xp>=60,L('ساعة كاملة','One hour')],[xp>=600,L('عشر ساعات','Ten hours')],[streak>=3,L('ثلاثة أيام','Three days')],[list.filter(t=>t.done).length>=5,L('خمس مهام','Five tasks')]]){
  const el=node('div',earned?'earned':'')
  el.append(node('strong','',earned?'✦':'◇'),node('span','',n),hint(earned?L('مكتسبة','Earned'):L('لم تكتمل','Locked')))
  cards.append(el)
 }
 body.append(cards,action(L('حفظ بطاقة للمشاركة','Save share card'),card,true))
}
let lastCheck=0
function celebrate(){
 const now=Date.now()
 if(now-lastCheck<10000)return
 lastCheck=now
 const today=midnight(now)
 if(pref('awardDay','')===String(today))return
 const {time,goal}=totals()
 if(time(today)<goal*60000)return
 savePref('awardDay',String(today))
 toast(L('✦ حققت هدفك اليوم','✦ Daily goal reached'))
 if(reduce.matches)return
 for(let i=0;i<16;i++){
  const star=node('span','awardStar','✦');document.body.append(star)
  const angle=i*Math.PI/8
  star.animate([{opacity:0,transform:'scale(.5)'},{opacity:1,offset:.25},{opacity:0,transform:'translate('+Math.cos(angle)*150+'px,'+Math.sin(angle)*150+'px) scale(.6)'}],{duration:1050,delay:i*17,easing:'ease-out'}).onfinish=()=>star.remove()
 }
}
function journal(){
 const title=field('text',task?.title||'',L('موضوع الجلسة','Session topic'))
 const note=node('textarea');note.placeholder=L('إيه اللي ساعدك تركز؟','What helped you focus?');note.maxLength=2000;note.rows=4;note.setAttribute('aria-label',note.placeholder)
 let rating=3
 const score=box()
 function ratings(){
  score.replaceChildren(...[1,2,3,4,5].map(n=>pick(String(n),rating===n,()=>{rating=n;ratings()})))
 }
 ratings()
 body.append(heading(L('تقييم التركيز من ٥','Rate your focus out of 5')),score,title,note,action(L('حفظ التقييم','Save reflection'),()=>{
  data.journal.unshift({title:title.value.trim(),note:note.value.trim(),rating,at:Date.now()})
  save();paint()
 },true))
 for(const [i,entry] of data.journal.entries()){
  const item=node('div','entry')
  item.append(heading((entry.title||L('جلسة','Session'))+' · '+entry.rating+'/5'),hint(new Date(entry.at).toLocaleString(en?'en':'ar-EG')),node('p','',entry.note),
  action(L('حذف','Delete'),()=>{if(confirm(L('حذف التقييم؟','Delete reflection?'))){data.journal.splice(i,1);save();paint()}}))
  body.append(item)
 }
}


let wakeLock,locking=false,installer=null
async function lock(){
 const wanted=data.awake&&active().start!==null&&!document.hidden
 if(!wanted){if(wakeLock)await wakeLock.release().catch(()=>{});wakeLock=null;return}
 if(locking||wakeLock||!navigator.wakeLock)return
 locking=true
 try{
  const sentinel=await navigator.wakeLock.request('screen')
  wakeLock=sentinel
  sentinel.onrelease=()=>{if(wakeLock===sentinel)wakeLock=null}
  if(!data.awake||active().start===null||document.hidden)await sentinel.release()
 }catch{toast(L('تعذر إبقاء الشاشة مضاءة','Screen wake lock unavailable'))}
 finally{locking=false}
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e})
addEventListener('appinstalled',()=>{installer=null;toast(L('تم التثبيت','App installed'))})
function welcome(){
 const h=new Date().getHours(),n=midnight(Date.now()),el=$('welcome')
 const quotes=L(['ابدأ بخطوة صغيرة.','اختار مهمة واحدة واديها وقتها.','خد نفس، وارجع بهدوء.','وقت الراحة جزء من خطتك.','كل دقيقة بتفرق.','سيب مساحة للتفكير.','ابدأ باللي تقدر عليه.'],['Start with one small step.','Give one task your full attention.','Take a breath and return gently.','Leave room for rest.','Every minute counts.','Make space to think.','Start with what you can.'])
 el.hidden=!data.name&&!data.quote
 el.replaceChildren()
 if(data.name)el.append(node('b','',(h<12?L('صباح الخير، ','Good morning, '):h<18?L('نهارك سعيد، ','Good afternoon, '):L('مساء الخير، ','Good evening, '))+data.name))
 if(data.quote)el.append(node('span','',quotes[Math.floor(n/86400000)%quotes.length]))
}
function zen(){
 closePanels()
 document.body.classList.toggle('zen')
 $('zenExit').hidden=!document.body.classList.contains('zen')
 $('zenExit').textContent=L('خروج','Exit')
}
$('zenExit').onclick=zen
$('zenExit').hidden=true
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('zen')&&!document.querySelector('dialog[open]'))zen()
})
let breathTimer
function breathing(){
 const d=$('breathe')
 if(d.open)return
 const orb=$('breathOrb')
 $('breathClose').textContent=L('إنهاء التمرين','End exercise')
 $('breathClose').onclick=()=>d.close()
 let phase=false
 const change=()=>{
  phase=!phase
  orb.textContent=phase?L('شهيق','Breathe in'):L('زفير','Breathe out')
  orb.classList.toggle('expand',phase)
  breathTimer=setTimeout(change,phase?4000:6000)
 }
 d.onclose=()=>{clearTimeout(breathTimer);orb.classList.remove('expand')}
 d.showModal();change()
}
function toggle(k,caption,fn){
 const b=pick(caption,!!data[k],()=>{
  data[k]=!data[k];b.setAttribute('aria-pressed',!!data[k]);save();fn?.()
 })
 return b
}
async function versions(container){
 try{
  const all=await device('versions')||[]
  container.append(hint(L('حتى ١٠ نسخ على هذا المتصفح. مسح بيانات الموقع يمسحها.','Up to 10 copies in this browser. Clearing site data removes them.')))
  if(!all.length)container.append(hint(L('لا توجد نسخ محفوظة بعد.','No copies saved yet.')))
  for(const v of all){
   container.append(box(node('span','fill',new Date(v.at).toLocaleString(en?'en':'ar-EG')),action(L('استعادة','Restore'),()=>{
    try{if(restoreCopy(v.copy))location.reload()}catch{alert(L('تعذرت الاستعادة','Unable to restore'))}
   })))
  }
 }catch{container.append(hint(L('التخزين المحلي غير متاح. استخدم تصدير JSON.','Local vault unavailable. Use JSON export.')))}
}
function settings(){
 const name=field('text',data.name,L('اسمك (اختياري)','Your name (optional)'),36)
 body.append(heading(L('لمستك الشخصية','Make it yours')),box(name,action(L('حفظ الاسم','Save name'),()=>{data.name=name.value.trim();save();welcome();paint()},true),toggle('quote',L('اقتباس اليوم','Daily quote'),welcome)))
 appearanceSettings(body)
 const controls=box(action(L('وضع الهدوء','Zen mode'),zen),action(L('تمرين تنفّس','Breathing exercise'),breathing))
 if(navigator.wakeLock)controls.append(toggle('awake',L('إبقاء الشاشة مضاءة','Keep screen awake'),lock))
 body.append(heading(L('تركيز','Focus')),controls,heading(L('التثبيت','Install')))
 if(matchMedia('(display-mode: standalone)').matches)body.append(hint(L('تستخدم التطبيق المثبّت','Running as an installed app')))
 else if(installer)body.append(action(L('تثبيت لحظة','Install Lahza'),async()=>{await installer.prompt();installer=null;paint()},true))
 else body.append(hint(L('على الهاتف استخدم قائمة المتصفّح أو زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». على الكمبيوتر اختار تثبيت من قائمة المتصفّح عند توفره.','On mobile, use Share or the browser menu and choose Add to Home Screen. On desktop, use Install in the browser menu if available.')))
 const container=node('div')
 body.append(heading(L('نسخ تلقائية على الجهاز','Automatic device backups')),box(action(L('حفظ نسخة','Save copy'),async()=>{
 await backup();paint();if(failed)alert(L('لم يتم الحفظ','Could not save'))
 }),action(L('تصدير JSON','Export JSON'),()=>download(new Blob([JSON.stringify(fullCopy())],{type:'application/json'}),'Lahza-local.json'))),container)
 versions(container)
}
function sync(){
 syncLabels();welcome();lock()
 if(activeQueue&&(activeQueue!==task?.id||pomo||task?.done))activeQueue=''
 $('breakBreath').hidden=!(pomo&&states[0].break)
 $('breakBreath').textContent=L('تنفّس','Breathe')
 if($('breakBreath').hidden&&$('breathe').open&&$('breathe').dataset.auto){$('breathe').close();delete $('breathe').dataset.auto}
 const done=!mode&&(pomo?states[0].complete:states[0].ms===states[0].duration)
 $('reflect').hidden=!done
 $('reflect').textContent=L('تقييم الجلسة','Reflect')
 $('queueStop').hidden=!activeQueue
 $('queueStop').textContent=L('إنهاء التتابع','Stop queue')
 if(done)celebrate()
}
$('queueStop').onclick=()=>{activeQueue='';sync()}
$('reflect').onclick=()=>open('journal')
$('breakBreath').onclick=()=>{$('breathe').dataset.auto='1';breathing()}
addEventListener('storage',e=>{if(e.key==='lahza.desk3'){data=load();welcome();if(dialog.open&&!body.contains(document.activeElement))paint()}})
document.addEventListener('visibilitychange',()=>{lock();if(document.hidden){if(backupTimer)backup()}else recurring()})
setInterval(()=>{if(!document.hidden){recurring();welcome();light();if(states[0].start!==null)celebrate()}},60000)


const themes=[
 ['midnight','منتصف الليل','Midnight','#284168','#edc784'],
 ['onyx','أسود وذهبي','Black gold','#25201e','#f2c269'],
 ['emerald','زمرد','Emerald','#144b46','#b5efd0'],
 ['royal','بنفسجي ملكي','Royal purple','#44296b','#d4baf8'],
 ['pearl','أبيض بسيط','Minimal white','#f9f6f0','#95511f']
]
function light(){
 const hour=new Date().getHours()+new Date().getMinutes()/60
 const sun=(1-Math.cos(hour*Math.PI/12))/2
 const overlay=$('lighting')
 overlay.style.opacity=data.autoLight?String(.13+.17*Math.abs(1-sun*2)):'0'
 overlay.style.background='radial-gradient(ellipse at '+(hour*100/24)+'% '+(75-sun*60)+'%, '+(sun>.7?'#e6faff':'#ffad5a')+',transparent 60%),linear-gradient(transparent,#0a0b37)'
}
function theme(id,change=true){
 const choice=themes.find(v=>v[0]===id)||themes[0]
 document.body.dataset.palette=choice[0]
 if(change){
  data.palette=choice[0];save()
  const target=id==='pearl'
  if(day!==target)$('theme').click()
 }
 light()
}
let imageURL
function wallpaper(file){
 if(imageURL)URL.revokeObjectURL(imageURL)
 imageURL=file?URL.createObjectURL(file):null
 $('localWallpaper').style.backgroundImage=file?'url("'+imageURL+'")':''
}
function appearanceSettings(container){
 const swatches=node('div','swatches')
 for(const [id,ar,english,bg,fg] of themes){
  const b=pick(L(ar,english),(data.palette||'midnight')===id,()=>{theme(id);paint()})
  b.style.setProperty('--sample',bg);b.style.setProperty('--touch',fg);swatches.append(b)
 }
 const input=field('file','',L('اختيار صورة','Choose image'))
 input.accept='image/jpeg,image/png,image/webp,image/avif'
 input.hidden=true
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return
  try{
   if(!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)||file.size>8388608)throw Error()
   const img=await createImageBitmap(file);img.close()
   await device('wallpaper',file);wallpaper(file)
   scene='classic';savePref('scene',scene);landscape();dialog.close()
  }catch{alert(L('اختار صورة صالحة لحد ٨ ميجابايت وتأكد من مساحة الجهاز.','Choose a valid image up to 8 MB and check storage.'))}
 }
 container.append(heading(L('الألوان والإضاءة','Colors & light')),swatches,input,box(toggle('autoLight',L('ضوء حسب الساعة','Time-based light'),light),action(L('خلفية من الجهاز','Local wallpaper'),()=>input.click()),action(L('إزالة الصورة','Remove photo'),async()=>{wallpaper(null);await device('wallpaper',null).catch(()=>{})})))
}
function skies(layer){
 if(!['aurora','space','rain','ocean'].includes(scene))return false
 const c=node('canvas','cosmos')
 const w=c.width=Math.min(2200,Math.round(innerWidth*1.35)),h=c.height=Math.min(1900,Math.round(innerHeight*1.35))
 const ctx=c.getContext('2d'),rng=randomizer(970)
 layer.append(c)
 if(scene==='rain'){
  for(let j=0;j<2;j++){
   const drops=node('canvas','droplets');drops.width=w;drops.height=h
   const g=drops.getContext('2d');g.lineCap='round'
   for(let i=0;i<1000;i++){
    const y=rng()*h,x=rng()*w,len=6+rng()*(j?26:12)
    g.strokeStyle=(day?'rgba(31,76,106,':'rgba(185,224,255,')+(.035+rng()*.22)+')'
    g.lineWidth=.6+rng();g.beginPath();g.moveTo(x,y);g.lineTo(x-len*.16,y+len);g.stroke()
   }
   const wrap=node('div','rainSheet')
   wrap.style.animationDuration=(j?1.7:2.6)+'s'
   const copy=drops.cloneNode();copy.getContext('2d').drawImage(drops,0,0)
   wrap.append(drops,copy);layer.append(wrap)
  }
  return true
 }
 if(scene==='ocean'){
  const sea=ctx.createLinearGradient(0,h*.77,0,h)
  sea.addColorStop(0,day?'#94cdd5':'#244967');sea.addColorStop(1,day?'#3e96ac':'#06152e')
  ctx.fillStyle=sea;ctx.fillRect(0,.77*h,w,.23*h)
  for(let i=0;i<3000;i++){
   const y=rng(),x=rng()*w
   ctx.fillStyle='rgba(233,252,255,'+rng()*(Math.abs(x/w-.2)<.03+.09*y?.45:.085)+')'
   ctx.fillRect(x,h*(.77+.23*y),rng()*(5+30*y),.55+y)
  }
  for(let n=0;n<4;n++){
   const wave=node('div','swell');wave.style.setProperty('--i',n);layer.append(wave)
  }
  return true
 }
 if(scene==='space'){
  ctx.fillStyle=day?'#b5cced40':'#03092780';ctx.fillRect(0,0,w,h)
  for(let i=0;i<3600;i++){
   const x=rng()*w,y=.8*h-.67*x*h/w+(rng()+rng()+rng()-1.5)*h*.39
   const size=.35+rng()**6*2.3
   ctx.fillStyle=(day?'rgba(39,68,129,':'rgba(206,227,255,')+(.18+.7*rng())+')'
   ctx.fillRect(x,y,size,size)
  }
  const nebula=node('div','nebula');layer.append(nebula)
 }else{
  for(let i=0;i<3;i++){
   const ribbon=node('div','aurora')
   ribbon.style.setProperty('--i',i)
   layer.append(ribbon)
  }
 }
 return true
}
function boot(){
 theme(data.palette,false)
 device('wallpaper').then(file=>{if(file)wallpaper(file)}).catch(()=>{failed=true})
 recurring();sync();changed()
}
return {boot,open,ended,sync,completed,changed,fullCopy,restoreCopy,skies,meta,metrics,backup,recurring,breathing,zen,
 get preferences(){return data},save}
})()

// Non-musical noise sources, synthesized on demand. No network, microphone or autoplay.
const ambience=(()=>{
const definitions=[
 ['fire','مدفأة','Fireplace'],['wind','رياح','Wind'],['storm','عاصفة','Storm'],['thunder','رعد','Thunder'],
 ['white','ضوضاء بيضاء','White noise'],['brown','ضوضاء بنية','Brown noise'],['pink','ضوضاء وردية','Pink noise']
]
function buffer(id){
 const sr=24000,duration=['white','pink','brown'].includes(id)?6:24
 const b=audio.createBuffer(1,sr*duration,sr),out=b.getChannelData(0),r=randomizer(713+id.charCodeAt(0))
 let low=0,mid=0,bass=0,pop=0,p0=0,p1=0,p2=0,energy=0
 for(let i=0;i<out.length;i++){
  const t=i/sr,n=r()*2-1
  low+=.038*(n-low);bass+=.013*(low-bass);mid+=.26*(n-mid)
  const phase=2*Math.PI*t/duration
  const gust=.5+.22*Math.sin(phase*4)+.18*Math.cos(phase*7)+.08*Math.sin(phase*17)
  const flash=(t+.8)%8
  const rumble=Math.min(1,flash*9)*Math.exp(-flash*.66)*(.8+.2*Math.sin(phase*21)+.14*Math.sin(phase*66))
  let v
  switch(id){
   case 'white':v=n;break
   case 'brown':v=low;break
   case 'pink':
    p0=.99765*p0+.099046*n;p1=.963*p1+.2965164*n;p2=.57*p2+1.0526913*n
    v=p0+p1+p2+.1848*n;break
   case 'fire':
    if(r()<.00029)pop=r()**4
    pop*=.989
    v=bass*.83+low*.23+mid*.042+n*pop*.48;break
   case 'wind':v=gust*(low-bass+.13*mid)+.55*bass;break
   case 'storm':v=(.29*mid+low)*gust+rumble*bass*3+.04*n;break
   case 'thunder':v=(bass+.18*low)*(.08+rumble)+.022*mid*Math.exp(-flash*6);break
  }
  out[i]=v;energy+=v*v
 }
 const gain=.061/Math.sqrt(energy/out.length)
 for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*gain)*Math.min(1,i/90,(out.length-1-i)/90)
 return b
}
function generator(id){
 const volume=Number(pref('vol.'+id,'30'))/100
 let src,bus,level=volume
 return {
  get paused(){return !src},
  get volume(){return level},
  set volume(v){level=v;if(bus)bus.gain.setTargetAtTime(v,audio.currentTime,.03)},
  play(){
   unlock()
   if(!audio)throw Error('Audio unavailable')
   if(src)return
   const data=buffer(id)
   src=audio.createBufferSource();src.buffer=data;src.loop=true
   bus=audio.createGain();bus.gain.value=0;bus.gain.setTargetAtTime(level,audio.currentTime,.1)
   src.connect(bus);bus.connect(audio.destination);src.start()
  },
  pause(){
   if(!src)return
   const old=src,gain=bus
   gain.gain.setTargetAtTime(0,audio.currentTime,.025)
   old.onended=()=>{old.disconnect();gain.disconnect()}
   old.stop(audio.currentTime+.16);src=bus=null
  }
 }
}
const effects=definitions.map(([id])=>({id,track:generator(id)}))
const all=()=>[...channels,...effects]
let fadeTimer=0
function stopFade(){
 if(!fadeTimer)return
 clearInterval(fadeTimer);fadeTimer=0
 for(const {id,track} of all())track.volume=Number(pref('vol.'+id,'35'))/100
}
function pauseAll(){stopFade();for(const {track} of all())track.pause()}
function fade(){
 if(!workspace.preferences.fade||all().every(c=>c.track.paused))return
 stopFade()
 const start=Date.now(),levels=all().map(x=>x.track.volume)
 fadeTimer=setInterval(()=>{
  const progress=Math.min(1,(Date.now()-start)/4000)
  all().forEach(({track},i)=>track.volume=levels[i]*(1-progress)**2)
  if(progress>=1){
   pauseAll()
   if($('studio').open&&pane==='audio')studioPage()
  }
 },80)
}
async function playMix(mix){
 pauseAll()
 const playing=[]
 try{
  for(const {id,track} of all()){
   const value=mix[id]
   if(!Number.isFinite(value)||value<0||value>1)continue
   track.volume=value;savePref('vol.'+id,String(Math.round(value*100)))
   playing.push(track.play())
  }
  await Promise.all(playing)
 }catch{toast(L('تعذّر تشغيل بعض الأصوات','Some sounds are unavailable'))}
 if($('studio').open&&pane==='audio')studioPage()
}
function linked(){
 if(!workspace.preferences.linkSound)return
 const preset={classic:{wind:.24},space:{brown:.26},aurora:{pink:.2},rain:{rain:.45},ocean:{sea:.42},forest:{forest:.43},sunset:{fire:.35}}
 playMix(preset[scene]||{})
}
function ui(panel){
 const d=workspace.preferences
 function toggle(key,label){
  const b=button(label,()=>{d[key]=!d[key];workspace.save();b.setAttribute('aria-pressed',!!d[key])})
  b.setAttribute('aria-pressed',!!d[key]);return b
 }
 panel.append(box(toggle('linkSound',L('اربط الصوت بالمشهد','Match new scenes')),toggle('fade',L('تلاشي عند النهاية','Fade at end')),toggle('clicks',L('صوت الأزرار','Button effects'))))
 const name=node('input');name.type='text';name.placeholder=L('اسم الخلطة','Mix name');name.setAttribute('aria-label',name.placeholder);name.maxLength=36;name.required=true
 panel.append(heading(L('خلطاتي','My mixes')),hint(L('بنحفظ القنوات ومستواها. ملفاتك الخاصة بتفضل للجلسة الحالية فقط.','Saves channel levels. Custom files last for this visit only.')),name,button(L('حفظ الأصوات المشغّلة','Save playing channels'),()=>{
  if(!name.reportValidity()||!name.value.trim())return
  const active=all().filter(x=>!x.track.paused)
  if(!active.length){toast(L('شغّل صوت الأول','Play a sound first'));return}
  d.mixes=d.mixes.filter(x=>x.name!==name.value.trim())
  d.mixes.push({name:name.value.trim(),levels:Object.fromEntries(active.map(x=>[x.id,x.track.volume]))})
  workspace.save();studioPage()
 }))
 d.mixes.forEach((mix,i)=>panel.append(box(button('▷  '+mix.name,()=>playMix(mix.levels)),button(L('حذف','Delete'),()=>{d.mixes.splice(i,1);workspace.save();studioPage()}))))
 panel.append(heading(L('أصوات مولّدة على الجهاز','On-device sounds')))
 effects.forEach(({id,track},i)=>{
  const label=L(definitions[i][1],definitions[i][2])
  const play=button('',()=>{
   stopFade()
   try{if(track.paused)track.play();else track.pause()}catch{toast(L('الصوت غير متاح','Audio unavailable'))}
   sync()
  })
  const sync=()=>{play.textContent=label+' · '+(track.paused?L('تشغيل','Play'):L('إيقاف','Pause'));play.setAttribute('aria-pressed',!track.paused)}
  sync()
  const vol=node('input');vol.type='range';vol.min=0;vol.max=100;vol.value=track.volume*100;vol.setAttribute('aria-label',label)
  vol.oninput=()=>{stopFade();track.volume=Number(vol.value)/100;savePref('vol.'+id,vol.value)}
  const row=box(play,vol);row.classList.add('noiseRow');panel.append(row)
 })
}
document.addEventListener('click',e=>{
 if(!e.isTrusted||!e.target.closest('button')||!sound||!workspace.preferences.clicks)return
 unlock();if(!audio)return
 const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
 osc.frequency.setValueAtTime(580,now);osc.frequency.exponentialRampToValueAtTime(185,now+.045)
 gain.gain.value=.032;gain.gain.exponentialRampToValueAtTime(.0001,now+.05)
 osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+.06)
 osc.onended=()=>{osc.disconnect();gain.disconnect()}
})
return {ui,linked,fade,pauseAll,stopFade,effects,playMix}
})()
