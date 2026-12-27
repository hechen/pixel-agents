import {stageScene} from '../sdk/src/stages.js'
import {encodeData} from '../site/submission.js'
import {frameControls,frameEditor} from './frame-editor.js'
import {stageTitle} from './stage-library.js'
import {stageClip,sessionFace} from '../art/sessions.js'
import {bytes,serialize} from '../art/packs.js'
import {matrix} from './market.js'
import {colors} from '../art/frames.js'

const el=id=>document.getElementById(id)

export function stageEditor(note,bridge,exportPack){
 const dialog=el('stageEditor'),share=el('shareStage'),canvas=el('motionGrid'),ctx=canvas.getContext('2d')
 let target,original,tick=0,timer,playing=false
 const editor=frameEditor({
   controls:frameControls(el('motionControls')),canvas,width:20,active:()=>dialog.open&&!share.open,
   position:()=>tick,seek:i=>{pause();tick=i},render,
   persist:checkDefault
 })
 function example(clip){
   const {person,stage}=target
   const state=['done','idle','error'].includes(stage)?stage:'work'
   return sessionFace({agent:target.agent,slot:1,state,activity:stage},person,'DEMO',0,1,clip)
 }
 function render(){
   const f=editor.draft.frames[tick]
   for(let y=0;y<16;y++)for(let x=0;x<20;x++){
     const pixel=f[y*52+x]
     ctx.fillStyle=pixel?colors[pixel]:'#222320'
     ctx.fillRect(x*20+1,y*20+1,18,18)
   }
   matrix(el('motionPreview'),example({frames:[f],delay:editor.draft.delay}).frames[0])
   el('motionPlay').textContent=playing?'Ⅱ Pause':'▶ Play'
   el('motionPlay').disabled=editor.draft.frames.length===1
   editor.sync()
 }
 function pause(){clearTimeout(timer);playing=false}
 function step(){
   timer=setTimeout(()=>{
     if(!dialog.open)return
     if(!document.hidden){tick=(tick+1)%editor.draft.frames.length;render()}
     step()
   },editor.draft.delay)
 }
 el('motionPlay').onclick=()=>{
   if(playing)pause()
   else{playing=true;step()}
   render()
 }
 function checkDefault(){
   el('motionError').textContent=''
   const reset=original&&serialize(editor.draft)===original
   el('motionReset').hidden=!!target.plugin||!target.custom||!!reset
   el('motionSave').textContent=reset?'Save default':target.plugin&&target.custom?'Replace my custom animation':'Save animation'
   return !!reset
 }
 function finish(){
   const reset=checkDefault()
   const {person,stage}=target
   if(!editor.draft.frames.some(f=>f.some(Boolean))){
     el('motionError').textContent='Draw at least one pixel before saving.'
     return
   }
   try{
     if(!reset)bytes(example(editor.draft))
     target.save(reset?null:editor.draft)
   }catch(e){
     el('motionError').textContent=e.name==='QuotaExceededError'?'Local storage is full. Try fewer frames.':e.message
     return
   }
   dialog.close()
   note(person.name+' · '+stageTitle(stage)+(reset?' restored to default.':' saved on this device.'))
 }
 let shareRequest=0
 el('motionShare').onclick=async()=>{
   const request=++shareRequest
   pause();render()
   try{
     const scene=stageScene(target.stage,editor.draft)
     const clip=example(editor.draft)
     const next=el('shareContinue')
     el('shareTitle').textContent='Share '+stageTitle(scene.stage)+' animation'
     el('shareError').textContent=''
     next.disabled=true
     const preview=i=>matrix(el('sharePreview'),clip.frames[i%clip.frames.length])
     preview(0)
     share.showModal()
     let i=0
     const timer=matchMedia('(prefers-reduced-motion: reduce)').matches?null:setInterval(()=>preview(++i),clip.delay)
     share.onclose=()=>clearInterval(timer)
     el('shareBack').onclick=()=>share.close()
     el('sharePack').onclick=()=>exportPack(editor.draft,'stage-'+scene.stage)
     const code=await encodeData(scene)
     if(!share.open||request!==shareRequest)return
     next.onclick=async()=>{
       try{
         if(bridge)await bridge.postMessage({action:'shareStage',code})
         else if(window.shareStageDraft){await window.shareStageDraft(code);dialog.close()}
         else window.open('https://hechen.github.io/pixel-desk/#stage/'+code,'_blank','noopener,noreferrer')
         share.close()
       }catch{el('shareError').textContent='Unable to open the marketplace. Save a pack to upload on the website.'}
     }
     next.disabled=false
   }catch(e){el(share.open?'shareError':'motionError').textContent=e.message}
 }
 el('motionSave').onclick=finish
 el('motionReset').onclick=()=>editor.replace(stageClip(target.person,target.stage))
 el('motionCancel').onclick=()=>dialog.close()
 dialog.onclose=pause
 return options=>{
   target=options;tick=0;pause()
   el('motionTitle').textContent=target.person.name+' · '+stageTitle(target.stage)
   el('motionError').textContent=''
   original=target.custom&&!target.plugin?serialize(stageClip(target.person,target.stage)):null
   editor.load(target.clip)
   checkDefault()
   render()
   dialog.showModal()
   dialog.scrollTop=0
 }
}
