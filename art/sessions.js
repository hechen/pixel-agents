import {residents} from './office.js'
import {poses} from '../sdk/src/office.js'
import {blank,pack,sequence} from './packs.js'
import {drawText} from './frames.js'

const coats=['89','ab','cd','ef','7b','65','58','f9','c6','7d','ea','69']
const names=['Byte','Ember','Orbit','Mint','Sunny','Poppy','Ice','Reed','Plum','Nova','Leaf','Ruby']
export const crew=coats.map(([light,shade],i)=>{
 const base=residents[i%2]
 if(i<2)return base
 const [primary,secondary]=coats[i%2]
 const frames=base.scene.frames.map(s=>s.replace(/[89ab]/g,c=>c===primary?light:c===secondary?shade:c))
 return {id:'crew-'+i,name:names[i],scene:{...base.scene,frames}}
})
export const cleanName=text=>String(text??'').toUpperCase().replace(/[^A-Z0-9 -]/g,'').slice(0,8)
export const sessionName=s=>(s.agent==='codex'?'Codex ':'Claude ')+s.slot
export const defaultMember=s=>crew[((s.slot-1)*2+(s.agent==='claude'?1:0))%crew.length]
export function sessionFace(s,person,alias,index,count){
 const provider=s.agent==='codex'?'CX':'CL'
 const title=cleanName(alias).trim()||(s.slot>9?provider+' '+s.slot:sessionName(s).toUpperCase())
 const status=s.activity.toUpperCase()
 const tint=s.agent==='codex'?8:10
 const ink=s.state==='done'?14:s.state==='error'?6:status==='WAITING'?7:1
 const pose=poses.indexOf(s.activity==='waiting'?'idle':s.state)
 const {scene}=person
 return pack(sequence(t=>{
   const f=blank()
   const src=scene.frames[Math.floor(t*120/scene.delay)%scene.frames.length]
   for(let y=0;y<13;y++)for(let x=0;x<13;x++)f[y*52+x]=parseInt(src[y*52+x+pose*13],16)
   const bar=(x,y,w,c)=>f.fill(c,y*52+x,y*52+x+w)
   bar(0,13,19,4);bar(0,14,19,3);bar(1,15,2,4);bar(16,15,2,4)
   bar(4,12,7,4);if(s.state==='work'&&s.activity!=='waiting')bar(4+(t%7),12,1,1)
   // CRT, stand, task and position in the current rotation.
   for(let y=4;y<=10;y++)bar(13,y,6,3)
   bar(15,11,2,4);bar(14,12,4,3)
   if(s.state==='error'||s.state==='done'){
     for(let k=0;k<4;k++){
       bar(14+k,9-k,1,ink)
       if(s.state==='error')bar(14+k,6+k,1,ink)
     }
     if(s.state==='done')bar(14,8,1,14)
   }else if(s.activity==='waiting')bar(14,8,4,7)
   else{bar(14,5,3,tint);bar(14,7,1+Math.floor(t/3)%4,14);bar(14,9,2,tint)}
   drawText(f,21,1,title,tint);drawText(f,21,8,status,ink)
   const dots=Math.min(count,16)
   for(let k=0;k<dots;k++)bar(21+2*k,15,1,k===index%16?tint:3)
   return f
 },32),120)
}
