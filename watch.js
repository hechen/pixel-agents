import {createHash,randomUUID} from 'node:crypto'
import {watch, readdirSync, lstatSync, openSync, closeSync, fstatSync, readSync, existsSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import {homedir} from 'node:os'
import {pathToFileURL} from 'node:url'

import {SessionState,event,activityOf} from './art/activity.js'
export {event,activityOf}
const salt=process.env.PIXEL_OFFICE_SALT||randomUUID()
const identity=file=>createHash('sha256').update(salt).update(file).digest('hex').slice(0,24)
export class Activity extends SessionState { constructor(){super(identity)} }
export function monitor(home,report,detailed=false,observe=watch){
 const activity=new Activity(), offsets=new Map(), pending=new Set(), watchers=[]
 const started=Date.now()
 let previous=activity.current(started,detailed)
 function update(){
   const next=activity.current(Date.now(),detailed)
   if(previous!==next){previous=next;report(next)}
 }
 function tail(file,agent){
   let fd
   try {
    fd=openSync(file,'r')
    const {size,ino}=fstatSync(fd)
    const old=offsets.get(file)
    const base=old?.ino===ino&&old.pos<=size?old.pos:0
    if(size===base)return
    const start=Math.max(base,size-2*1024*1024)
    const b=Buffer.alloc(size-start)
    const n=readSync(fd,b,0,b.length,start)
    let pos=start>base?b.indexOf(10)+1:0
    for(let end;pos<n&&(end=b.indexOf(10,pos))>=0;pos=end+1){
      try{
        const r=JSON.parse(b.toString('utf8',pos,end)), time=Date.parse(r.timestamp)
        if(time>=started&&time<=Date.now()+1000){
          const category=activityOf(agent,r)
          activity.ingest(file,agent,event(agent,r)??(category?'work':null),time,category)
        }
      }catch{}
    }
    offsets.set(file,{pos:start+pos,ino,size,agent})
    if(offsets.size>2048)offsets.delete(offsets.keys().next().value)
    update()
   }catch{}finally{if(fd!==undefined)closeSync(fd)}
 }
 for(const [agent,folder] of [['codex','.codex/sessions'],['claude','.claude/projects']]){
   const root=join(home,folder)
   if(!existsSync(root))continue
   const w=observe(root,{recursive:true},(_,name)=>{
     if(!name?.endsWith('.jsonl')||name.includes('subagents/')||name.includes('/agent-'))return
     const f=resolve(root,name)
     if(!f.startsWith(root+sep)||pending.has(f))return
     pending.add(f)
     setTimeout(()=>{pending.delete(f);tail(f,agent)},350)
   })
   w.on?.('error',()=>{w.close();report('stopped')})
   watchers.push(w)
 }
 if(!watchers.length)throw Error('No local session directories')
 // Recursive filesystem notifications can silently drop bursts on a busy Mac.
 // Reconcile recent Codex date buckets without walking the session archive.
 function reconcile(){
   for(const [file,old] of offsets){
     try{
       const info=lstatSync(file)
       if(!pending.has(file)&&info.isFile()&&(info.size!==old.size||info.ino!==old.ino))tail(file,old.agent)
     }catch{offsets.delete(file)}
   }
   const now=new Date()
   for(const days of [0,1]){
     const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()-days)
     const folder=join(home,'.codex/sessions',String(date.getFullYear()),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0'))
     try{
       for(const name of readdirSync(folder)){
         if(!name.endsWith('.jsonl')||name.startsWith('agent-'))continue
         const file=join(folder,name)
         if(pending.has(file))continue
         try{
           const info=lstatSync(file),old=offsets.get(file)
           if(info.isFile()&&info.mtimeMs>=started&&(info.size!==old?.size||info.ino!==old?.ino))tail(file,'codex')
         }catch{}
       }
     }catch{}
   }
 }
 const poll=setInterval(reconcile,5000)
 const timer=setInterval(update,1000)
 return ()=>{for(const w of watchers)w.close();clearInterval(timer);clearInterval(poll)}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 monitor(homedir(),s=>console.log(s),'sessions')
 console.log('ready')
 process.stdin.on('end',()=>process.exit()).resume()
}
