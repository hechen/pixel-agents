import {pluginControls} from './plugins.js'
import {plugins} from '../art/plugins.js'
import {cities,city,spec,instant,loadWeather,cached,local,remaining,value,renderLive} from '../art/live.js'
const el=id=>document.getElementById(id)
const keys=['city','units','metric','clockA','clockB','mode','until','eventName']
export const isLive=tab=>tab==='weather'||tab==='world'||tab==='plugins'
export function controls(getTab,redraw){
 let lastMinute=-1,token=0
 window.renderLive=renderLive
 const source=pluginControls(getTab,redraw)
 for(const id of ['city','clockA','clockB']){
   for(const c of [...cities].sort((a,b)=>a.name.localeCompare(b.name)))el(id).add(new Option(c.name+' · '+c.id,c.id))
   el(id).value=id==='clockB'?'SHA':'SEA'
 }
 const then=new Date(Date.now()+3600000)
 el('until').value=new Date(then.getTime()-then.getTimezoneOffset()*60000).toISOString().slice(0,16)
 try{
   const saved=JSON.parse(localStorage.getItem('live-controls'))
   if(saved)for(const key of keys){
     if(typeof saved[key]!=='string')continue
     const input=el(key)
     if(input.tagName==='SELECT'&&![...input.options].some(o=>o.value===saved[key]))continue
     input.value=saved[key]
   }
 }catch{}
 function read(){
   if(getTab()==='plugins')return source.read()
   if(getTab()==='weather')return spec({kind:'weather',id:el('city').value,unit:el('units').value,view:el('metric').value})
   const mode=el('mode').value
   if(mode==='countdown')return spec({kind:'countdown',label:el('eventName').value.trim()||'COUNTDOWN',target:new Date(el('until').value).getTime()})
   return spec({kind:'world',view:mode,id:el('clockA').value,other:el('clockB').value})
 }
 function title(d){
   if(d.kind==='day')return 'Day Progress'
   if(d.kind==='plugin')return plugins[d.plugin]+(['actions','stats'].includes(d.plugin)?' · '+d.repo:d.plugin==='feed'?' · '+d.port:'')
   return d.kind==='countdown'?d.label:d.kind==='weather'?city(d.id).name+' · '+({temp:'Weather',humidity:'Humidity',wind:'Wind'})[d.view]:d.view==='pair'?d.id+' / '+d.other:city(d.id).name+' · Date'
 }
 function detail(d){
   if(d.kind==='weather'){
     const r=cached(d.id)
     el('weatherStatus').classList.toggle('bad',!!r&&!r.at)
     el('refreshWeather').textContent=r&&!r.at?'Retry':'Refresh'
     el('weatherStatus').textContent=!r?'Updating…':!r.at?'Weather unavailable. Retrying in two minutes.':(r.stale?'Cached · ':'')+r.condition+' · '+value(d,r)+' · '+(d.view==='temp'?Math.round(r.humidity)+'% humidity':value({...d,view:'temp'},r))+' · '+local(d.id,r.at).time+' in '+city(d.id).name
   }else{
     el('zoneInfo').textContent=d.kind==='countdown'?remaining(d.target,Date.now())+' · Uses your Mac’s time zone':(d.view==='pair'?[d.id,d.other]:[d.id]).map(id=>city(id).name+' · '+local(id,Date.now()).date+' '+local(id,Date.now()).time).join('   /   ')
   }
 }
 async function refresh(force=false){
   if(!isLive(getTab()))return
   const n=++token
   if(getTab()==='plugins')return source.refresh()
   const mode=el('mode').value
   el('datePicker').hidden=mode!=='countdown';el('pairPicker').hidden=mode==='countdown'
   el('secondZone').hidden=el('swapZones').hidden=mode!=='pair'
   let d
   try{d=read()}catch{el('zoneInfo').textContent='Enter a valid event name, date and time.';return}
   lastMinute=Math.floor(Date.now()/60000)
   detail(d);redraw()
   if(d.kind==='weather'){
     if(force)el('weatherStatus').textContent='Refreshing…'
     const r=await loadWeather(d.id,force)
     if(n!==token||getTab()!=='weather')return
     detail(d);redraw()
     if(force&&r.at)el('weatherStatus').textContent+=' · Checked'
   }
 }
 function change(){
   el('eventName').value=el('eventName').value.toUpperCase().replace(/[^A-Z0-9 .!?-]/g,'')
   try{localStorage.setItem('live-controls',JSON.stringify(Object.fromEntries(keys.map(k=>[k,el(k).value]))))}catch{}
   refresh()
 }
 for(const id of keys)el(id).onchange=change
 el('eventName').oninput=change
 el('swapZones').onclick=()=>{const a=el('clockA').value;el('clockA').value=el('clockB').value;el('clockB').value=a;change()}
 el('refreshWeather').onclick=()=>refresh(true)
 setInterval(()=>{if(!document.hidden&&getTab()!=='plugins'&&isLive(getTab())&&lastMinute!==Math.floor(Date.now()/60000))refresh()},1000)
 return {refresh,read,title,source}
}
