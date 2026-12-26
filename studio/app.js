import {nightControls} from './night.js'
import {cached} from '../art/live.js'
import {navigation} from './navigation.js'
import {plugins} from '../art/plugins.js'
import {officeControls} from './office.js'
import {community,isStats} from './community.js'
import {readPlugin} from '../art/plugins.js'
import {controls,isLive} from './live.js'
import {instant,loadWeather} from '../art/live.js'
import {effects,recognize} from '../art/effects.js'
import {createList} from './playlist.js'
import {colors,frame,agents,drawText} from '../art/frames.js'
import {message,pack,blank,parse,serialize,bytes,sequence,catalog} from '../art/packs.js'
import {marketplace,confirmUninstall} from './market.js'
const el=id=>document.getElementById(id), bridge=window.webkit?.messageHandlers?.pixel
const night=nightControls(bridge,note)
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let tab='agents',id='team',state='work',tick=0,auto=false,playing=!reduced,color=8,accent=10
const label=()=>el('label').value.trim()||undefined
const ctx=el('panel').getContext('2d')
let draft=pack([blank()]),undo=[],redo=[],pointer=null,busy=false
try{const d=localStorage.getItem('draft');if(d)draft=parse(d)}catch{}
const msg=()=>message(el('first').value,el('second').value,accent,el('motion').value)
const list=createList({note,edit,act,bridge,setPreview:()=>{if(tab==='playlist'){tick=0;update()}}})
const live=controls(()=>tab,()=>{tick=0;update()})
let hasStats=false,output='',outputKey='',playbackMessage=''
const selected=()=>tab==='plugins'?live.source.id:tab
function navigate(key){
 if(key.startsWith('installed/')){
   switchTab('market')
   showCommunity.showInstalled(key.slice('installed/'.length))
   return
 }
 if(Object.hasOwn(plugins,key)){
   if(key==='stats'&&!hasStats)return
   live.source.select(key)
   switchTab('plugins')
 }else switchTab(key)
}
const nav=navigation(navigate)
const desks=officeControls({bridge,edit,note,redraw:()=>{tick=0;update()}})
const inOffice=()=>tab==='agents'&&desks.enabled
function current(){
 if(inOffice())return desks.preview()
 if(tab==='plugins')return live.source.preview()
 if(isLive(tab)){try{return instant(live.read())}catch{return pack([blank()])}}
 return tab==='playlist'?list.scene():tab==='paint'?draft:tab==='message'?msg():pack(sequence(t=>frame(id,state,t,label())))}
