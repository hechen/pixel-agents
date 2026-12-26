import {statsFrame} from '../sdk/examples/stats-face.js'
import {drawText} from './frames.js'
import {blank,pack,sequence} from './packs.js'
import {validate} from '../sdk/src/protocol.js'
import {bigNumber} from './numbers.js'

export const plugins={
  music:'Now Playing', calendar:'Calendar', focus:'Pomodoro',
  actions:'GitHub Actions',system:'System', feed:'Local feed',stats:'GitHub Stats'
}
export function pluginSpec(d){
 const base={kind:'plugin',plugin:d.plugin}
 switch(d.plugin){
  case 'music':return {...base,player:d.player==='spotify'?'spotify':'music',titles:d.titles===true}
  case 'calendar':return {...base,titles:d.titles===true}
  case 'focus':return base
  case 'stats':{
    let repo=typeof d.repo==='string'?d.repo.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,''):''
    if(repo.toLowerCase()==='hechen/pixel-agents')repo='hechen/pixel-desk'
    if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(repo)||repo.includes('..')||repo.endsWith('/.'))throw Error('Use owner/name or a GitHub.com repository URL.')
    return {...base,repo,cli:d.cli===true,view:['rotate','stars','forks','prs','issues'].includes(d.view)?d.view:'all'}
  }
  case 'actions':{
    if(typeof d.repo!=='string'||!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(d.repo)||d.repo.includes('..')||d.repo.endsWith('/.'))throw Error('Enter a GitHub repository as owner/name.')
    const branch=d.branch??'',workflow=d.workflow??''
    if(typeof branch!=='string'||typeof workflow!=='string')throw Error('Invalid workflow filters.')
    if(!/^[A-Za-z0-9_./-]{0,120}$/.test(branch)||branch.includes('..'))throw Error('Check the branch.')
    if(workflow&&(!/^[A-Za-z0-9_.-]{1,96}\.ya?ml$/.test(workflow)||workflow.includes('..')))throw Error('Use a workflow file name ending in .yml or .yaml.')
    return {...base,repo:d.repo.toLowerCase()==='hechen/pixel-agents'?'hechen/pixel-desk':d.repo,branch,workflow,cli:d.cli===true}
  }
  case 'system':return {...base,metric:['ram','disk'].includes(d.metric)?d.metric:'cpu'}
  case 'feed':{
    const port=Number(d.port)
    if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose a port between 1024 and 65535.')
    return {...base,port}
  }
  default:throw Error('Unknown plugin.')
 }
}
export function focusAt(timer,now){
 const elapsed=timer.elapsed+(timer.since===null?0:Math.max(0,now-timer.since))
 const focus=timer.work*60000,rest=timer.rest*60000,cycle=focus+rest
 const round=Math.floor(elapsed/cycle)+1,offset=elapsed%cycle
 const done=round>timer.rounds||round===timer.rounds&&offset>=focus
 const onBreak=offset>=focus
 const left=done?0:onBreak?cycle-offset:focus-offset
 const seconds=Math.ceil(left/1000)
 return {done,round:Math.min(timer.rounds,round),phase:done?'DONE':onBreak?'BREAK':'FOCUS',remaining:left,
         label:String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'),
         progress:1-left/(onBreak?rest:focus)}
}
export const defaultTimer=()=>({work:25,rest:5,rounds:4,since:null,elapsed:0})
export function changeTimer(timer,command,now=Date.now()){
 const {done,remaining}=focusAt(timer,now)
 const elapsed=timer.elapsed+(timer.since===null?0:Math.max(0,now-timer.since))
 switch(command){
  case 'start':return {...timer,elapsed:done?0:elapsed,since:now}
  case 'pause':return {...timer,elapsed,since:null}
  case 'skip':return {...timer,elapsed:elapsed+remaining,since:timer.since===null?null:now}
  case 'reset':return {...timer,elapsed:0,since:null}
  default:throw Error('Unknown timer action')
 }
}
export function timerRead(){
 try{
   const t=JSON.parse(localStorage.getItem('focus-state'))
   if([t.work,t.rest,t.rounds].every(n=>Number.isInteger(n)&&n>0&&n<=99)&&Number.isFinite(t.elapsed)&&t.elapsed>=0&&(t.since===null||Number.isFinite(t.since)))return t
 }catch{}
 return defaultTimer()
}
function rect(f,x,y,w,h,c){
 for(let i=0;i<w;i++)for(let j=0;j<h;j++)if(x+i>=0&&x+i<52&&y+j>=0&&y+j<16)f[(y+j)*52+x+i]=c
}
function track(f,n,c,x=0,w=52){
 rect(f,x,15,w,1,3)
 rect(f,x,15,Math.round(Math.max(0,Math.min(1,n))*w),1,c)
}
function line(f,x,y,s,c,t=0,width=52-x){
 const text=String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 .,:!?+&%°'/-]/g,' ').trim()||'...'
 const overflow=Math.max(0,text.length*4-1-width)
 const offset=overflow?Math.round(overflow*Math.max(0,Math.min(1,(t-3)/18))):0
 const pixels=blank()
 for(let i=0;i<text.length;i++)drawText(pixels,x+i*4-offset,y,text[i],c)
 for(let row=y;row<y+5;row++)for(let col=x;col<x+width;col++)if(pixels[row*52+col])f[row*52+col]=c
}
export function card(label,value,accent=8,progress){
 const f=blank()
 line(f,0,1,label,accent);line(f,0,8,value,1)
 if(progress!==undefined)track(f,progress,accent)
 return pack([f])
}
export function packetScene(packet,now=Date.now()){
 validate(packet,now)
 if(packet.type==='frames')return pack(packet.frames.map(s=>Uint8Array.from(s,c=>parseInt(c,16))),packet.delay)
 return card(packet.label,packet.value,({gold:20,green:14,cyan:8,red:6,pink:16,violet:12})[packet.accent],packet.progress)
}
export function pluginFace(d,data,now=Date.now(),timer,onDevice=false){
 if(d.plugin==='focus'){
   timer??=timerRead()
   const duration=timer.since!==null&&onDevice&&!focusAt(timer,now).done?15:1
   return pack(sequence(i=>{
     const f=blank(),r=focusAt(timer,now+i*1000),accent=r.phase==='FOCUS'?10:14
     line(f,0,1,r.phase,accent)
     line(f,0,8,timer.since===null&&timer.elapsed&&!r.done?'PAUSE':r.round+'/'+timer.rounds,5)
     bigNumber(f,r.label,21,1,31,12,1)
     track(f,r.progress,accent);return f
   },duration),1000)
 }
 if(!data||data.problem)return card(plugins[d.plugin],data?.problem||'CONNECT',data?.problem?6:8)
 if(d.plugin==='stats'){
   if(!d.view||d.view==='all')return pack([statsFrame(data)])
   const metrics=[['stars','STARS',7],['forks','FORKS',8],['prs','OPEN PRS',12],['issues','ISSUES',14]]
   const list=d.view==='rotate'?metrics:metrics.filter(([key])=>key===d.view)
   const frames=list.flatMap(([key,label,c])=>{
     const f=blank(),value=String(data[key])
     line(f,0,1,(d.repo||'owner/repo').split('/').pop().slice(0,13),5)
     line(f,0,9,label,c)
     const width=51-label.length*4
     const text=value.length*4-1>width?String(Math.round(data[key]/1000))+'K':value
     line(f,52-text.length*4,9,text,1)
     return d.view==='rotate'?[f,f.slice()]:[f]
   })
   return pack(frames,1500)
 }
 if(d.plugin==='feed'){
   try{return packetScene(data,now)}catch{return card('LOCAL FEED','EXPIRED',7)}
 }
 if(d.plugin==='system'){
   const f=blank()
   const keys=['cpu','ram','disk'].sort((a,b)=>a===d.metric?-1:b===d.metric?1:0)
   for(const [i,key] of keys.entries()){
     const c=({cpu:8,ram:14,disk:16})[key],n=data[key]
     const x=i===0?0:23
     line(f,x,i===0?1:i===1?1:9,key==='disk'?'SSD':key,c)
     if(i===0){line(f,0,8,n+'%',1);track(f,n/100,c,0,19)}
     else line(f,36,i===1?1:9,n+'%',1)
   }
   return pack([f])
 }
 if(d.plugin==='calendar'){
   if(data.empty)return card('NEXT 24H','NO EVENTS',14)
   if(data.end<=now)return card('CALENDAR','UPDATING',7)
   const active=data.start<=now,minutes=Math.ceil(((active?data.end:data.start)-now)/60000)
   const when=minutes<60?minutes+'M':Math.floor(minutes/60)+'H '+String(minutes%60).padStart(2,'0')
   const title=(d.titles&&data.title)|| (active?'IN MEETING':'NEXT EVENT')
   return pack(sequence(t=>{
     const f=blank()
     rect(f,1,2,13,11,active?10:8)
     rect(f,2,5,11,7,0)
     for(const x of [4,10])rect(f,x,0,1,3,1)
     for(const x of [3,6,9])for(const y of [6,9])rect(f,x,y,2,2,x===6&&y===9?20:4)
     line(f,16,1,title.slice(0,24),active?10:8,t)
     line(f,16,8,(active?'LEFT ':'IN ')+when,1,t)
     track(f,active?(now-data.start)/(data.end-data.start):1-minutes/1440,active?10:8)
     return f
   },24),180)
 }
 if(d.plugin==='music'){
   if(data.state==='stopped')return card('NOW PLAYING','STOPPED',4)
   const active=data.state==='playing'
   return pack(sequence(t=>{
     const f=blank()
     for(let j=0;j<5;j++){
       const h=active?Math.round(6+5*Math.sin(t*Math.PI/6+j)*Math.cos(t*Math.PI/12+j)):2
       rect(f,j*3,13-h,2,h,[8,14,20,10,16][j])
     }
     line(f,17,1,(d.titles&&data.title|| (active?'PLAYING':'PAUSED')).slice(0,23),1,t)
     line(f,17,8,(d.titles&&data.artist|| (d.player==='spotify'?'SPOTIFY':'MUSIC')).slice(0,23),14,t)
     track(f,data.progress??0,8)
     return f
   },24),180)
 }
 if(data.empty)return card('ACTIONS','NO RUNS',4)
 const status=({success:'PASSED',failure:'FAILED',in_progress:'RUNNING',timed_out:'TIMEOUT',action_required:'APPROVAL'})[data.state]||String(data.state).replaceAll('_',' ')
 const accent=data.state==='success'?14:['failure','timed_out'].includes(data.state)?6:7
 return pack(sequence(t=>{
   const f=blank()
   line(f,0,1,'RUN '+data.number,5,t,35)
   line(f,0,8,status,accent,t,35)
   if(data.state==='success'){
     for(let i=0;i<5;i++)rect(f,37+i,6+i,2,2,accent)
     for(let i=0;i<9;i++)rect(f,41+i,10-i,2,2,accent)
   }else if(accent===6){
     for(let i=0;i<10;i++){
       rect(f,39+i,2+i,2,2,accent)
       rect(f,48-i,2+i,2,2,accent)
     }
   }else{
     for(let i=0;i<8;i++){
       const angle=i*Math.PI/4
       rect(f,43+Math.round(5*Math.cos(angle)),6+Math.round(5*Math.sin(angle)),2,2,i===Math.floor(t/3)?1:accent)
     }
   }
   if(data.state==='in_progress')rect(f,t*2,15,5,1,accent)
   else track(f,1,accent)
   return f
 },24),120)
}
const cache=new Map(),inflight=new Map()
export const pluginKey=d=>JSON.stringify(pluginSpec(d))
export const sampleKey=d=>pluginKey(d.plugin==='stats'?{...d,view:'all'}:d)
export function sample(d){return cache.get(sampleKey(d))?.result}
export async function readPlugin(d,bridge,ask=false,force=false){
 d=pluginSpec(d)
 const k=sampleKey(d),old=cache.get(k)
 if(inflight.has(k))return inflight.get(k)
 if(!force&&!ask&&old&&old.until>Date.now())return old.result
 if(d.plugin==='focus')return null
 const job=(async()=>{
   let result
   try{
     if(!bridge)throw Error('Open the Mac app for local data.')
     const message={action:'source',source:d.plugin,ask:ask?'yes':'no'}
     for(const [key,v] of Object.entries(d))message[key]=typeof v==='boolean'?v?'yes':'no':String(v)
     result=JSON.parse(await bridge.postMessage(message))
     if(d.plugin==='feed')validate(result)
     if(d.plugin==='stats'&&!['stars','forks','prs','issues'].every(key=>Number.isSafeInteger(result[key])&&result[key]>=0))throw Error('Missing GitHub count.')
   }catch(e){
     result={problem:d.plugin==='feed'?'FEED OFFLINE':['actions','stats'].includes(d.plugin)?'UNAVAILABLE':'CONNECT',detail:e.message}
   }
   const ttl=({stats:890000,actions:110000,calendar:45000,system:4500,music:4500,feed:4500})[d.plugin]||5000
   cache.set(k,{result,until:Date.now()+(result.problem?(d.plugin==='stats'?60000:5000):d.plugin==='feed'?Math.min(ttl,result.expires-Date.now()):ttl)})
   if(cache.size>40)cache.delete(cache.keys().next().value)
   return result
 })()
 inflight.set(k,job)
 try{return await job}finally{inflight.delete(k)}
}
