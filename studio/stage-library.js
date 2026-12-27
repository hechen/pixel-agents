import {stages} from '../art/session-motion.js'
import {stageClip} from '../art/sessions.js'
import {blank,pack} from '../art/packs.js'
import {colors} from '../art/frames.js'

const el=id=>document.getElementById(id)
const key=(person,stage)=>'office-motion-v1/'+person.id+'/'+stage
export const stageTitle=stage=>stage==='git'?'Git':stage[0].toUpperCase()+stage.slice(1)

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
 let members=[],sample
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
     cache.set(id,{clip:clip??stageClip(person,stage),custom:!!clip})
   }
   return cache.get(id)
 }
 function show(){
   const {clip,custom}=lookup(member(),menu.value)
   sample=clip
   drawSprite(el('stageSample'),sample,0)
   el('stageInfo').textContent=(custom?'Custom':'Default')+' · '+clip.frames.length+(clip.frames.length===1?' frame':' frames')
 }
 function list(){
   const previous=menu.value
   menu.replaceChildren(...stages.map(stage=>{
     let custom=false
     try{custom=!!localStorage.getItem(key(member(),stage))}catch{}
     return new Option(stageTitle(stage)+(custom?' · Custom':''),stage)
   }))
   if(previous)menu.value=previous
   show()
 }
 cast.onchange=list
 menu.onchange=show
 function open(fresh,agent='codex'){
   const person=member(),stage=menu.value,id=key(person,stage)
   const {clip,custom}=lookup(person,stage)
   editStage({person,stage,custom,agent,clip:fresh?pack([blank()],120):structuredClone(clip),
     save(value){
       if(value)localStorage.setItem(id,encodeStage(value))
       else localStorage.removeItem(id)
       cache.delete(id)
       list();changed()
     }
   })
 }
 el('editStage').onclick=()=>open(false)
 el('newStage').onclick=()=>open(true)
 return {
   get:(person,stage)=>lookup(person,stage).clip,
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