let clip=current()
function draw(){
 const data=clip.frames[tick]
 if(tab==='playlist'&&list.isTime){
   const now=new Date()
   drawText(data,16,5,[now.getHours(),now.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':'),1)
 }
 ctx.clearRect(0,0,1040,320)
 for(let i=0;i<data.length;i++){
   const x=i%52*20+2,y=Math.floor(i/52)*20+2
   ctx.fillStyle=data[i]?colors[data[i]]:'#202221'
   ctx.beginPath();ctx.roundRect(x,y,16,16,3);ctx.fill()
 }
 if(tab==='paint'){
   el('counter').textContent=(tick+1)+' / '+clip.frames.length
   for(const [i,b] of [...el('timeline').children].entries())b.setAttribute('aria-pressed',String(i===tick))
 }
}
function update(){
 clip=current();tick=Math.min(tick,clip.frames.length-1)
 for(const b of document.querySelectorAll('.grid button'))b.setAttribute('aria-pressed',String(b.id===id||b.id===state))
 const weatherWaiting=tab==='weather'&&!cached(el('city').value)?.at
 const unavailable=weatherWaiting||tab==='plugins'&&!live.source.ready()
 const sample=tab==='plugins'&&unavailable&&live.source.demo()
 const emptyPlaylist=tab==='playlist'&&list.empty
 const stopAndSend=auto&&!isLive(tab)&&tab!=='agents'&&!list.active&&!window.standalone
 const feed=selected()==='feed',example=feed&&unavailable
 nav.show(selected(),outputKey)
 el('save').hidden=example||emptyPlaylist||tab==='playlist'&&list.isTime
 el('send').hidden=!bridge||example||unavailable||tab==='playlist'||(tab==='agents'&&auto)||night.active
 el('label').hidden=inOffice()||id==='team'||tab!=='agents'
 el('label').placeholder=agents[id]?.[0]??''
 let description='Message preview'
 if(example)description='Day Progress example, 68 percent of the day'
 else if(feed&&live.source.day())description='Day Progress, based on your Mac’s current time'
 else if(inOffice())description=desks.label()
 else if(tab==='agents')description=id+' · '+state+' animation'
 else if(tab==='paint')description='Draw on the 52 × 16 grid'
 else if(tab==='playlist')description='Playlist preview'
 else if(isLive(tab))description=el(tab==='plugins'?'pluginStatus':tab==='weather'?'weatherStatus':'zoneInfo').textContent
 el('panel').setAttribute('aria-label',description||'Display preview')
 el('play').hidden=clip.frames.length===1&&tab!=='paint'
 el('play').textContent=playing?'Ⅱ　Pause':'▶　Play'
 el('track').textContent='52 × 16'+(clip.frames.length>1?' · '+clip.frames.length+' frames':'')
 el('previewKind').textContent=emptyPlaylist?'Scene preview':sample||example?'Sample preview':feed&&live.source.day()?'Demo preview':'Mac preview'
 el('warn').hidden=!unavailable||sample||weatherWaiting
 el('warn').textContent=feed?'Feed offline':'Source offline'
 el('auto').hidden=!bridge||tab!=='agents'
 el('remix').hidden=tab==='paint'||tab==='playlist'||example
 el('toggle').setAttribute('aria-pressed',String(auto))
 const running=!!window.standalone||list.active
 el('night').disabled=busy
 el('home').hidden=running||auto||night.active||!bridge
 el('home').disabled=busy||!el('link').classList.contains('online')
 el('stopLive').hidden=!running&&!auto
 el('stopLive').disabled=busy
 el('stopLive').textContent=running?list.active?'Stop playlist':'Stop live display':'Stop auto'
 el('onair').hidden=!bridge
 el('onair').classList.toggle('confirmed',!!output)
 const prefix=output?'On clock':'Clock'
 const status=output.replace(/^Live · /,'')||playbackMessage||(el('link').classList.contains('online')?'Connected':'Preview only')
 // Avoid announcing the same playback status on every timer or drawing update.
 if(el('outputLabel').textContent!==prefix)el('outputLabel').textContent=prefix
 if(el('actual').textContent!==status)el('actual').title=el('actual').textContent=status
 el('runList').disabled=list.empty||busy
 el('send').disabled=busy||list.active||(!isLive(tab)&&auto&&!stopAndSend)||unavailable
 const labelText=output.replace(/^Live · /,'')
 let action=isLive(tab)?'Start live display':'Send to clock'
 if(window.standalone){
   action=output.startsWith('Live · ')?'Replace '+labelText:'Update live display'
   if(outputKey===selected()&&isLive(tab))action='Update live display'
 }
 el('send').textContent=stopAndSend?'Stop auto & send':action
 el('send').dataset.stopAuto=String(stopAndSend)
 el('send').title=stopAndSend?'Turn off automatic status and show this scene':unavailable?'Connect this source first':list.active?'Stop playlist playback first':''
 el('link').disabled=busy||!bridge
 el('link').title=running||auto?'Stop playback before changing clocks':'Change clock or reconnect'
 el('queueClip').disabled=list.active||unavailable
 el('queueClip').hidden=tab==='playlist'||unavailable
 el('undo').disabled=!undo.length;el('redo').disabled=!redo.length
 el('del').disabled=clip.frames.length===1
 el('add').disabled=el('copy').disabled=clip.frames.length>=48
 el('speed').value=draft.delay;el('ms').value=draft.delay+' ms'
 draw()
}
function switchTab(name){
 if(tab==='playlist'&&name!==tab)list.stopPreview()
 if(tab!==name)el('editor').scrollTop=0
 tab=name;tick=0;playing=tab!=='paint'&&!reduced
 for(const n of ['paint','message','market','agentControls','playlist','weather','world','plugins'])el(n).hidden=(n==='agentControls'?'agents':n)!==tab
 el('editor').hidden=tab==='market'
 if(tab==='market')showCommunity()
 if(tab==='playlist')list.render()
 if(isLive(tab))live.refresh()
 el('panel').classList.toggle('painting',tab==='paint')
 if(tab==='paint')timeline()
 note(tab==='playlist'||tab==='market'||tab==='agents'&&auto?'':list.active?'Stop playlist playback to send a different scene.':isLive(tab)?(auto?'Agent activity takes priority over the live display.':''):auto?(window.standalone?'Stop automatic status to send a scene manually.':''):tab==='paint'?'Draw on the display. Right-click to erase. Each edit is saved locally.':'')
 update()
}
function timeline(){
 el('timeline').replaceChildren(...draft.frames.map((f,i)=>{
   const b=document.createElement('button');b.title='Frame '+(i+1);b.setAttribute('aria-label',b.title)
   const c=document.createElement('canvas');c.width=52;c.height=16;const x=c.getContext('2d')
   f.forEach((v,j)=>{x.fillStyle=colors[v];x.fillRect(j%52,Math.floor(j/52),1,1)})
   b.append(c);b.onclick=()=>{playing=false;tick=i;update()};return b
 }))
}
function snapshot(){return {json:serialize(draft),tick}}
function remember(){undo.push(snapshot());if(undo.length>60)undo.shift();redo=[]}
function commit(){
 timeline();update()
 try{localStorage.setItem('draft',serialize(draft))}catch{note('Local save unavailable. Save a pack to keep this edit.',true)}
}
function restore(from,to){
 if(!from.length)return
 to.push(snapshot());const old=from.pop();draft=parse(old.json);tick=old.tick;playing=false;commit()
}
function edit(p){
 remember();draft=p;switchTab('paint');commit();note('Loaded into your draft. Undo restores the previous draft.')
}
el('queueClip').onclick=()=>{
 if(isLive(tab)){
   try{const d=live.read();if(list.add(live.title(d),null,d))switchTab('playlist')}catch(e){note(e.message,true)}
   return
 }
 const title=inOffice()?'Pixel Office':tab==='message'?el('first').value.trim()||'Message':tab==='paint'?'Artwork':(label()??id)+' · '+state
 try{if(list.add(title,current()))switchTab('playlist')}catch(e){note(e.message,true)}
}
el('remix').onclick=()=>edit(current())
document.addEventListener('keydown',e=>{
 if(tab!=='paint'||!e.metaKey||e.key.toLowerCase()!=='z'||e.target.closest('input,select,textarea')||document.querySelector('dialog[open]'))return
 e.preventDefault()
 el(e.shiftKey?'redo':'undo').click()
})
el('undo').onclick=()=>restore(undo,redo);el('redo').onclick=()=>restore(redo,undo)
for(const k of ['prev','next','copy','add','del'])el(k).onclick=()=>{
 playing=false;const a=draft.frames
 if(k==='prev'||k==='next')tick=(tick+(k==='next'?1:-1)+a.length)%a.length
 else{
   remember()
   if(k==='del')a.splice(tick,1)
   else {a.splice(tick+1,0,k==='copy'?a[tick].slice():blank());tick++}
 }
 commit()
 el('timeline').children[tick].scrollIntoView({block:'nearest',inline:'nearest'})
}
el('speed').onchange=e=>{remember();draft.delay=Number(e.target.value);commit()}
el('speed').oninput=e=>el('ms').value=e.target.value+' ms'
function palette(id,first,selected,set){
 for(let i=first;i<colors.length;i++){
   const b=document.createElement('button');b.style.backgroundColor=colors[i];b.title=i?colors[i]:'Eraser';b.setAttribute('aria-label',b.title)
   if(!i)b.textContent='×'
   b.setAttribute('aria-pressed',String(i===selected))
   b.onclick=()=>{set(i);for(const x of el(id).children)x.setAttribute('aria-pressed',String(x===b));update()}
   el(id).append(b)
 }
}
palette('ink',0,color,i=>color=i);palette('inks',1,accent,i=>accent=i)
for(const name of ['first','second'])el(name+'Count').textContent=el(name).value.length+'/13'
for(const name of ['first','second','motion'])el(name).oninput=e=>{
 if(name!=='motion'){
   const raw=e.target.value.toUpperCase()
   e.target.value=raw.replace(/[^A-Z0-9 .,:!?+&'/-]/g,'').slice(0,13)
   el(name+'Count').textContent=e.target.value.length+'/13'
   el('messageWarning').textContent=raw===e.target.value?'':'Unsupported characters were removed.'
 }
 tick=0;update()
}
const canvas=el('panel')
function paint(e){
 if(pointer?.id!==e.pointerId)return
 const b=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*52/b.width),y=Math.floor((e.clientY-b.top)*16/b.height)
 if(x<0||x>=52||y<0||y>=16)return
 const dx=(pointer.x??x)-x,dy=(pointer.y??y)-y,n=Math.max(Math.abs(dx),Math.abs(dy),1)
 for(let i=0;i<=n;i++)draft.frames[tick][Math.round(y+dy*i/n)*52+Math.round(x+dx*i/n)]=pointer.ink
 pointer.x=x;pointer.y=y;draw()
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(tab!=='paint'||pointer)return
 playing=false;remember();pointer={id:e.pointerId,ink:e.button===2?0:color}
 canvas.setPointerCapture(e.pointerId);paint(e);update()
}
canvas.onpointermove=paint
canvas.onlostpointercapture=()=>{if(pointer){pointer=null;commit()}}
el('file').onchange=async e=>{
 try{const f=e.target.files[0];if(!f)return;if(f.size>65000)throw Error('Invalid pack size.');importFile(await f.text())}
 catch{note('Could not open this pack. The previous draft is unchanged.',true)}
 finally{e.target.value=''}
}
function openPack(){
 if(busy||el('confirmRemoval').open)return
 if(el('chooser').open)el('chooser').close()
 if(bridge)act('load')
 else el('file').click()
}
window.openPack=openPack
el('load').onclick=openPack
el('export').onclick=()=>act('export')
el('saveCharacter').onclick=()=>{
 try{
   desks.saveDraft(draft)
   note('Saved as My character. Select it in Agents → Pixel Office. Save pack to keep a separate copy.')
 }catch(e){note('Use four 13 × 13 poses in each frame. '+e.message,true)}
}
const installed=new Set()
try{for(const id of JSON.parse(localStorage.getItem('effects')||'[]'))if(effects.some(e=>e.id===id))installed.add(id)}catch{}
function rack(){
 const row=el('effects')
 row.replaceChildren()
 if(!installed.size){row.textContent='Add effects from Marketplace.';row.className='row compact sub';return}
 const select=document.createElement('select')
 select.setAttribute('aria-label','Installed effects')
 for(const id of installed)select.add(new Option(effects.find(e=>e.id===id).name,id))
 const apply=document.createElement('button'),remove=document.createElement('button')
 apply.textContent='Apply effect';remove.textContent='Uninstall…'
 apply.onclick=()=>{
   const effect=effects.find(e=>e.id===select.value)
   const next=effect.apply(draft);edit(next);playing=!reduced;update()
   note(effect.name+' applied. Undo restores your frames.')
 }
 remove.onclick=()=>uninstall(effects.find(e=>e.id===select.value))
 row.append(select,apply,remove)
}
function saveEffects(){try{localStorage.setItem('effects',JSON.stringify([...installed]))}catch{note('Effects are available for this session only.')}}
function uninstall(effect){
 confirmUninstall(effect.name,'This removes the effect from Pixel editor.',()=>{
   installed.delete(effect.id)
   rack()
   const message=effect.name+' uninstalled.'
   showCommunity.sync(message)
   if(tab!=='market')note(message)
   saveEffects()
 })
}
function install(effect){
 const existing=installed.has(effect.id)
 installed.add(effect.id);rack();switchTab('paint')
 el('effects').querySelector('select').value=effect.id
 note(effect.name+(existing?' selected.':' installed.')+' Choose Apply effect to change your draft.')
 if(!existing){saveEffects();showCommunity.sync(effect.name+' installed.')}
}
function importFile(text){
 try{
   const effect=recognize(text)
   if(effect)install(effect);else edit(parse(text))
 }catch{note('Choose a Pixel Desk pack or effect JSON file. Your draft is unchanged.',true)}
}
rack()
function queueScene(p,name){
 try{if(list.add(name,p))switchTab('playlist')}catch(e){note(e.message,true)}
}
const builtins=marketplace(el('market'),{
 edit,installed,install,uninstall,openPack,
 save:(p,name)=>act('export',p,name),
 queue:queueScene
})
function openPlugin(item,clip,side){
 if(side===0||side===1){
   desks.choose(item,side)
   switchTab('agents')
   window.scrollTo(0,0)
   return
 }
 if(isStats(item)){
   live.source.select('stats')
   switchTab('plugins')
   window.scrollTo(0,0)
   return
 }
 if(item.scene.type==='feed'){
   live.source.setupFeed(item.scene.port)
   switchTab('plugins')
   note('Start the companion for '+item.name+' on this Mac, then choose Connect.')
 }else{
   edit(clip)
   window.scrollTo(0,0)
 }
}
const showCommunity=community(el('market'),{
 builtins,queue:queueScene,mac:!!bridge,open:openPlugin,onInstalled:items=>{
   desks.install(items)
   const enabled=items.some(isStats)
   hasStats=enabled
   nav.setInstalled(items.filter(item=>!isStats(item)),enabled)
   if(!enabled&&live.source.id==='stats'){
     live.source.select('focus')
     if(tab==='plugins')live.refresh()
   }
 },
 submit:url=>bridge?bridge.postMessage({action:'contribute'}):window.open(url,'_blank','noopener,noreferrer')
})
window.reviewPlugin=id=>{
 if(typeof id!=='string'||!/^[a-z][a-z0-9-]{2,47}$/.test(id))return
 switchTab('market')
 showCommunity.review(id)
}
el('findCast').onclick=()=>{
 switchTab('market')
 showCommunity.characters()
}
if(!bridge)window.openCommunity=openPlugin

for(const key of ['team',...Object.keys(agents)]){
 const b=document.createElement('button'),c=document.createElement('canvas')
 b.id=key;b.className='agent';c.width=17;c.height=16
 const a=c.getContext('2d')
 const f=frame(key,'work',0)
 for(let y=0;y<16;y++)for(let x=0;x<17;x++){
   const color=f[y*52+x]
   if(color){a.fillStyle=colors[color];a.fillRect(x,y,1,1)}
 }
 if(key==='team'){a.clearRect(0,0,17,16);for(const [j,color] of [20,8,16].entries()){
   a.fillStyle=colors[color];const y=j===1?3:7;a.fillRect(6*j,y,5,6);a.fillStyle='#101514';a.fillRect(6*j+1,y+2,1,2);a.fillRect(6*j+3,y+2,1,2)}}
 b.append(c,key==='crestodian'?'Crest':key[0].toUpperCase()+key.slice(1))
 b.onclick=()=>{id=key;tick=0;el('label').value='';update()}
 el('agents').append(b)
}
for(const [key,name] of Object.entries({idle:'Idle',work:'Working',test:'Testing',wait:'Waiting',done:'Done',error:'Error'})){
 const b=document.createElement('button');b.id=key;b.textContent=name
 b.onclick=()=>{state=key;tick=0;update()}
 el('states').append(b)
}
el('label').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g,'').slice(0,8);update()}
el('play').onclick=()=>{playing=!playing;update()}
function step(){
 if(!document.hidden&&tab==='playlist'&&list.isTime)draw()
 if(playing&&!document.hidden&&tab!=='market'&&clip.frames.length>1){
   tick=(tick+1)%clip.frames.length;draw()
 }
 setTimeout(step,clip.delay)
}
function note(msg,bad=false){el('note').textContent=msg;el('note').classList.toggle('bad',bad)}
window.receivePlayback=details=>{
 window.standalone=details.active&&details.standalone
 output=details.output||''
 outputKey=details.outputKey||''
 playbackMessage=details.message
 night.receive(details)
 desks.receive(details)
 auto=details.automatic
 list.receive(details)
 el('queueClip').disabled=list.active
 update()
}
async function act(action,p=clip,packName){
 if(busy)return
 const name=packName??(inOffice()?'pixel-office':tab==='agents'?id+'-'+state:'pixel-'+tab)
 const controls=['link','save','send','home','toggle','load','export']
 busy=true;controls.forEach(k=>el(k).disabled=true)
 note(action==='check'?'Connecting…':'Working…')
 try{
   const data=['rotation','live'].includes(action)?p:action==='export'?btoa(serialize(p)):['save','show'].includes(action)?btoa(String.fromCharCode(...bytes(p))):''
   if(!bridge){
     const a=document.createElement('a'),json=action==='export'
     a.href='data:'+(json?'application/json':'image/gif')+';base64,'+data;a.download=name+(json?'.pixel.json':'.gif');a.click();note('Download started.');return
   }
   const request={action,name,data}
   if(action==='show'){
     if(el('send').dataset.stopAuto==='true')request.stopAuto='yes'
     if(window.standalone)request.action='replaceLive'
     request.source=selected()
     request.title=inOffice()?'Pixel Office':el('heading').textContent
   }
   const result=await bridge.postMessage(request)
   if(['rotation','endRotation','advance','live'].includes(action)){
     note(action==='live'||action==='rotation'?night.active?'Playback will resume after Do Not Disturb.':auto?'Active agents take priority over this display.':'':result)
     return
   }
   if(action==='connect'&&!result){note('');return}
   if(['check','show','home','connect'].includes(action)){
     el('link').textContent=result;el('link').classList.add('online')
     note(action==='show'?'Sent '+request.title+' to the clock.':action==='home'?'Clock face selected.':'')
     if(action==='check')return true
   }else if(action==='load'){
     if(result)importFile(result);else note('')
   }else{
     if(action==='start'||action==='stop')auto=action==='start'
     note(action==='export'&&result?result+' · Reopen it in Pixel editor → Open pack.':action==='start'?'':result)
   }
 }catch(e){
   if(['show','check','home','start'].includes(action)){el('link').textContent='Connect a clock…';el('link').classList.remove('online')}
   note(e.message,true)
 }finally{busy=false;controls.forEach(k=>el(k).disabled=false);update()}
}
el('save').onclick=()=>act('save')
setInterval(async()=>{
 if(tab!=='playlist'||!list.live||document.hidden)return
 if(list.live.kind==='plugin'&&bridge)await readPlugin(list.live,bridge)
 if(list.live.kind==='weather')await loadWeather(list.live.id)
 if(tab==='playlist')update()
},15000)
setInterval(()=>{if(!document.hidden&&tab==='playlist'&&list.live?.plugin==='focus')update()},1000)
switchTab('agents');step()
if(bridge){
 el('preferences').hidden=false
 el('preferences').onclick=()=>bridge.postMessage({action:'settings'}).catch(e=>note(e.message,true))
 desks.notify()
 el('link').title='Change clock or reconnect';el('link').onclick=()=>act('connect');el('home').onclick=()=>act('home')
 el('stopLive').onclick=()=>act(window.standalone||list.active?'endRotation':'stop')
 el('send').onclick=()=>{
   if(!isLive(tab))return act('show')
   try{
     const d=live.read()
     return act('live',JSON.stringify({interval:60,items:[{name:live.title(d).slice(0,48),live:JSON.stringify(d)}]}))
   }catch(e){note(e.message,true)}
 };el('toggle').onclick=()=>act(auto?'stop':'start')
 act('check').then(async connected=>{
   if(connected&&window.resumeAutomatic)await act('start')
   if(window.startPreset==='playlist'&&!list.empty){
     el('runList').click()
   }else if(window.startPreset==='desk'&&list.empty){
     list.add('Seattle weather',null,{kind:'weather',id:'SEA',unit:'F',view:'temp'})
     list.add('Seattle / Shanghai',null,{kind:'world',view:'pair',id:'SEA',other:'SHA'})
     list.add('Clock face',null,null)
     switchTab('playlist');el('runList').click()
   }else if(window.startPreset==='restore'){
     switchTab('weather')
     // Resume only the user's saved configuration, never the default on a new installation.
     try{if(localStorage.getItem('live-controls'))el('send').click()}catch{}
   }else if(window.startPreset==='weather'){
     el('city').value='SEA';el('metric').value='temp';el('units').value='F'
     switchTab('weather');el('send').click()
   }
 })
}else{
 for(const k of ['auto','home','send'])el(k).hidden=true
 el('link').disabled=true
 const requested=new URLSearchParams(location.search).get('pack')
 const selected=catalog.find(x=>x.id===requested)
 if(selected)edit(selected.make())
 else if(location.hash==='#market')switchTab('market')
 else if(location.hash==='#paint')switchTab('paint')
 else note('Open the Mac app to send animations or follow live sessions.')
}

if(!bridge)window.openFace=key=>{
 if(isLive(key)){switchTab(key);return}
 if(Object.hasOwn(plugins,key)){navigate(key);return}
 const item=[...catalog,...effects].find(x=>x.id===key)
 if(item)edit(item.make());else switchTab('paint')
}
