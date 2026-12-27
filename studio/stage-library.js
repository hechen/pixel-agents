import {stages,stageTitle,isStage,stageArt} from '../sdk/src/stages.js'
import {stagePreview} from '../art/market-stage.js'
import {matrix} from './market.js'
import {stageClip} from '../art/sessions.js'
import {blank,pack} from '../art/packs.js'
import {colors} from '../art/frames.js'

const el=id=>document.getElementById(id)
const key=(person,stage)=>'office-motion-v1/'+person.id+'/'+stage
export {stageTitle}

// Only the editable columns are stored. No session IDs, names or activity logs.
export function encodeStage(clip){
 const {frames,delay}=pack(clip.frames,clip.delay)
 const pixels=new Uint8Array(frames.length*320)
 frames.forEach((frame,i)=>{
   for(let y=0;y<16;y++)pixels.set(frame.subarray(y*52,y*52+20),i*320+y*20)
 })
 return JSON.stringify({delay,pixels:btoa(String.fromCharCode(...pixels))})
}
export function decodeStage(text){
 if(!text||text.length>21000)throw Error('Invalid animation size.')
 const {delay,pixels}=JSON.parse(text)
 if(typeof pixels!=='string'||!Number.isInteger(delay))throw Error('Invalid animation.')
 const data=Uint8Array.from(atob(pixels),c=>c.charCodeAt(0))
 if(data.length%320)throw Error('Incomplete frame.')
 return pack(Array.from({length:data.length/320},(_,i)=>{
   const frame=blank()
   for(let y=0;y<16;y++){
     const offset=i*320+y*20
     frame.set(data.subarray(offset,offset+20),y*52)
   }
   return frame
 }),delay)
}
export function drawSprite(canvas,clip,time){
 const frame=clip.frames[Math.floor(time/clip.delay)%clip.frames.length]
 if(canvas.lastFrame===frame)return
 canvas.lastFrame=frame
 const ctx=canvas.getContext('2d')
 for(let y=0;y<16;y++)for(let x=0;x<20;x++){
   ctx.fillStyle=colors[frame[y*52+x]]
   ctx.fillRect(x,y,1,1)
 }
}

