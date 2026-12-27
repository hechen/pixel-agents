import {poses} from '../sdk/src/office.js'
import {drawResident} from './office.js'

const tasks=['thinking','tools','planning','reading','writing','editing','search','testing','building','git','terminal','waiting']
export const stages=[...tasks,'working','done','error','idle']
export function stageFor({state,activity}){
 if(state==='work')return tasks.includes(activity)?activity:'working'
 return poses.includes(state)?state:'idle'
}

// Key poses for the built-in cast. The hands meet the props at the same
// beat on both characters. Each 16-tick phrase repeats twice per loop.
function gesture(stage,t){
 const beat=t%8, scan=Math.floor(t/4)%2, dip=Number(beat===4||beat===5)
 const rest=[2,11]
 switch(stage){
   case 'thinking':return {look:1,y:t<10?2:3,paws:[rest,[7+scan,8+Number(t>=10)]]}
   case 'tools':return {look:1,x:dip?2:1,y:3+dip,paws:[rest,[10+dip,8+2*dip]]}
   case 'reading':return {look:scan?1:-1,y:3+scan,paws:[[2,10],[10,10]]}
   case 'search':return {look:1,x:scan,y:2+scan,paws:[rest,[10+scan,7+scan]]}
   case 'building':return {look:1,y:3+dip,paws:[[3,11],[10,7+3*dip]]}
   case 'testing':return {look:1,y:t<6?2:3,paws:[[3,11],[10,t<6?7:10]]}
   case 'planning':return {look:1,y:3+Number(t%5===4),paws:[rest,[10,4+3*Math.min(2,Math.floor(t/5))]]}
   case 'git':return {look:t<8?1:0,y:3-scan,paws:[[2,10],[10,10-Math.floor(t/3)]]}
   case 'writing':return {look:scan,y:3+dip,paws:[[4,11],[9+beat%4,10+Number(beat>3)]]}
   case 'editing':return {look:1,x:1+scan,paws:[[3,10],[10+scan,6+scan*3]]}
   case 'working':return {look:scan,y:3-dip,paws:[[2,11],[10,10-scan*2]]}
 }
}

