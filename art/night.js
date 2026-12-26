import {blank,pack,sequence} from './packs.js'

// Each pixel rests for most of the cycle. The device loops the GIF locally.
export function nightScene(screen){
 if(screen==='black')return pack([blank()])
 if(screen!=='drift')throw Error('Unknown screensaver')
 return pack(sequence(i=>{
   const f=blank()
   const x=2+2*Math.min(i,48-i),y=7+Math.round(5*Math.sin(i*Math.PI/24))
   f[y*52+x]=3
   f[y*52+x-1]=f[y*52+x+1]=f[(y-1)*52+x]=f[(y+1)*52+x]=2
   return f
 },48),750)
}
