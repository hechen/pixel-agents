import {pluginSpec,sampleKey,pluginFace,readPlugin,sample,timerRead,changeTimer,focusAt} from '../art/plugins.js'
import {dayProgress} from '../art/live.js'
import {pack,blank} from '../art/packs.js'

const el=id=>document.getElementById(id)
const hints={
 stats:'Top row · stars and forks. Bottom row · open PRs and open issues. Refreshes about every 15 minutes. For private repos, select GitHub CLI before connecting. Rotation displays the repo name.',
 music:'Open the player, then choose Connect. Allow Automation in System Settings → Privacy & Security to read playback.',
 calendar:'Shows the next or current timed event within 24 hours. Allow Full Access in System Settings → Privacy & Security → Calendars. Pixel Desk only reads events.',
 focus:'The timer moves through focus and break periods automatically. Reset to change the lengths.',
 system:'CPU, estimated active + wired + compressed memory, and used disk space on this Mac. Updates every 10 seconds.',
 actions:'Latest run on GitHub.com. Checks every two minutes. Choose GitHub CLI for private repositories. Leave filters blank to include all runs.',
 feed:''
}
const examples={
 stats:{stars:1832,forks:96,prs:18,issues:74},
 music:{state:'playing',title:'CITY LIGHTS',artist:'SAMPLE',progress:.56},
 calendar:{start:Date.now()+900000,end:Date.now()+2700000,title:'TEAM SYNC'},
 system:{cpu:27,ram:63,disk:48},actions:{state:'success',number:142},
 feed:{version:1,type:'card',label:'DAY PROGRESS',value:'68% OF DAY',progress:.68,accent:'gold'}
}
export function statsSummary({stars,forks,prs,issues}){
 const count=(n,label)=>n.toLocaleString()+' '+label+(n===1?'':'s')
 return [count(stars,'star'),count(forks,'fork'),count(prs,'open PR'),count(issues,'open issue')].join('  ·  ')
}
export function pluginControls(getTab,redraw){
 const bridge=globalThis.webkit?.messageHandlers?.pixel
 const connected=new Set()
 let plugin='focus',request=0,next=0,useDay=false
 const day=()=>plugin==='feed'&&useDay
 const active=()=>getTab()==='plugins'
 const fields={work:'workMinutes',rest:'breakMinutes',rounds:'rounds'}
 const status=msg=>{if(el('pluginStatus').textContent!==msg)el('pluginStatus').textContent=msg}
 try{
   const saved=JSON.parse(localStorage.getItem('github-stats-settings'))
   if(saved?.plugin==='stats'){
     const d=pluginSpec(saved)
     el('statsRepo').value=d.repo;el('statsView').value=d.view;el('statsCLI').checked=d.cli
   }
 }catch{}
 function read(){
   if(day())return {kind:'day'}
   if(plugin==='stats')return pluginSpec({plugin,repo:el('statsRepo').value,cli:el('statsCLI').checked,view:el('statsView').value})
   return pluginSpec({plugin,player:el('player').value,titles:el(plugin==='music'?'songTitle':'eventTitle').checked,
     metric:el('systemMetric').value,repo:el('repo').value.trim(),branch:el('branch').value.trim(),
     workflow:el('workflow').value.trim(),cli:el('ghCLI').checked,port:el('feedPort').value})
 }
 function demo(){
   if(plugin==='focus'||day())return false
   if(!bridge)return true
   try{return !sample(read())}catch{return true}
 }
 function ready(){
   if(plugin==='focus'||day())return true
   try{
     const d=read(),s=sample(d)
     return !!bridge&&!!s&&!s.problem&&(plugin==='system'||connected.has(sampleKey(d)))&&(plugin!=='feed'||s.expires>Date.now())
   }catch{return false}
 }
 function preview(){
   if(day())return dayProgress()
   if(demo()||plugin==='feed'&&!ready()){
     const d={plugin,player:el('player').value,metric:el('systemMetric').value,titles:el(plugin==='music'?'songTitle':'eventTitle').checked}
     if(plugin==='stats'){d.view=el('statsView').value;d.repo='demo/sample'}
     return pluginFace(d,{...examples[plugin],expires:Date.now()+60000})
   }
   try{const d=read();return pluginFace(d,sample(d))}catch{return pack([blank()])}
 }
 function timerUI(){
   const t=timerRead(),r=focusAt(t,Date.now())
   const running=t.since!==null&&!r.done
   el('timerStart').textContent=r.done?'Restart timer':running?'Pause timer':t.elapsed?'Resume timer':'Start timer'
   el('timerSkip').disabled=r.done
   for(const id of Object.values(fields))el(id).disabled=running||t.elapsed>0||r.done
   status((r.done?'Complete':r.phase==='BREAK'?'Break':'Focus')+' · '+r.round+' of '+t.rounds+(running?' · Running':!r.done&&t.elapsed?' · Paused':''))
 }
 function saveTimer(t){
   try{localStorage.setItem('focus-state',JSON.stringify(t))}catch{status('Enable local storage to run the timer.');return}
   timerUI();redraw()
   bridge?.postMessage({action:'timerChanged'}).catch(()=>status('Unable to refresh the clock.'))
 }
 for(const [key,id] of Object.entries(fields)){
   const input=el(id)
   input.value=timerRead()[key]
   input.onchange=()=>{
     const value=Number(input.value)
     if(!Number.isInteger(value)||value<1||value>99){input.value=timerRead()[key];status('Use a whole number from 1 to 99.');return}
     saveTimer({...timerRead(),[key]:value})
   }
 }
 el('timerStart').onclick=()=>{
   const t=timerRead()
   saveTimer(changeTimer(t,t.since!==null&&!focusAt(t,Date.now()).done?'pause':'start'))
 }
 el('timerSkip').onclick=()=>saveTimer(changeTimer(timerRead(),'skip'))
 el('timerReset').onclick=()=>saveTimer(changeTimer(timerRead(),'reset'))
 function describe(s){
   if(s.problem)return s.detail||'Could not read this source.'
   if(plugin==='stats')return statsSummary(s)
   if(plugin==='feed')return s.type==='frames'?s.frames.length+' frames · '+s.delay+' ms':'Connected · '+s.label
   if(plugin==='system')return 'CPU '+s.cpu+'%　 Memory '+s.ram+'%　 Disk '+s.disk+'%'
   if(plugin==='music')return [s.state,s.title,s.artist].filter(Boolean).join(' · ')
   if(plugin==='actions')return s.empty?'No matching runs':'Run #'+s.number+' · '+s.state.replaceAll('_',' ')
   if(s.empty)return 'No timed events in the next 24 hours.'
   const started=s.start<=Date.now()
   return (s.title||'Event')+(started?' ends at ':' starts at ')+new Date(started?s.end:s.start).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
 }
 async function refresh(ask=false){
   if(!active())return
   const n=++request
   const feed=plugin==='feed'
   el('guide').hidden=!feed
   el('pluginHelp').hidden=feed
   el('connectSource').hidden=feed||plugin==='focus'||!bridge
   el('instructions').hidden=!bridge
   if(feed){
     el('try').textContent=day()?'Exit demo':'Run demo'
     el('try').classList.toggle('primary',!day())
     el('guidance').textContent=day()?'This built-in preview follows your Mac’s local time. The bar fills up until midnight.':'A local feed shows updates from another program on this Mac. Try Day Progress without installing anything.'
   }
   for(const panel of document.querySelectorAll('[data-config]'))panel.hidden=panel.dataset.config!==plugin
   const connect=el(feed?'connectFeed':'connectSource')
   connect.disabled=false;connect.textContent='Connect'
   el('pluginHelp').textContent=hints[plugin]
   next=Infinity
   if(day()){
     status('');next=(Math.floor(Date.now()/60000)+1)*60000;redraw();return
   }
   if(plugin==='focus'){timerUI();redraw();return}
   if(!bridge){status('Sample data · Open the Mac app to connect.');redraw();return}
   let d
   try{d=read()}catch(e){status(e.message);connect.disabled=true;redraw();return}
   const k=sampleKey(d)
   if(!ask&&plugin!=='system'&&!connected.has(k)){
     status(feed?'':'Choose Connect to preview this source.');redraw();return
   }
   if(ask||!sample(d)){status('Connecting…');redraw()}
   connect.disabled=true
   const s=await readPlugin(d,bridge,ask,ask)
   if(n!==request||!active())return
   if(!s.problem){
     connected.add(k)
     if(plugin==='stats')try{localStorage.setItem('github-stats-settings',JSON.stringify(d))}catch{}
   }
   connect.disabled=false;connect.textContent=s.problem?'Retry':'Refresh'
   status(describe(s));redraw()
   if(connected.has(k)||plugin==='system')next=Date.now()+({stats:900000,actions:120000,calendar:60000}[plugin]||10000)
 }
 el('try').onclick=()=>{useDay=!useDay;refresh()}
 el('connectFeed').onclick=()=>{useDay=false;refresh(true)}
 el('connectSource').onclick=()=>refresh(true)
 for(const input of document.querySelectorAll('#plugins input:not([id=rounds],[id=workMinutes],[id=breakMinutes]),#plugins select')){
   input.oninput=()=>{
     if(input.id==='feedPort')useDay=false
     if(input.type==='checkbox'&&['calendar','music'].includes(plugin)){
       for(const titles of [false,true])if(connected.has(sampleKey({...read(),titles})))connected.add(sampleKey(read()))
     }
     refresh()
   }
 }
 setInterval(()=>{
   if(!active()||document.hidden)return
   if(plugin==='focus'){timerUI();redraw()}
   else if(Date.now()>=next)refresh()
   else if(plugin==='feed'&&!day()&&!demo()&&sample(read())?.expires<=Date.now()){status('Feed expired. Waiting for new data.');redraw()}
 },1000)
 function setupFeed(port){
   plugin='feed';useDay=false
   el('instructions').open=true
   el('feedPort').value=port
   connected.delete(sampleKey(read()))
 }
 function select(id){plugin=id}
 return {refresh,read,preview,ready,demo,setupFeed,select,day,get id(){return plugin}}
}
