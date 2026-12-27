import {sessionList} from './sessions.js'
import {residents,office} from '../art/office.js'
import {checkSheet,isCharacter,poses} from '../sdk/src/office.js'
import {bytes,pack} from '../art/packs.js'

const el=id=>document.getElementById(id)
const key='pixel-office-v1'
const names={idle:'Idle',work:'Working',done:'Done',error:'Error'}
const defaults=['bot','fox']
export function officeControls({bridge,redraw,note,edit,editStage}){
 let split=!!bridge
 const roster=sessionList({notify,redraw,note,bridge,editStage})
 let enabled=false,ids=defaults.slice(),members=residents.slice(),actual=['idle','idle'],auto=false
 const selectors=[el('leftDesk'),el('rightDesk')]
 const poseMenus=[el('leftPose'),el('rightPose')]
 let cache,local,installed=[]
 const localKey='office-character-draft'
 try{
   const scene=checkSheet(JSON.parse(localStorage.getItem(localKey)))
   local={id:'local',name:'My character',scene}
 }catch{}
 try{
   const saved=JSON.parse(localStorage.getItem(key))
   if(saved?.split!==undefined)split=saved.split===true
   if(saved?.ids?.length===2&&Array.isArray(saved.ids)){ids=saved.ids;enabled=saved.enabled===true}
 }catch{}
 const cast=()=>ids.map((id,i)=>members.find(m=>m.id===id)??residents[i])
 function notify(){
   if(bridge)bridge.postMessage({action:'style',name:enabled?(split?'sessions':'office'):'classic',pin:split?roster.pin:''}).catch(e=>note(e.message,true))
 }
 function save(){
   try{localStorage.setItem(key,JSON.stringify({enabled,ids,split}))}catch{note('Office settings are available for this session only.',true)}
   notify()
 }
 function sync(){
   el('classicControls').hidden=enabled
   el('officeControls').hidden=!enabled
   el('officeBar').hidden=!enabled
   el('officeMode').setAttribute('aria-pressed',String(enabled))
   el('classicMode').setAttribute('aria-pressed',String(!enabled))
   for(const [i,menu] of poseMenus.entries()){
     menu.options[0].textContent=auto?'Live · '+names[actual[i]]:'Demo · Working'
   }
   el('desks').hidden=split
   el('sessionList').hidden=!split
   el('showSessions').setAttribute('aria-pressed',String(split))
   el('showPair').setAttribute('aria-pressed',String(!split))
   el('deskHint').hidden=split&&!roster.count
   el('deskHint').textContent=split?'Project names stay on this Mac. Nicknames appear on the clock. Resting sessions stay here for 10 minutes.':poseMenus.some(m=>m.value!=='follow')?'Pose overrides affect only this preview and exported frames.':auto?'Following new activity. When both desks rest, your playlist resumes.':bridge?'Enable Automatic status to follow Codex and Claude Code.':'Demo poses only. Use the Mac app to follow local sessions.'
 }
 function select(value){
   enabled=value
   sync();save();redraw()
 }
 function install(items){
   const previous=cast()
   installed=items
   members=[...residents,...(local?[local]:[]),...items.filter(item=>{
     if(!isCharacter(item))return false
     try{checkSheet(item.scene);return true}catch{return false}
   })]
   roster.setOptions(members,items)
   const next=cast()
   ids=next.map(p=>p.id)
   selectors.forEach((menu,i)=>{
     menu.replaceChildren(...members.map(m=>new Option(m.name+(m.author?' · @'+m.author:''),m.id)))
     menu.value=ids[i]
   })
   if(next.some((p,i)=>p!==previous[i])){cache=null;save();redraw()}
 }
 function render(pair){
   const stamp=pair.join('/')+'|'+ids.join('/')
   if(cache?.stamp!==stamp)cache={stamp,clip:office(...cast(),...pair)}
   return cache.clip
 }
 const preview=()=>poseMenus.map((menu,i)=>menu.value==='follow'?(auto?actual[i]:'work'):menu.value)
 selectors.forEach((menu,i)=>{
   menu.onchange=()=>{ids[i]=menu.value;save();redraw()}
   poseMenus[i].append(new Option('Follow','follow'),...poses.map(p=>new Option('Preview · '+names[p],p)))
   poseMenus[i].onchange=()=>{sync();redraw()}
   el(i?'editRight':'editLeft').onclick=()=>{
     const {scene}=cast()[i]
     edit(pack(scene.frames.map(s=>Uint8Array.from(s,c=>parseInt(c,16))),scene.delay))
     note('Character sheet · Idle, Working, Done, Error. Each pose is 13 × 13. Leave the bottom three rows clear. Save pack for the SDK.')
   }
 })
 el('showPair').onclick=()=>{split=false;select(true)}
 el('showSessions').onclick=()=>{split=true;select(true)}
 el('officeMode').onclick=()=>select(true)
 el('classicMode').onclick=()=>select(false)
 window.renderOffice=(left,right,session,index,count)=>btoa(String.fromCharCode(...bytes(
   session?.id?roster.render(session,index,count):render([left,right])
 )))
 sync()
 return {
   get enabled(){return enabled},install,notify,
   applyStage(item,done){
     roster.applyStage(item,()=>{split=true;select(true);done()})
   },
   animate(time){if(split)roster.animate(time)},
   saveDraft(draft){
     const frames=draft.frames.map(frame=>{
       if(frame.some(v=>v>15))throw Error('Use the first 16 swatches including the eraser.')
       return Array.from(frame,v=>v.toString(16)).join('')
     })
     const scene=checkSheet({type:'frames',frames,delay:draft.delay})
     localStorage.setItem(localKey,JSON.stringify(scene))
     local={id:'local',name:'My character',scene}
     install(installed)
     if(ids.includes('local')){cache=null;notify()}
   },
   preview:()=>split&&roster.active?roster.preview():render(preview()),
   label:()=>split&&roster.active?roster.label:['Codex','Claude Code'].map((agent,i)=>agent+' · '+cast()[i].name+' · '+names[preview()[i]]).join(', '),
   choose(item,side){
     if(!members.includes(item))install([...installed.filter(m=>m.id!==item.id),item])
     if(!members.includes(item))throw Error('This character needs a valid four-pose sheet.')
     split=false
     ids[side]=selectors[side].value=item.id
     select(true)
   },
   receive(d){
     roster.receive(d)
     auto=d.automatic
     actual=[d.codex,d.claude].map(s=>poses.includes(s)?s:'idle')
     sync()
   }
 }
}
