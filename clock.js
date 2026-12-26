import { isIPv4 } from 'node:net'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { gif } from './art/frames.js'

export function clock({ip,mac}, request=fetch) {
 if(!isIPv4(ip)||!(/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))||!/^[0-9a-f]{12}$/.test(mac))
   throw Error('Expected a LAN IPv4 address and a 12-digit lowercase MAC')
 async function api(path,data) {
   const res=await request('http://'+ip+path,{redirect:'error',signal:AbortSignal.timeout(4000),
     ...(data!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})})
   if(!res.ok)throw Error(path+' returned HTTP '+res.status)
   const raw=await res.text()
   const result=raw.trim()?JSON.parse(raw):{}
   if(result.code!=null&&Number(result.code)!==200)throw Error(path+' returned code '+result.code)
   return result
 }
 async function verify(){
   const d=await api('/getBase')
   if(d.mac?.toLowerCase().replace(/[:-]/g,'')!==mac || !d.appVer || !d.mcuVer)throw Error('Clock identity mismatch. No changes sent.')
   return {firmware:d.appVer,suffix:mac.slice(-4).toUpperCase()}
 }
 async function list(){
   const {apps}=await api('/api/customList')
   return apps.map(a=>typeof a==='string'?a:a.appName)
 }
 async function show(id,state,label,name='PixelAgents'){
   const data='data:image/gif;base64,'+Buffer.from(gif(id,state,label)).toString('base64')
   if(data.length>60000)throw Error('GIF exceeds TC002 limit')
   await verify()
   await api('/api/custom?name='+name,{image:[{data,position:[0,0]}]})
   await api('/api/switchDiyApp?name='+name,{})
 }
 async function home(){
   await verify()
   await api('/switchApp',{type:'tools',index:1})
 }
 async function demo(log=console.log,signal,ms=4200){
   const name='Demo'+randomBytes(3).toString('hex')
   await verify()
   if((await list()).includes(name))throw Error('Demo name in use')
   try{
     for(const [id,s] of [['team','work'],['codex','work'],['reviewer','test'],['designer','done']]){
       signal?.throwIfAborted()
       await show(id,s,undefined,name)
       if(!(await list()).includes(name))throw Error('Demo missing from custom app list')
       log('Clock accepted '+id+' / '+s)
       await delay(ms,undefined,{signal})
     }
   }finally{
     try {await home();log('Clock face selected')}
     finally {
       await verify()
       if((await list()).includes(name))await api('/api/custom?name='+name,{})
       if((await list()).includes(name))throw Error('Cleanup incomplete: '+name)
       log('Temporary app removed')
     }
   }
 }
 return {verify,home,show,demo}
}