export function drawActivity(f,stage,scene,t,resident){
 const phase=t%16,beat=t%8,hit=beat===4||beat===5
 const dot=(x,y,c)=>{if(x>=0&&x<20&&y>=0&&y<16)f[y*52+x]=c}
 const line=(x,y,n,c)=>{for(let i=0;i<n;i++)dot(x+i,y,c)}
 const sprite=(x,y,rows)=>rows.forEach((r,j)=>{
   for(let i=0;i<r.length;i++)if(r[i]!=='.')dot(x+i,y+j,parseInt(r[i],16))
 })
 const spark=(x,y,c,n)=>{
   if(n<5)dot(x,y,c)
   if(n===2||n===3){line(x-1,y,3,c);dot(x,y-1,c);dot(x,y+1,c);dot(x,y,1)}
 }
 line(0,13,20,4);line(0,14,20,3);line(1,15,2,4);line(17,15,2,4)
 const action=resident&&gesture(stage,phase)
 if(action){
   const {colors,bot}=resident,primary=bot?8:10
   const light=parseInt(colors[0],16),shade=parseInt(colors[1],16)
   drawResident(bot,'work',phase,(x,y,c)=>dot(x,y,c===primary?light:c===primary+1?shade:c),action)
 }else{
   // Plug-ins keep their original timing and 13 × 13 art. Reserve the
   // seven columns to the right for props, even for full-bleed sheets.
   const pose=stage==='waiting'?'idle':poses.includes(stage)?stage:'work'
   const src=scene.frames[Math.floor(t*120/scene.delay)%scene.frames.length]
   const offset=poses.indexOf(pose)*13
   for(let y=0;y<13;y++)for(let x=0;x<13;x++)dot(x,y,parseInt(src[y*52+x+offset],16))
 }
 switch(stage){
   case 'thinking':{
     const y=phase<10?0:1
     if(resident){
       // Highlight the knuckles against the chin, then bend the elbow.
       line(7+Math.floor(beat/4),8+y,2,5)
       line(8,10,2,parseInt(resident.colors[1],16))
     }
     sprite(13,y,['.ccccc.','cdddddc','cdddddc','cdddddc','.ccccc.','..c....','.c.....'])
     for(let i=0;i<3;i++)dot(14+2*i,y+2,phase>=4*i?1:12)
     break
   }
   case 'tools':{
     // A ratchet pivots down, catches, then springs back.
     const down=hit||beat===6
     sprite(13,down?5:2,down?
       ['..555..','.55....','.55..55','..5555.','.55....','55.....']:
       ['..5..5.','.55..55','.555555','..5555.','..55...','.55....','.55....','55.....'])
     line(13,down?10:9,2,9)
     if(hit)spark(18,3,7,2)
     break
   }
   case 'reading':{
     const x=resident?3:13,y=resident?9:8
     const w=resident?4:3
     for(let i=0;i<4;i++){
       line(x,y+i,w,5);line(x+w+1,y+i,w,1);dot(x+w,y+i,9)
     }
     line(x,y+4,w*2+1,9)
     for(let i=0;i<w;i++)dot(x+w+1+i,y+1,7)
     const page=beat<3?w:Math.max(-w,w-2*(beat-2))
     line(x+w+Math.min(page,0),y-1,Math.abs(page),beat<5?1:5)
     if(resident)sprite(14,3,['55555','5...5','58885','5...5','588.5','5...5','55555'])
     break
   }
   case 'search':{
     const x=13+Number(phase>=4&&phase<12),y=2+Math.floor(phase/8)*2
     sprite(x,y,['.8888.','852228','852228','822228','822228','.8888.','....55','.....5'])
     dot(x+2+Math.floor(beat/4),y+3,1)
     line(13,12,7,3);line(13+Math.floor(phase/4),12,3,8)
     break
   }
   case 'testing':{
     const y=phase<6?2:4
     sprite(13,y,['.55555.','..525..','..525..','.52225.','.5eee5.','5eeffee','5feefef','.55555.'])
     dot(15+beat%3,y+5-Math.floor(beat/2),1)
     dot(16,y-1-beat%4,14);dot(18,y-1-(beat+2)%4,8)
     break
   }
   case 'building':{
     const n=Math.floor(t/8)
     for(let i=0;i<=n;i++){
       const y=11-2*i-(i===n?Math.max(0,4-beat):0)
       line(13,y,7,7);line(13,y+1,7,21)
       dot(i%2?15:17,y,0);dot(i%2?15:17,y+1,0)
     }
     spark(16,8-2*n,1,(beat+6)%8)
     break
   }
   case 'planning':{
     sprite(13,2,['..444..','5555555','5222225','5222225','5222225','5222225','5222225','5222225','5222225','5222225','5555555'])
     for(let i=0;i<3;i++){
       dot(14,4+3*i,phase>=i*5?14:3)
       line(16,4+3*i,phase>=i*5?3:1,phase>=i*5?5:4)
     }
     break
   }
   case 'git':{
     const path=[[14,11],[14,10],[14,9],[15,8],[16,7],[17,7],[18,6],[18,5],[18,4],[17,3],[16,3],[15,3],[14,3],[14,4],[14,5],[14,6]]
     for(let y=2;y<12;y++)dot(14,y,9)
     for(const [i,[x,y]] of path.entries())dot(x,y,i===phase?1:i<phase?14:4)
     for(const [x,y] of [[13,2],[17,4],[13,10]])sprite(x,y,['88','88'])
     dot(...path[phase],1)
     break
   }
   case 'writing':{
     line(13,12,7,5)
     for(let i=0;i<3;i++)if(phase>=i*5)line(13,7+i*2,Math.min(5,phase-i*5+1),4)
     const x=13+phase%5,y=2+2*Math.min(2,Math.floor(phase/5))
     sprite(x,y,['..6','..7','.77','.7.','1..'])
     break
   }
   case 'editing':{
     line(13,3,7,4);line(13,11,6,4)
     line(13,5,3,6);line(17,5,Math.max(0,3-Math.floor(phase/2)),11)
     sprite(13,7,['.e.','eee','.e.'])
     line(17,8,Math.min(3,Math.max(0,phase-8)),14)
     dot(phase<8?19-Math.min(2,Math.floor(phase/2)):17+Math.min(2,phase-8),phase<8?6:9,1)
     break
   }
   case 'terminal':
     sprite(13,3,['4444444','4222224','4e22224','42e2224','4e22224','4222224','4444444','...4...','..444..'])
     if(beat<5)line(16,7,3,1)
     line(4,12,6,4);dot(4+t%6,12,1)
     break
   case 'waiting':{
     sprite(14,3,['77777','51115','.515.','..7..','.525.','52225','52225','77777'])
     if(phase>6)line(15,4,3,2)
     dot(16,7+beat%3,7)
     if(phase>6)line(15,9,3,7)
     break
   }
   case 'done':
     sprite(13,4,['......e','.....ee','....ee.','e..ee..','eeee...','.ee....'])
     spark(16,1,7,beat);spark(17,11,8,(beat+4)%8)
     if(resident){spark(2,2,7,(beat+1)%8);spark(10,1,14,(beat+5)%8)}
     break
   case 'error':
     sprite(13,3+Number(hit),['.66666.','66...66','6..1..6','6..1..6','6..1..6','6.....6','66.1.66','.66666.'])
     if(hit)line(14,12,5,6)
     break
   case 'idle':
     sprite(14,4-Math.floor(phase/4),['55555','...5.','..5..','.5...','55555'])
     break
   default:{
     const ring=[[16,3],[18,4],[19,6],[18,8],[16,9],[14,8],[13,6],[14,4]]
     ring.forEach(([x,y],i)=>dot(x,y,[1,8,9,9,3,3,3,3][(beat-i+8)%8]))
   }
 }
}
