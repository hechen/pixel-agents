import {serve,frame} from '../src/index.ts'

const frames=Array.from({length:24},(_,i)=>frame((x,y)=>{
  const a=Math.PI*i/12
  const wave=Math.round(9+2*Math.sin(x*.23+a)+Math.cos(x*.5-a))
  if(y===wave)return 8
  if(y>wave)return y>wave+2?9:15
  if((x-38)**2+(y-4)**2<10)return 7
  return (x*19+y*11)%83===0?5:0
}))
serve(()=>({type:'frames',frames,delay:120}),43792)
