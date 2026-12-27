import {character,poses} from '../sdk/src/office.js'
import {blank,pack,sequence} from './packs.js'

// Both residents use exactly the same sheet layout as marketplace characters.
function resident(bot){
 return character(16,120,(pose,t,dot)=>drawResident(bot,pose,t,dot))
}

// Session gestures use the same face and colors as the four-pose sheet.
// Keep the sheet generator unchanged for the editor and existing plugins.
export function drawResident(bot,pose,t,dot,gesture){
   const idle=pose==='idle',done=pose==='done',bad=pose==='error'
   const jump=done?[0,1,2,2,1,0,0,0][t%8]:0
   const x=gesture?.x??(bad&&t%8<4?t%2*2:1)
   const y=gesture?.y??(3-jump+(idle?1:t===7||t===8?1:0))
   function sprite(dx,dy,rows){
     rows.forEach((row,j)=>[...row].forEach((ink,i)=>{
       if(ink!=='.')dot(x+dx+i,dy+j,parseInt(ink,16))
     }))
   }
   const coat=bot?'8':'a', shade=bot?'9':'b'
   sprite(2,7-jump,['.'+shade.repeat(5)+'.',coat.repeat(7),coat+shade.repeat(5)+coat,'.'+shade.repeat(5)+'.'])
   if(bot){
     sprite(0,y-1,['.....'+(bad?'6':t%4<2?'7':'1')+'.....','.....9.....','..8888888..','.855555558.','98222222289','98222222289','.822222228.','..9888889..'])
   }else{
     sprite(0,y-1,['.a.......a.','.aa.....aa.','.a1aaaaa1a.','.aaaaaaaaa.','aaaaaaaaaaa','aa1111111aa','.111111111.','..b11111b..'])
   }
   const eye=bad?'6':bot?'8':'2'
   sprite(3+(gesture?.look??0),y+3,idle||t%16===14?[eye+eye+'.'+eye+eye]:bad?['6...6','.6.6.']:done?['.e.e.','e...e']:[eye+'...'+eye,eye+'...'+eye])
   if(!bot)sprite(5,y+4,['2'])
   if(gesture){
     for(const [i,j] of gesture.paws)sprite(i-x,j,[coat+coat,shade+shade])
   }else if(done&&jump)sprite(0,6,[coat+'.........'+coat,shade+'.........'+shade])
   else {
     sprite(1,11-(pose==='work'?t%2:0),[coat+coat,shade+shade])
     sprite(8,11-(pose==='work'?1-t%2:0),[coat+coat,shade+shade])
   }
}
export const residents=[
 {id:'bot',name:'Byte',scene:resident(true)},
 {id:'fox',name:'Ember',scene:resident(false)}
]
const delay=120
export function office(left,right,codex='work',claude='work'){
 const people=[left??residents[0],right??residents[1]]
 const states=[codex,claude]
 if(states.some(s=>!poses.includes(s)))throw Error('Unknown office activity')
 return pack(sequence(t=>{
   const f=blank()
   function dot(x,y,c){if(x>=0&&x<52&&y>=0&&y<16)f[y*52+x]=c}
   function box(x,y,w,h,c){for(let i=0;i<w;i++)for(let j=0;j<h;j++)dot(x+i,y+j,c)}
   // A tiny hanging lamp and a pot of leaves between the desks.
   box(25,0,2,2,3);box(24,2,4,1,21);box(23,3,6,1,7);box(25,4,2,1,1)
   box(25,9,1,4,19);box(23,8,2,2,15);dot(24,8,14)
   box(26,7,2,2,19);dot(27,7,18);dot(26,9,19)
   box(27,10,2,1,14);dot(26,11,15)
   box(23,12,6,1,10);box(24,13,4,2,11)
   for(const [side,state] of states.entries()){
     const {scene}=people[side],phase=t+side*4
     const pixels=scene.frames[Math.floor(phase*delay/scene.delay)%scene.frames.length]
     const accent=side?10:8, x=side?39:0, screen=side?29:13, desk=side?29:0
     for(let y=0;y<13;y++)for(let i=0;i<13;i++)
       dot(x+i,y,parseInt(pixels[y*52+poses.indexOf(state)*13+i],16))
     box(desk,13,23,1,4);box(desk,14,23,1,3)
     for(const leg of [2,20])dot(desk+leg,15,4)
     box(screen,4,10,7,3);box(screen+1,5,8,5,2)
     box(screen+4,11,2,1,4);box(screen+2,12,6,1,3)
     const k=side?40:5
     box(k,12,7,1,4)
     if(state==='work'){
       box(screen+2,5,5,1,accent)
       box(screen+2,7,2+Math.floor(phase/3)%6,1,14)
       box(screen+2,9,phase%6+1,1,accent)
       dot(k+phase%7,12,1)
     }else if(state==='idle'){
       dot(screen+4,8,4);dot(screen+6,8,4)
       const z=phase%8<4?1:0
       box(screen+4,z,3,1,5);dot(screen+5,z+1,5);box(screen+4,z+2,3,1,5)
     }else if(state==='done'){
       for(const [i,j] of [[0,2],[1,3],[2,4],[3,3],[4,2],[5,1],[6,0]])dot(screen+2+i,5+j,14)
       for(let i=0;i<6;i++)dot(desk+((i*7+Math.floor(phase/4))%23),(phase+i*3)%8,[7,16,14][i%3])
     }else{
       for(let i=0;i<5;i++){dot(screen+3+i,i+5,6);dot(screen+7-i,i+5,6)}
       if(phase%8<5){box(screen+4,0,2,2,6);dot(screen+4,3,6)}
     }
   }
   return f
 },32),delay)
}
