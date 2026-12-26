import {officeControls} from './office.js'
import {community,isStats} from './community.js'
import {readPlugin} from '../art/plugins.js'
import {controls,isLive} from './live.js'
import {instant,loadWeather} from '../art/live.js'
import {effects,recognize} from '../art/effects.js'
import {createList} from './playlist.js'
import {colors,frame,agents,drawText} from '../art/frames.js'
import {message,pack,blank,parse,serialize,bytes,sequence,catalog} from '../art/packs.js'
import {marketplace} from './market.js'
const el=id=>document.getElementById(id), bridge=window.webkit?.messageHandlers?.pixel
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let tab='agents',id='team',state='work',tick=0,auto=false,playing=!reduced,color=8,accent=10
const label=()=>el('label').value.trim()||undefined
const ctx=el('panel').getContext('2d')
let draft=pack([blank()]),undo=[],redo=[],pointer=null,busy=false
try{const d=localStorage.getItem('draft');if(d)draft=parse(d)}catch{}
const msg=()=>message(el('first').value,el('second').value,accent,el('motion').value)
const list=createList({note,edit,act,bridge,setPreview:()=>{if(tab==='playlist'){tick=0;update()}}})
const live=controls(()=>tab,()=>{tick=0;update()})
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
    if(list.empty)drawText(data,6,5,'ADD A FACE',4)
    else{
      const now=new Date()
      drawText(data,16,5,[now.getHours(),now.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':'),1)
    }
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
 el('save').hidden=tab==='playlist'&&list.isTime
 el('send').hidden=!bridge||tab==='playlist'&&list.isTime
 el('label').hidden=inOffice()||id==='team'||tab!=='agents'
 el('label').placeholder=agents[id]?.[0]??''
 el('panel').setAttribute('aria-label',inOffice()?desks.label():tab==='agents'?id+' · '+state+' animation':tab==='paint'?'Draw on the 52 × 16 grid':isLive(tab)?el(tab==='plugins'?'pluginStatus':tab==='weather'?'weatherStatus':'zoneInfo').textContent:'Message preview')
 el('play').hidden=clip.frames.length===1&&tab!=='paint'
 el('play').textContent=playing?'Ⅱ　Pause':'▶　Play'
 el('track').textContent='52 × 16　/　'+clip.frames.length+' FR'+(clip.frames.length>1?'AMES':'AME')
 el('toggle').setAttribute('aria-pressed',String(auto))
 el('home').disabled=auto||busy||list.active||!!window.standalone
 el('send').textContent=isLive(tab)?window.standalone?'Update live display':'Start live display':'Send to clock'
 el('send').disabled=busy||list.active||(!isLive(tab)&&(auto||!!window.standalone))
 el('stopLive').hidden=!window.standalone
 el('runList').disabled=!!window.standalone||list.empty
 el('track').textContent=isLive(tab)?'52 × 16　/　LIVE':el('track').textContent
 const unavailable=tab==='plugins'&&!live.source.ready()
 el('send').disabled||=unavailable
 el('queueClip').disabled=list.active||unavailable
 if(unavailable)el('track').textContent=live.source.demo()?'52 × 16　/　EXAMPLE':'52 × 16　/　OFFLINE'
 el('undo').disabled=!undo.length;el('redo').disabled=!redo.length
 el('del').disabled=clip.frames.length===1
 el('add').disabled=el('copy').disabled=clip.frames.length>=48
 el('speed').value=draft.delay;el('ms').value=draft.delay+' ms'
 draw()
}
function switchTab(name){
 if(tab==='playlist'&&name!==tab)list.stopPreview()
 tab=name;tick=0;playing=tab!=='paint'&&!reduced
 for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab))
 for(const n of ['paint','message','market','agentControls','playlist','weather','world','plugins'])el(n).hidden=(n==='agentControls'?'agents':n)!==tab
 el('editor').hidden=tab==='market'
 el('remix').hidden=tab==='paint'||tab==='playlist'
 el('queueClip').parentElement.hidden=tab==='playlist'&&!window.standalone
 el('queueClip').hidden=tab==='playlist'
 el('queueClip').disabled=list.active
 if(tab==='market')showCommunity()
 if(tab==='playlist')list.render()
 if(isLive(tab))live.refresh()
 el('panel').classList.toggle('painting',tab==='paint')
 if(tab==='paint')timeline()
 note(tab==='playlist'?'':list.active?'Stop playlist playback to send a different scene.':isLive(tab)?(auto?'Agent activity takes priority over the live display.':''):auto?'Automatic status is active. Turn it off to send manually.':tab==='paint'?'Draw on the display. Right-click to erase. Each edit is saved locally.':'')
 update()
}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>switchTab(b.dataset.tab)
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
for(const name of ['first','second','motion'])el(name).oninput=e=>{
 if(name!=='motion')e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9 .,:!?+&'/-]/g,'')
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
el('load').onclick=()=>bridge?act('load'):el('file').click()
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
 apply.textContent='Apply effect';remove.textContent='Uninstall'
 apply.onclick=()=>{
   const effect=effects.find(e=>e.id===select.value)
   const next=effect.apply(draft);edit(next);playing=!reduced;update()
   note(effect.name+' applied. Undo restores your frames.')
 }
 remove.onclick=()=>{installed.delete(select.value);saveEffects();rack()}
 row.append(select,apply,remove)
}
function saveEffects(){try{localStorage.setItem('effects',JSON.stringify([...installed]))}catch{note('Effects are available for this session only.')}}
function install(effect){
 installed.add(effect.id);rack();switchTab('paint')
 el('effects').querySelector('select').value=effect.id
 note(effect.name+' installed. Choose Apply effect to change your draft.');saveEffects()
}
function importFile(text){
 const effect=recognize(text)
 if(effect)install(effect);else edit(parse(text))
}
rack()
marketplace(el('market'),edit,async p=>act('export',p),install)
function openPlugin(item,clip,side){
 if(side===0||side===1){
   desks.choose(item,side)
   switchTab('agents')
   window.scrollTo(0,0)
   return
 }
 if(isStats(item)){
   live.source.setupStats()
   switchTab('plugins')
   window.scrollTo(0,0)
   return
 }
 if(item.scene.type==='feed'){
   switchTab('plugins')
   live.source.setupFeed(item.scene.port)
   note('Start the companion for '+item.name+' on this Mac, then choose Connect.')
 }else{
   edit(clip)
   window.scrollTo(0,0)
 }
}
const showCommunity=community(el('market'),{
 mac:!!bridge,open:openPlugin,onCharacters:desks.install,onStats:live.source.enableStats,
 submit:url=>bridge?bridge.postMessage({action:'contribute'}):window.open(url,'_blank','noopener,noreferrer')
})
window.reviewPlugin=id=>{
 if(typeof id!=='string'||!/^[a-z][a-z0-9-]{2,47}$/.test(id))return
 switchTab('market')
 showCommunity.review(id)
}
el('findCast').onclick=()=>{
 switchTab('market')
 const search=el('market').querySelector('.community input')
 search.value='office-';search.dispatchEvent(new Event('input'))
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
 desks.receive(details)
 auto=details.automatic
 list.receive(details)
 el('live').textContent=details.message
 el('queueClip').disabled=list.active
 update()
}
async function act(action,p=clip){
 if(busy)return
 const name=inOffice()?'pixel-office':tab==='agents'?id+'-'+state:'pixel-'+tab
 const controls=['link','save','send','home','toggle','load','export']
 busy=true;controls.forEach(k=>el(k).disabled=true)
 note(action==='check'?'Connecting…':'Working…')
 try{
   const data=['rotation','live'].includes(action)?p:action==='export'?btoa(serialize(p)):['save','show'].includes(action)?btoa(String.fromCharCode(...bytes(p))):''
   if(!bridge){
     const a=document.createElement('a'),json=action==='export'
     a.href='data:'+(json?'application/json':'image/gif')+';base64,'+data;a.download=name+(json?'.pixel.json':'.gif');a.click();note('Download started.');return
   }
   const result=await bridge.postMessage({action,name,data})
   if(['rotation','endRotation','advance','live'].includes(action)){note(action==='live'?'Live display enabled.':result);return}
   if(action==='connect'&&!result){note('');return}
   if(['check','show','home','connect'].includes(action)){
     el('link').textContent=result;el('link').classList.add('online')
     note(action==='show'?'Sent '+name+' to the clock.':action==='home'?'Clock face selected.':'')
     if(action==='check')return true
   }else if(action==='load'){
     if(result)importFile(result);else note('')
   }else{
     if(action==='start'||action==='stop')auto=action==='start'
     note(result)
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
 desks.notify()
 el('link').title='Change clock or reconnect';el('link').onclick=()=>act('connect');el('home').onclick=()=>act('home')
 el('stopLive').onclick=()=>act('endRotation')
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
 const plugin=[...document.querySelectorAll('[data-plugin]')].find(b=>b.dataset.plugin===key)
 if(plugin){switchTab('plugins');plugin.click();return}
 const item=[...catalog,...effects].find(x=>x.id===key)
 if(item)edit(item.make());else switchTab('paint')
}
