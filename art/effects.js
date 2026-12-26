import {catalog,pack,sequence} from './packs.js'

// Declarative recipes run only the operations below, never downloaded JavaScript.
const recipes=[
 ['snow','First Snow','Layer drifting flakes over any drawing.','city','fall',1,18],
 ['firefly','Fireflies','Scatter blinking lights above your scene.','peak','glow',20,15],
 ['mirror','Looking Glass','Reflect every frame from left to right.','reef','mirror',0,0],
 ['wave','Ripple','Send a gentle wave through every column.','love','wave',0,0]
]
export function recipe(effect){
 return JSON.stringify({format:'pixel-effect-draft-1',id:effect.id})
}
export function recognize(text){
 const r=JSON.parse(text)
 if(r?.format!=='pixel-effect-draft-1')return null
 const found=effects.find(e=>e.id===r.id)
 if(!found||Object.keys(r).length!==2)throw Error('Unknown effect. The draft is unchanged.')
 return found
}
export const effects=recipes.map(([id,name,description,base,op,color,count])=>{
 function apply(source){
   const {frames,delay}=pack(source.frames,source.delay)
   const n=frames.length===1&&op!=='mirror'?24:frames.length
   return pack(sequence(t=>{
     const f=frames[t%frames.length],out=f.slice(),a=t*2*Math.PI/n
     if(op==='mirror'||op==='wave'){
       for(let y=0;y<16;y++)for(let x=0;x<52;x++){
         const row=y+Math.round(Math.sin(x*.32+a))
         out[y*52+x]=op==='mirror'?f[y*52+51-x]:row>=0&&row<16?f[row*52+x]:0
       }
     }else{
       for(let j=0;j<count;j++){
         const x=(j*23+Math.round(2*Math.sin(j+a))+52)%52
         const y=(j*j*3+j+Math.floor(t*16/n))%16
         if(op==='fall')out[y*52+x]=color
         else if(Math.sin(a*2+j)>.3)out[(j*7%15)*52+x]=color
       }
     }
     return out
   },n),delay)
 }
 return {id,name,description,category:'Effects',apply,make:()=>apply(catalog.find(x=>x.id===base).make())}
})
