// Packed rows of a 5×7 typeface. Fit the entire string to a given LED rectangle.
const digits = {
 '0':[14,17,17,17,17,17,14], '1':[4,12,4,4,4,4,14],
 '2':[14,17,1,2,4,8,31], '3':[30,1,1,14,1,1,30],
 '4':[2,6,10,18,31,2,2], '5':[31,16,16,30,1,1,30],
 '6':[14,16,16,30,17,17,14], '7':[31,1,2,4,8,8,8],
 '8':[14,17,17,14,17,17,14], '9':[14,17,17,15,1,1,14],
 '-':[0,0,0,31,0,0,0],':':[0,4,4,0,4,4,0],'%':[24,25,2,4,8,19,3],
}
const compact={'0':'75557','1':'26227','2':'71247','3':'71317','4':'55711','5':'74617','6':'34757','7':'71122','8':'75757','9':'75716','-':'00700',':':'02020'}
export function bigNumber(f,value,x,y,width,height,color){
 const chars=[...String(value)]
 const step=Math.min(9,Math.floor((width+1)/chars.length))
 const w=step-1
 const start=x+Math.floor((width-step*chars.length+1)/2)
 for(const [i,ch] of chars.entries()){
   const rows=digits[ch]
   if(!rows)continue
   for(let v=0;v<height;v++)for(let u=0;u<w;u++){
     const yy=Math.round(v*6/(height-1)),xx=Math.round(u*4/(w-1))
     const lit=w<=4&&compact[ch]?+compact[ch][Math.round(v*4/(height-1))]&(4>>Math.round(u*2/(w-1))):rows[yy]&(16>>xx)
     if(lit)f[(y+v)*52+start+i*step+u]=color
   }
 }
}
