import {frame,colors,encode,drawText} from './frames.js'
export const blank=()=>new Uint8Array(832)
export const sequence=(fn,n=24)=>Array.from({length:n},(_,i)=>fn(i))
export function pack(frames,delay=130){
 if(!Array.isArray(frames)||!frames.length||frames.length>48||!Number.isInteger(delay)||delay<60||delay>1500)throw Error('Use 1–48 frames and a delay of 60–1500 ms.')
 if(frames.some(f=>!(f instanceof Uint8Array)||f.length!==832||f.some(i=>i>=colors.length)))throw Error('Invalid pixels.')
 return {frames,delay}
}
export function serialize(p){
 pack(p.frames,p.delay)
 return JSON.stringify({format:'pixel-agents-draft-1',delay:p.delay,frames:p.frames.map(f=>btoa(String.fromCharCode(...f)))})
}
export function parse(str){
 if(str.length>65000)throw Error('This pack is too large.')
 const d=JSON.parse(str)
 if(d?.format!=='pixel-agents-draft-1'||!Array.isArray(d.frames)||d.frames.length>48||!Number.isInteger(d.delay))throw Error('Unrecognized pixel pack.')
 return pack(d.frames.map(s=>{
   if(typeof s!=='string'||s.length!==1112)throw Error('Bad frame size.')
   return Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 }),d.delay)
}
export function bytes(p){
 pack(p.frames,p.delay)
 const b=encode(p.frames,p.delay)
 if(b.length>44970)throw Error('This GIF exceeds the clock limit. Remove a few frames.')
 return b
}
export function message(first,second,c,motion){
 const rows=[first,second].map(t=>t.toUpperCase().trim().slice(0,13))
 return pack(sequence(t=>{
   const f=blank()
   rows.forEach((s,i)=>{
     const pos=26-s.length*2
     const x=motion==='slide'?pos+Math.round(Math.min(pos,4)*Math.sin(t*Math.PI/12)):pos
     const y=rows.every(Boolean)?2+7*i:5
     drawText(f,x,y,s,motion==='pulse'&&t%12<3?1:i?1:c)
   })
   if(motion==='sparkle')for(let i=0;i<8;i++){
     const y=i%2?0:15;f[y*52+((i*7+t*2)%52)]=i%3===0?1:c
   }
   return f
 },motion==='still'?1:24),110)
}
function scene(kind,t){
 const f=blank(),a=t*Math.PI/12
 const pix=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<52&&y>=0&&y<16)f[y*52+x]=c}
 const box=(x,y,w,h,c)=>{for(let i=0;i<w;i++)for(let j=0;j<h;j++)pix(x+i,y+j,c)}
 const sprite=(x,y,rows,map)=>rows.forEach((r,j)=>[...r].forEach((k,i)=>{if(k!=='.')pix(x+i,y+j,map[k])}))
 function stars(){
   for(let i=0;i<19;i++)pix((i*13+i*i*3)%51,(i*7+3)%12,(t+3*i)%12<3?1:4)
 }
 if(kind==='reef'){
   for(let j=0;j<7;j++){
     const x=[1,4,6,34,45,48,50][j]
     for(let y=0;y<3+(j*5)%6;y++)pix(x+Math.sin(y+a),15-y,j%2?15:14)
     pix((x+13)%52,15,3)
   }
   for(let j=0;j<6;j++)pix((j*17+5+Math.sin(a))%51,15-(j*11+t)%16,j%2?9:8)
   for(let i=0;i<3;i++){
     const x=[4,21,36][i]+Math.sin(a+i)*3,y=[3,8,2][i]+Math.cos(a+i)
     sprite(x,y,['....aaa...','a..abbaa..','aababbaak.','.aabbbabaa','aa.abbaa..','....aa....'],{a:[10,16,20][i],b:1,k:0})
     if(t%4<2){pix(x,y,0);pix(x,y+5,0);pix(x-1,y+2,1)}
   }
 }else if(kind==='train'||kind==='peak'){
   for(let y=0;y<12;y++)box(0,y,52,1,[23,23,23,13,13,12,12,16,16,10,10,20][y])
   for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)if(x*x+y*y<=18)pix(34+x,7+y,1)
   for(let x=0;x<52;x++){
     const y=11-Math.max(0,7-Math.abs(x-10)*.7,5-Math.abs(x-21)*.8,6-Math.abs(x-48)*.7)
     box(x,y,1,12,3);if(y<6)pix(x,y,5)
     box(x,11+Math.sin(x/5),1,8,2)
     if(kind==='peak'&&x>20&&x<45&&x%2&&Math.sin(x+a)>.2)pix(x,12+(x+t)%4,10)
   }
   for(let i=0;i<3;i++){const x=16+i*5+Math.sin(a)*3,y=2+i%2;pix(x,y,2);pix(x+1,y+1,2);pix(x+2,y,2)}
   if(kind==='train'){
     box(0,14,52,1,4)
     for(let k=-1;k<2;k++){
       const x=k*72+3*t
       for(let i=0;i<3;i++){const u=x+i*13;box(u,9,12,5,1);box(u+1,10,10,2,2);box(u,12,12,1,11)
         for(let j=0;j<3;j++)box(u+2+j*3,10,2,2,8)}
       box(x+38,11,2,3,1);pix(x+40,12,20)
     }
   }
 }else if(kind==='orbit'){
   stars()
   for(let j=0;j<4;j++)box((72-3*t+j*18)%72,3+j*3,5,1,3)
   for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++)if(x*x+y*y<=26)pix(x+9,y+8,x+y<0?12:13)
   for(let x=-8;x<=8;x++)pix(x+9,9-x/3,20)
   const y=4+Math.sin(a)*2,x=27+Math.cos(a)*3
   sprite(x,y,['..rr........','...rrwwwww..','....wwwwwww.','...bwwaawwwr','...bwwaawwwr','....wwwwwww.','...rrwwwww..','..rr........'],{w:1,b:9,r:6,a:8})
   box(x-t%3,y+3,4+t%3,2,10);box(x+1,y+3,3,2,20)
 }else if(kind==='love'){
   for(let i=0;i<5;i++){
     const y=3+2*Math.sin(a+i*1.3)
     sprite(1+i*10,y,['.aa...aa.','abbaaabaa','abaaaaaaa','aaaaaaaaa','.aaaaaaa.','..aaaaa..','...aaa...','....a....'],{a:[6,16,12,8,14][i],b:1})
     pix(5+10*i,14,3)
   }
 }else if(kind==='coffee'){
   for(let i=0;i<3;i++)for(let y=0;y<5;y++)pix(5+i*3+Math.sin(a+y),y,4)
   sprite(1,5,['.wwwwwwwwwwww...','.wbbbbbbbbbbw...','.wwwwwwwwwwwwww.','.wwkwwwwwwkww.w.','.wwkwwwwwwkwwww.','.wwwwwwkkwwww...','..wwwwwwwwww....','...wwwwwwww.....','................','aaaaaaaaaaaaaa..'],{w:1,b:21,k:2,a:10})
   drawText(f,21,2,'COFFEE',20);drawText(f,21,9,'BREAK',1)
   box(43,12,1+t%5,1,10)
 }else if(kind==='city'){
   stars()
   box(36,1,5,5,20);box(35,2,7,3,20);box(37,0,3,7,20)
   for(let i=0;i<13;i++){
     const y=5+(i*17%7);box(i*4,y,4,15,2);box(i*4,y,3,1,23)
     for(let j=0;j<4;j++)pix(i*4+1,y+j*2+1,(i+j+Math.floor(t/6))%3?13:7)
   }
   for(let k=0;k<6;k++)box((t*2+8*k)%48+2,14,3,1,k%2?16:8)
 }
 return f
}
export const catalog=[
 ['train','Sunset Express','Scenery','A three-car train races past a mountain sunset.'],
 ['reef','Coral Club','Nature','Three curious fish weave through swaying kelp.'],
 ['orbit','Orbit Run','Space','A silver ship skims the rings of a violet planet.'],
 ['city','Night Shift','Scenery','Windows flicker over a neon street.'],
 ['coffee','Coffee Break','Messages','A steaming cup for the next break.'],
 ['love','Heartbeats','Messages','Five candy-colored hearts bounce in a wave.'],
 ['peak','Alpine Glow','Nature','Watch birds glide over the water.'],
 ['team','Desk Buddies','Agents','Three tiny coworkers share a late shift.'],
 ['claude','Fox at Rest','Agents','A sleepy fox dozes between tasks.'],
 ['designer','Happy Hops','Agents','A pink rabbit celebrates a finished task.']
].map(([id,name,category,description])=>({id,name,category,description,make:()=>pack(sequence(t=>['team','claude','designer'].includes(id)?frame(id,({team:'work',claude:'idle',designer:'done'})[id],t):scene(id,t)))}))
