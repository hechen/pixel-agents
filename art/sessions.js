import {residents} from './office.js'
import {drawActivity,stageFor} from './session-motion.js'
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
// A 20 × 16 vignette shared by the roster, clock and GIF exporter.
function sessionSprite(stage,person,t){
 const frame=blank(),i=crew.indexOf(person)
 drawActivity(frame,stage,person.scene,t,i<0?null:{bot:i%2===0,colors:coats[i]})
 return frame
}
export function stageClip(person,stage){
 return pack(sequence(t=>sessionSprite(stage,person,t),32),120)
}
// The clock owns the right side, including session labels and rotation dots.
export function sessionFace(s,person,alias,index,count,art=stageClip(person,stageFor(s))){
 const provider=s.agent==='codex'?'CX':'CL'
 const title=cleanName(alias).trim()||(s.slot>9?provider+' '+s.slot:sessionName(s).toUpperCase())
 const status=stageFor(s).toUpperCase()
 const tint=s.agent==='codex'?8:10
 const ink=s.state==='done'?14:s.state==='error'?6:status==='WAITING'?7:1
 return pack(art.frames.map(frame=>{
   const f=blank()
   for(let y=0;y<16;y++)f.set(frame.subarray(y*52,y*52+20),y*52)
   drawText(f,21,1,title,tint);drawText(f,21,8,status,ink)
   const dots=Math.min(count,16)
   for(let k=0;k<dots;k++)f[15*52+21+2*k]=k===index%16?tint:3
   return f
 }),art.delay)
}
