// Draw the valley on a low-resolution canvas. A fixed seed keeps the hills in place.
export function valley(canvas){
 const g=canvas.getContext('2d')
 const paint=()=>{
  const W=canvas.width=Math.round(canvas.clientWidth/(canvas.clientWidth>760?3:2))
  const H=canvas.height=Math.round(canvas.clientHeight/(canvas.clientWidth>760?3:2))
  let seed=756
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sin=Math.sin, floor=Math.floor
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
  const sky=g.createLinearGradient(0,0,0,H*.86)
  sky.addColorStop(0,'#89cefa');sky.addColorStop(.56,'#bce6ff');sky.addColorStop(1,'#fff3d0')
  rect(0,0,W,H,sky)
  function cloud(x,y,s){
   const steps=[[0,1,14,2],[5,0,31,3],[12,-3,19,4],[15,-5,16,5],[21,-8,18,7],[24,-11,13,7],[27,-13,7,3],[36,-5,8,7],[39,-3,11,5],[45,-1,9,4],[51,1,8,2]]
   for(const [dy,c] of [[2,'#cde9ff'],[0,'#faffff']]){
    for(const [a,b,w,h] of steps)rect(x+a*s,y+(b+dy)*s,w*s,h*s,c)
   }
   for(const [a,b,w] of [[-6,5,13],[30,4,9],[56,3,7],[60,-1,5],[12,7,10]])rect(x+a*s,y+b*s,w*s,1,'#f4fbff')
  }
  const mobile=W/H<1.4
  cloud(-54,H*.17,1)
  if(!mobile){cloud(W*.465,H*.135,.8);cloud(W-61,H*.21,1.45)}
  else cloud(W-14,H*.32,.8)
  cloud(-51,H*.58,1.2);cloud(W*.49,H*.59,.8)
  cloud(mobile?W-12:W-43,H*.58,1)
  // A distant range with snow and alternating ridges.
  const peaks=[[0,.58],[.05,.72],[.12,.76],[.23,.89],[.35,.83],[.43,.7],[.48,.61],[.53,.72],[.57,.67],[.61,.8],[.74,.74],[.8,.68],[.89,.72],[.96,.55],[1,.6]]
  for(let x=0;x<W;x++){
   const u=x/W
   const j=Math.max(1,peaks.findIndex(([p])=>p>=u))
   const [a,ay]=peaks[j-1],[b,by]=peaks[j]
   const noise=sin(x*.26)*1.3+sin(x*.71)*.8+rand()*1.6
   const y=floor(H*(ay+(by-ay)*(u-a)/(b-a))+noise+(mobile?0:H*.105*Math.min(1,Math.max(0,(.465-u)*12))))
   rect(x,y,1,H-y,by>ay?'#73acce':'#90c6dc')
   const snow=Math.max(0,H*.656-y+3*sin(x*.6))
   if(snow>1)rect(x,y,1,Math.ceil(snow*(by>ay?.34:.78)),by>ay?'#b2d9f3':'#f3fbf8')
   if(by>ay)for(let k=0;k<4;k++)rect(x,y+5+k*4,1,2+rand()*4,'#73b4d2')
  }
  function pine(x,y,h,colors){
   const [ink,shade,light]=colors
   rect(x-1,y-h,2,h,ink)
   for(let j=0;j<5;j++){
    const top=y-h+h*.135*j
    const tall=h*(.22+j*.022)
    for(let k=0;k<tall;k++){
     const w=Math.max(1,floor((k+1)/tall*h*(.075+j*.032)+rand()*1.4))
     rect(x-w,top+k,w*2+1,1,ink)
     if(k<tall*.85){
      rect(x-w+1,top+k,w+rand()*w*.65,1,shade)
      rect(x-w,top+k,1+rand()*w*.53,1,light)
     }
    }
   }
  }
  for(let row=0;row<3;row++){
   const color=['#67a8b9','#388897','#246975'][row]
   for(let x=0;x<W;x++){
    const y=H*((!mobile&&x/W<.44?.09*Math.min(1,(.44-x/W)*12):0)+.807+.041*row+.04*sin(x/W*12+row*1.9)-.081*Math.pow(Math.abs(x/W-.5)*2,5))
    rect(x,y,1,H,color)
    if(rand()<.48)pine(x,y+3,4+rand()*(5+row*3),[color,color,color])
   }
  }
  function field(top,c,tones){
   for(let x=0;x<W;x++){
    const y=Math.round(H*top(x/W))
    rect(x,y,1,H,c)
    for(let j=0;j<6;j++)rect(x,y+rand()*(H-y),1+rand()*5,1,tones[floor(rand()*tones.length)])
   }
  }
  field(u=>.87+.023*sin(u*10.7+1),'#89b957',['#a8ce61','#73ab58','#bbd766'])
  const trees=['#153f49','#1e5c58','#388068']
  for(const side of [0,1]){
   for(let j=0;j<(side||W>400?11:5);j++){
    const x=j*4+rand()*3
    pine(side?W-x:x,H*.94,(j<3?32:8)+rand()*27,trees)
   }
  }
  for(const [x,h] of [[2,83],[17,51],[W-7,79],[W-24,48],[W-34,34]])
   pine(x,H*.94,h*(mobile?.62:x<W/2&&W<405?.51:1),['#132f42','#12494c','#276354'])
  field(u=>.95+.048*sin(u*5-1.1)+.015*sin(u*21),'#548c49',['#76ab45','#92bf4b','#366f43'])
  for(let j=0;j<W*.6;j++){
   const x=floor(rand()*W),u=x/W,y=H*(.95+.048*sin(u*5-1.1)+.015*sin(u*21))+rand()*8
   const h=floor(rand()*5+1)
   rect(x,y-h,1,h,'#36744a')
   if(rand()<.34){
    const c=['#fff2a4','#ffb643','#ff8052','#fffadd'][floor(rand()*4)]
    rect(x-1,y-h,3,1,c);rect(x,y-h-1,1,2,c)
   }
  }
  for(const [x,y] of (mobile?[[.14,.58],[.18,.565]]:[[.71,.115],[.73,.085],[.745,.13],[.92,.125],[.936,.15]])){
   for(const i of [-2,-1,0,1,2])rect(x*W+i,y*H+(i===0?1:0),1,1,'#39627d')
  }
 }
 new ResizeObserver(paint).observe(canvas)
 paint()
}
