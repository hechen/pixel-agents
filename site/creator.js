import {checkPlugin} from '../sdk/src/registry.js'
import {checkSheet} from '../sdk/src/office.js'
import {checkStage,stageArt,stageScene,stages,stageTitle} from '../sdk/src/stages.js'
import {decodeData} from './submission.js'
import {parse,serialize} from '../art/packs.js'

export function makeScene(values,draft){
 const {type,label,value,accent,port}=values
 if(type==='card'||type==='feed'){
  const card={type:'card',label,value,accent}
  return type==='feed'?{type:'feed',port:Number(port),preview:card}:card
 }
 if(!draft)throw Error('Choose an exported pixel pack to preview it.')
 const {frames,delay}=parse(draft)
 if(type==='stage'){
  if(frames.some(f=>f.some((v,i)=>v&&i%52>=20)))throw Error('For a stage animation, keep the right 32 columns empty.')
  return stageScene(values.stage,{frames,delay})
 }
 const scene={type:'frames',delay,frames:frames.map(frame=>{
  if(frame.some(pixel=>pixel>15))throw Error('Use the first 16 swatches, including the eraser.')
  return Array.from(frame,pixel=>pixel.toString(16)).join('')
 })}
 return type==='character'?checkSheet(scene):scene
}

export function manifest(values,draft,listings){
 const {type,name,description,author}=values
 const slug=name.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
 if(!/^[a-z]/.test(slug)||slug.length<3)throw Error('Start the plugin name with a letter and use at least three Latin letters or digits.')
 const id=type==='stage'?'stage-'+slug:type==='character'?'office-'+slug:slug
 if(type!=='character'&&id.startsWith('office-'))throw Error('The office- prefix is reserved for characters.')
 if(listings.some(item=>item.id===id))throw Error('That plugin ID is taken. Try another name.')
 return checkPlugin({id,name:name.trim(),author:author.trim(),description:description.trim(),version:1,scene:makeScene(values,draft)})
}

export function creator(el,listings,show,download,review){
 const form=el('builder'),problem=el('problem')
 const values=()=>Object.fromEntries(new FormData(form))
 const stageMenu=form.elements.namedItem('stage')
 stageMenu.replaceChildren(...stages.map(stage=>new Option(stageTitle(stage),stage)))
 let pack=null
 function preview(){
  const data=values(),art=['frames','character','stage'].includes(data.type)
  el('targetStage').hidden=data.type!=='stage'
  el('feed').hidden=data.type!=='feed'
  form.elements.port.disabled=el('feed').hidden
  el('art').hidden=!art
  el('useDraft').hidden=data.type==='stage'
  el('art').querySelector('[data-editor]').textContent=data.type==='stage'?'Open stage editor ↗':'Draw in the editor ↗'
  el('lines').hidden=art
  el('how').textContent=data.type==='stage'?'Use Share in the Pixel Office stage editor or choose a pack with artwork in the left 20 columns. Up to 48 frames and all 24 colors. The sample label stays out of your submission.':(data.type==='character'?'Draw idle, work, done and error in four 13 × 13 cells. Leave the last three rows empty. ':'Draw on the full 52 × 16 grid. ')+'Use up to 32 frames and the first 16 swatches. Choose Save pack, then select that file here.'
  problem.textContent=''
  try{show(makeScene(data,pack))}
  catch(e){show(null);problem.textContent=e.message}
 }
 el('make').onclick=()=>{el('creator').showModal();preview()}
 el('submitPlugin').onclick=()=>el('make').click()
 el('useDraft').onclick=()=>{
  try{
   const saved=localStorage.getItem('draft')
   if(!saved)throw Error()
   pack=saved;el('pack').value='';preview()
  }catch{problem.textContent='Draw a frame first, or choose a saved pack below.'}
 }
 form.oninput=e=>{if(e.target!==el('pack'))preview()}
 el('pack').onchange=async e=>{
  const file=e.target.files[0]
  pack=null
  if(file?.size>65000){show(null);problem.textContent='Choose a pack under 65 KB.';return}
  try{if(file){const text=await file.text();if(e.target.files[0]!==file)return;pack=text}preview()}catch{problem.textContent='Could not read this file.'}
 }
 el('review').onclick=()=>{
  if(!form.reportValidity())return
  try{review(manifest(values(),pack,listings))}
  catch(e){problem.textContent=e.message}
 }
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   const p=manifest(values(),pack,listings)
   download(p.id+'.json',JSON.stringify(p,null,2))
   problem.textContent='Exported '+p.id+'.json. Choose Submit for review to share it.'
  }catch(e){problem.textContent=e.message}
 }
 return async code=>{
  if(!el('creator').open)form.reset()
  el('pack').value=''
  pack=null
  form.elements.namedItem('type').value='stage'
  try{
   const scene=checkStage(await decodeData(code))
   stageMenu.value=scene.stage
   pack=serialize(stageArt(scene))
   preview()
  }catch{
   preview()
   problem.textContent='This stage link is incomplete. Use Share again or choose a saved pack.'
  }
  if(!el('creator').open)el('creator').showModal()
  el('creator').scrollTop=0
 }
}
