// Experimental convention over plain v1 frames. Four 13-column poses in each frame.
import {validate} from './protocol.js'
export const poses=['idle','work','done','error']
export function isCharacter(p){
 return p?.scene?.type==='frames' && /^office-[a-z0-9]/.test(p.id)
}
export function checkSheet(scene){
 validate({...scene,version:1,expires:1000},0)
 if(scene.type!=='frames')throw Error('Use an animation for a character.')
 for(const frame of scene.frames){
   if(/[^0]/.test(frame.slice(52*13)))throw Error('Leave the bottom three rows empty for the desk.')
   for(let i=0;i<4;i++){
     if(!Array.from({length:13},(_,y)=>frame.slice(y*52+i*13,y*52+i*13+13)).some(row=>/[^0]/.test(row)))
       throw Error('Missing '+poses[i]+' pose.')
   }
 }
 return scene
}
/**
 * @param {number} count
 * @param {number} delay Frame duration in milliseconds.
 * @param {(pose:string, tick:number, dot:(x:number, y:number, ink:number)=>void)=>void} draw
 */
export function character(count,delay,draw){
 if(!Number.isInteger(count)||count<1||count>32)throw Error('Use 1–32 frames.')
 const frames=Array.from({length:count},(_,tick)=>{
   const f=Array(832).fill('0')
   poses.forEach((pose,i)=>draw(pose,tick,(x,y,ink)=>{
     if(![x,y,ink].every(Number.isInteger)||x<0||x>12||y<0||y>12||ink<0||ink>15)
       throw Error("Use coordinates 0–12 and ink 0–15. Got "+[x,y,ink])
     f[y*52+i*13+x]=ink.toString(16)
   }))
   return f.join('')
 })
 return checkSheet({type:'frames',frames,delay})
}
