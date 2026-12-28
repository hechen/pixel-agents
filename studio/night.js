import {nightScene} from '../art/night.js'
import {matrix} from './market.js'

const el=id=>document.getElementById(id)
const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
export function nightControls(bridge,note){
 const button=el('night'),dialog=el('nightSettings'),form=el('nightForm')
 let schedule=window.nightSchedule??{enabled:false,start:1320,end:540,screen:'drift'}
 let active=false,timer
 const update=()=>{
   button.classList.toggle('active',active)
   button.querySelector('span').textContent=active?'Do Not Disturb on':schedule.enabled?'Scheduled':'Do Not Disturb'
   button.title=schedule.enabled?'Do Not Disturb · '+time(schedule.start)+' – '+time(schedule.end):'Do Not Disturb'
 }
 function preview(){
   clearInterval(timer)
   const clip=nightScene(el('nightStyle').value)
   let i=0
   const draw=()=>matrix(el('nightSample'),clip.frames[i++%clip.frames.length])
   draw()
   if(clip.frames.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(draw,clip.delay)
 }
 button.hidden=!bridge
 button.onclick=()=>{
   el('nightBackup').open=false
   el('nightDaily').checked=schedule.enabled
   el('nightStart').value=time(schedule.start)
   el('nightEnd').value=time(schedule.end)
   el('nightStyle').value=schedule.screen
   el('nightError').textContent=''
   el('nightOff').hidden=!active&&!schedule.enabled&&!schedule.until
   el('nightNow').hidden=active
   dialog.showModal()
   preview()
 }
 form.oninput=()=>{el('nightError').textContent=''}
 el('nightStyle').onchange=preview
 el('nightCancel').onclick=()=>dialog.close()
 dialog.onclose=()=>clearInterval(timer)
 el('nightExport').onclick=()=>{if(form.reportValidity())save(el('nightExport'))}
 form.onsubmit=event=>{event.preventDefault();save(event.submitter)}
 async function save(submitter){
   const now=submitter===el('nightNow'),off=submitter===el('nightOff')
   const backup=submitter===el('nightExport')
   if(backup&&!el('nightDaily').checked){el('nightError').textContent='Select Repeat every day to export a NAS schedule.';return}
   const next=off?{...schedule,enabled:false,until:null}:{
     enabled:el('nightDaily').checked,start:el('nightStart').valueAsNumber/60000,
     end:el('nightEnd').valueAsNumber/60000,screen:el('nightStyle').value
   }
   if(!off&&next.start===next.end){el('nightError').textContent='Choose different start and end times.';return}
   const buttons=form.querySelectorAll('button')
   buttons.forEach(b=>b.disabled=true)
   try{
     const result=await bridge.postMessage({action:'night',data:JSON.stringify(next),now:now?'yes':'no',synology:backup?'yes':'no'})
     if(!result)return
     schedule=JSON.parse(result)
     update()
     dialog.close()
     if(backup){note('Saved. Copy the script to your NAS and schedule it in DSM.');return}
     note(el('link').classList.contains('online')||off?'':'Settings saved. Connect a clock to apply them.')
   }catch(e){el('nightError').textContent=e.message}
   finally{buttons.forEach(b=>b.disabled=false)}
 }
 update()
 return {receive(d){active=!!d.night;update()},get active(){return active}}
}