export function stageLibrary({editStage,changed,note}){
 const library=el('stageLibrary'),cast=el('stageMember'),menu=el('stageName')
 let members=[],sample,installed=[],initialized=false
 const source=el('stageSource'),bindingKey='office-stage-sources-v1'
 let choices=new Map()
 try{choices=new Map(JSON.parse(localStorage.getItem(bindingKey)??'[]'))}catch{}
 function bind(person,stage,plugin){
   const id=key(person,stage),next=new Map(choices)
   if(plugin)next.set(id,plugin.id)
   else next.delete(id)
   if(choices.get(id)===next.get(id))return
   localStorage.setItem(bindingKey,JSON.stringify([...next]))
   choices=next
   cache.delete(id)
 }
 const assigned=(id,stage)=>installed.find(p=>p.id===choices.get(id)&&p.scene.stage===stage)
 const member=()=>members[cast.selectedIndex]
 const cache=new Map()
 function lookup(person,stage){
   const id=key(person,stage)
   if(!cache.has(id)){
     let clip
     try{
       const text=localStorage.getItem(id)
       if(text)clip=decodeStage(text)
     }catch{note('Could not load a saved animation. Using the default.',true)}
     const plugin=assigned(id,stage)
     cache.set(id,{clip:plugin?stageArt(plugin.scene):clip??stageClip(person,stage),custom:!!clip,plugin})
   }
   return cache.get(id)
 }
 function show(){
   const {clip,custom,plugin}=lookup(member(),menu.value)
   const available=installed.filter(p=>p.scene.stage===menu.value)
   el('stageSourceField').hidden=!available.length
   source.replaceChildren(new Option(custom?'My custom animation':'Default',''),
     ...available.map(p=>new Option(p.name+' · @'+p.author,p.id)))
   source.value=plugin?.id??''
   el('editStage').textContent=plugin?'Edit a copy':'Edit animation'
   sample=clip
   drawSprite(el('stageSample'),sample,0)
   el('stageInfo').textContent=(plugin?.name??(custom?'Custom':'Default'))+' · '+clip.frames.length+(clip.frames.length===1?' frame':' frames')
 }
 function list(){
   const previous=menu.value
   menu.replaceChildren(...stages.map(stage=>{
     let custom=false
     try{custom=!!localStorage.getItem(key(member(),stage))}catch{}
     const plugin=assigned(key(member(),stage),stage)
     return new Option(stageTitle(stage)+(plugin?' · Installed':custom?' · Custom':''),stage)
   }))
   if(previous)menu.value=previous
   show()
 }
 source.onchange=()=>{
   try{
     bind(member(),menu.value,installed.find(p=>p.id===source.value))
     list();changed()
   }catch{show();note('Could not save your animation choice.',true)}
 }
 cast.onchange=list
 menu.onchange=show
 function open(fresh,agent='codex'){
   const person=member(),stage=menu.value,id=key(person,stage)
   const {clip,custom,plugin}=lookup(person,stage)
   editStage({person,stage,custom,agent,plugin,clip:fresh?pack([blank()],120):structuredClone(clip),
     save(value){
       const previous=localStorage.getItem(id)
       if(value)localStorage.setItem(id,encodeStage(value))
       else localStorage.removeItem(id)
       try{bind(person,stage,null)}catch(e){
         if(previous===null)localStorage.removeItem(id)
         else localStorage.setItem(id,previous)
         throw e
       }
       cache.delete(id)
       list();changed()
     }
   })
 }
 el('editStage').onclick=()=>open(false)
 el('newStage').onclick=()=>open(true)
 return {
   get:(person,stage)=>lookup(person,stage).clip,
   setInstalled(items){
     const next=items.filter(isStage)
     if(initialized&&next.length===installed.length&&next.every((p,i)=>p===installed[i]))return false
     initialized=true
     const used=new Set(choices.values())
     const refresh=[...installed,...next].some(p=>used.has(p.id)&&!(installed.includes(p)&&next.includes(p)))
     installed=next
     const before=choices.size
     for(const [id,selection] of choices)if(!next.some(p=>p.id===selection))choices.delete(id)
     if(choices.size!==before)try{localStorage.setItem(bindingKey,JSON.stringify([...choices]))}catch{note('Could not save animation choices.',true)}
     cache.clear();list()
     return refresh
   },
   apply(item,done){
     const dialog=el('applyStage'),picker=el('applyMember'),{stage}=item.scene
     const preview=stagePreview(item.scene)
     el('applyTitle').textContent=item.name+' · '+stageTitle(stage)
     el('applyCredit').textContent='Installed · @'+item.author+' · v'+item.version
     el('applyError').textContent=''
     picker.replaceChildren(...[...cast.options].map(o=>new Option(o.text,o.value)))
     picker.value=cast.value
     picker.onchange=()=>{
       const person=members.find(m=>m.id===picker.value)
       const {custom,plugin}=lookup(person,stage)
       const previous=plugin?.name??(custom?'your custom animation':'the default animation')
       el('applyHint').textContent=plugin===item?'Already in use for this character.':
         'Switch to Pixel Office → Sessions and show '+item.name+' when '+person.name+' reaches '+stageTitle(stage)+'. You can switch back to '+previous+' in Stage animations.'
       el('applyConfirm').textContent='Apply to '+person.name
     }
     picker.onchange()
     el('applyCancel').onclick=()=>dialog.close()
     el('applyConfirm').onclick=()=>{
       const person=members.find(m=>m.id===picker.value)
       if(!person||!installed.includes(item)){el('applyError').textContent='Selection unavailable. Reopen the listing.';return}
       try{bind(person,stage,item)}catch{el('applyError').textContent='Could not save this selection.';return}
       cast.value=person.id;menu.value=stage;list();library.open=true
       dialog.close();done()
     }
     const draw=i=>matrix(el('applyPreview'),preview.frames[i%preview.frames.length])
     draw(0)
     let i=0
     const timer=matchMedia('(prefers-reduced-motion: reduce)').matches?null:setInterval(()=>draw(++i),preview.delay)
     dialog.onclose=()=>clearInterval(timer)
     dialog.showModal()
   },
   install(options){
     const previous=cast.value
     members=options
     cache.clear()
     cast.replaceChildren(...members.map(m=>new Option(m.name+(m.author?' · @'+m.author:''),m.id)))
     if(members.some(m=>m.id===previous))cast.value=previous
     list()
   },
   edit(person,stage,agent){
     cast.value=person.id;menu.value=stage
     list();library.open=true
     open(false,agent)
   },
   animate(time){if(library.open&&sample)drawSprite(el('stageSample'),sample,time)}
 }
}
