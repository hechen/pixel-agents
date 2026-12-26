import {readPlugin,pluginKey} from '../art/plugins.js'
import {spec,instant,loadWeather} from '../art/live.js'
import {parse,serialize,bytes,pack,blank,catalog} from '../art/packs.js'
import {matrix} from './market.js'
export const intervals=[15,30,60,120,300,600]
const isMinute=n=>Number.isInteger(n)&&n>=0&&n<1440
const seconds=s=>s<60?s+' seconds':s===60?'1 minute':(s/60)+' minutes'
export function checkList(input){
 if(!input||!Array.isArray(input.items)||input.items.length>16||!intervals.includes(input.interval))throw Error('Use up to 16 scenes and a supported duration.')
 const q=input.quiet
 if(q&&(!isMinute(q.start)||!isMinute(q.end)||q.start===q.end))throw Error('Set different start and end times.')
 return {interval:input.interval,quiet:q?{start:q.start,end:q.end}:null,items:input.items.map(({name,source,live})=>{
   if(typeof name!=='string'||!name.trim()||name.length>48)throw Error('Use a title of up to 48 characters.')
   if(live)return {name:name.trim(),source:null,live:spec(live)}
   if(source!==null)parse(source)
   return {name:name.trim(),source}
 })}
}
export function transport(input){
 const plan=checkList(input)
 if(!plan.items.length)throw Error('Add a scene to start.')
 return {...plan,items:plan.items.map(({name,source,live})=>live?{name,live:JSON.stringify(live)}:({name,gif:source===null?null:btoa(String.fromCharCode(...bytes(parse(source))))}))}
}
export function createList({note,edit,setPreview,act,bridge}){
 const el=id=>document.getElementById(id)
 const key='rotation-draft'
 let list={items:[],interval:30,quiet:null},selected=0,active=false,preview=false,timer=null,removed=null
 try{const raw=localStorage.getItem(key);if(raw)list=checkList(JSON.parse(raw))}catch{note('Could not restore the saved list.',true)}
 const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
 const minute=id=>Math.floor(el(id).valueAsNumber/60000)
 const current=()=>list.items[selected]
 const picker=el('pickFace')
 const candidate=()=>catalog.find(x=>x.id===picker.value)
 let sampleClip
 const scene=()=>!list.items.length&&sampleClip?sampleClip:current()?.live?instant(current().live):current()?.source?parse(current().source):pack([blank()])
 function save(){
   try{localStorage.setItem(key,JSON.stringify(list))}catch{note('Storage unavailable. Changes are in memory only.',true)}
 }
 function stopPreview(){
   clearInterval(timer);timer=null;preview=false
 }
 function step(){
   if(!list.items.length)return
   selected=(selected+1)%list.items.length
   render()
 }
 function button(text,title,fn,disabled=false){
   const b=document.createElement('button')
   b.textContent=text;b.title=title;b.setAttribute('aria-label',title)
   b.onclick=fn;b.disabled=disabled
   return b
 }
 let prefetch='',lastStandalone=false
 function render(){
   const weather=current()?.live
   if(weather?.kind==='weather'&&prefetch!==weather.id){
     prefetch=weather.id
     loadWeather(weather.id).then(setPreview)
   }
   if(bridge&&weather?.kind==='plugin'&&prefetch!==pluginKey(weather)){
     prefetch=pluginKey(weather)
     readPlugin(weather,bridge).then(setPreview)
   }
   const locked=active||preview, n=list.items.length
   selected=Math.min(selected,Math.max(0,n-1))
   el('runList').textContent=active?'Stop playlist':preview?'Stop preview':bridge?window.standalone?'Replace live display':'Play on clock':'Preview playlist'
   el('runList').disabled=!n
   el('skipScene').hidden=n<2
   el('runList').hidden=el('listSettings').hidden=el('sceneList').hidden=!n
   el('listCount').hidden=!n
   el('listHint').hidden=!n
   el('listHint').textContent=active?'Stop the playlist to edit its scenes and timing.':window.standalone?'Playing this playlist replaces the current live display.':bridge?'Keep Pixel Desk running to rotate scenes. Active agents take priority.':'Preview this list here. Use the Mac app for live scheduling and the clock face.'
   el('skipScene').disabled=n<2
   el('undoRemoval').hidden=!removed||locked||n>=16
   el('pickFace').disabled=locked||n>=16
   el('addFace').disabled=locked||n>=16
   el('interval').value=list.interval
   el('quiet').checked=!!list.quiet
   el('hours').hidden=!list.quiet
   el('fromHour').value=time(list.quiet?.start??1320);el('toHour').value=time(list.quiet?.end??420)
   for(const id of ['fromHour','toHour','interval','quiet'])el(id).disabled=locked
   el('listCount').textContent=n+'/16'
   el('emptyList').hidden=!!n
   el('sceneList').replaceChildren(...list.items.map(({source,name,live},i)=>{
     const row=document.createElement('div')
     row.className='scene'
     row.classList.toggle('current',selected===i)
     const thumb=button('', 'Preview '+name,()=>{selected=i;render()},locked)
     if(source||live){
       const c=document.createElement('canvas');c.width=520;c.height=160
       matrix(c,(live?instant(live):parse(source)).frames[0]);thumb.append(c)
     }else thumb.textContent='Clock'
     const field=document.createElement('input')
     field.value=name;field.maxLength=48;field.disabled=locked;field.setAttribute('aria-label','Scene '+(i+1)+' title')
     field.onchange=()=>{field.value=field.value.trim()||name;list.items[i].name=field.value;save()}
     const move=d=>{
       const temp=list.items[i];list.items[i]=list.items[i+d];list.items[i+d]=temp
       selected=i+d;save();render()
     }
     const remove=()=>{removed={item:list.items.splice(i,1)[0],i};if(i<selected)selected--;save();render()}
     row.append(thumb,field,button('↑','Move '+name+' up',()=>move(-1),locked||i===0),
       button('↓','Move '+name+' down',()=>move(1),locked||i===n-1),
       button('Edit','Edit a copy of '+name,()=>edit(parse(source)),!source),
       button('×','Remove '+name,remove,locked))
     return row
   }))
   setPreview()
 }
 function add(name,p,live=null){
   if(active||preview){note('Stop playlist playback to add scenes.',true);return false}
   if(list.items.length>=16){note('This playlist already has 16 scenes.',true);return false}
   if(p&&!live)bytes(p)
   list.items.push({name:name.trim().slice(0,48)||'Artwork',source:live?null:p?serialize(p):null,live})
   selected=list.items.length-1;note('Added '+name+'.');save();render();return true
 }
 el('undoRemoval').onclick=()=>{if(!removed)return;list.items.splice(removed.i,0,removed.item);selected=removed.i;removed=null;save();render()}
 for(const n of intervals)el('interval').add(new Option(seconds(n),n))
 for(const item of catalog)el('pickFace').add(new Option(item.name,item.id))
 function previewChoice(){
   sampleClip=candidate()?.make()
   for(const b of el('starters').children)b.setAttribute('aria-pressed',String(b.dataset.scene===picker.value))
   if(!list.items.length)setPreview()
 }
 for(const id of ['train','coffee','peak']){
   const item=catalog.find(i=>i.id===id)
   const b=button(item.name,'Preview '+item.name,()=>{picker.value=id;previewChoice()})
   b.dataset.scene=id
   const c=document.createElement('canvas');c.width=520;c.height=160
   matrix(c,item.make().frames[0]);b.prepend(c)
   el('starters').append(b)
 }
 picker.onchange=previewChoice
 picker.value='train'
 sampleClip=candidate().make()
 el('starters').firstChild.setAttribute('aria-pressed','true')
 el('addFace').onclick=()=>{
   const item=candidate()
   add(item?.name??'Clock face',item?.make()??null)
 }
 el('interval').onchange=e=>{list.interval=+e.target.value;save()}
 for(const k of ['quiet','fromHour','toHour'])el(k).onchange=()=>{
   try{
     list=checkList({...list,quiet:el('quiet').checked?{start:minute('fromHour'),end:minute('toHour')}:null})
     note(list.quiet?'During quiet hours the clock shows the time, including when agents are active.':'Quiet hours off.');save()
   }catch(e){note(e.message,true)}
   render()
 }
 el('runList').onclick=async()=>{
   if(bridge){
     try{await act(active?'endRotation':'rotation',active?'':JSON.stringify(transport(list)))}
     catch(e){note(e.message,true)}
   }else{
     if(preview)stopPreview()
     else{selected=0;preview=true;timer=setInterval(step,list.interval*1000)}
     render()
   }
 }
 el('skipScene').onclick=()=>active?act('advance'):step()
 el('schedule').hidden=!bridge
 return {
   add,scene,render,stopPreview,
   get sample(){return !list.items.length&&!!sampleClip},
   get active(){return active},
   get isTime(){return !this.sample&&!current()?.live&&!current()?.source},
   get live(){return current()?.live},
   get empty(){return !list.items.length},
   receive(d){
     const changed=active!==(d.active&&!d.standalone)||d.active&&selected!==d.index||d.standalone!==lastStandalone
     lastStandalone=d.standalone
     active=d.active&&!d.standalone
     if(active)selected=d.index
     if(changed)render()
   }
 }
}
