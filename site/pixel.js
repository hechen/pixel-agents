// Each digit is a row of bits. Keep the hero lettering sharp at every scale.
const letters={
 Y:[99,99,99,54,28,28,28,28,28],
 o:[0,0,30,51,51,51,51,51,30],
 u:[0,0,51,51,51,51,51,51,31],
 r:[0,0,55,59,48,48,48,48,48],
 d:[3,3,31,51,51,51,51,51,31],
 e:[0,0,30,51,51,63,48,51,30],
 s:[0,0,31,48,48,30,3,3,62],
 k:[48,48,51,54,60,56,60,54,51],
 i:[3,0,3,3,3,3,3,3,3],
 n:[0,0,62,51,51,51,51,51,51],
 p:[0,0,62,51,51,51,51,51,62,48,48],
 x:[0,0,51,51,30,12,30,51,51],
 l:[3,3,3,3,3,3,3,3,3],
 ',':[0,0,0,0,0,0,0,3,3,1,2],
 '.':[0,0,0,0,0,0,0,3,3]
}
export function heading(){
 for(const line of document.querySelectorAll('h1 span')){
  const text=line.textContent
  let offset=0,paths=''
  for(const char of text){
   if(char===' '){offset+=3;continue}
   const rows=letters[char],w=Math.max(...rows).toString(2).length
   let d=''
   rows.forEach((n,y)=>{
    for(let x=0;x<w;x++)if(n&(1<<(w-1-x)))d+='M'+(x+offset)+' '+y+'h1v1h-1Z'
   })
   paths+='<path fill="'+(char==='.'?'#fa5726':'currentColor')+'" d="'+d+'"/>'
   offset+=w+1
  }
  line.innerHTML='<svg viewBox="0 0 64 11" role="img" aria-label="'+text+'" shape-rendering="crispEdges">'+paths+'</svg>'
 }
}
export function sleepyCat(canvas,t){
 const ctx=canvas.getContext('2d')
 ctx.clearRect(0,0,38,19)
 const sprite=[
 '..x.....x..................',
 '.xox...xox...xxxxxxxxx.....',
 '.xooxxxoooxxxorooorooox....',
 '.xooooooooxooorroorrooox...',
 'xooororooooxooooooooooox...',
 'xooooooooooxoooooooooooox..',
 'xoccccccccoxoooooooooooox..',
 'xccxxccxxccxoooxxooooooox..',
 '.xccccccccxoooxccxooooox...',
 '..xxxxxxxxxxxxxxxxxxxxx....']
 const colors={x:'#232535',o:'#ff923b',r:'#d95323',c:'#fff0c7'}
 const dy=t%24<12?0:1
 function dot(x,y,c){ctx.fillStyle=c;ctx.fillRect(x,y,1,1)}
 sprite.forEach((row,j)=>[...row].forEach((ink,i)=>{
  if(colors[ink])dot(i,Math.min(18,j+9+dy),colors[ink])
 }))
 for(let i=0;i<9;i++){
  const y=16-Math.round(Math.pow(i/8,2)*(4+Math.sin(t*.25)*2))
  for(let j=-1;j<=2;j++)for(let k=0;k<=1;k++)dot(24+i+k,y+j,colors.x)
 }
 for(let i=0;i<8;i++){
  const y=16-Math.round(Math.pow(i/8,2)*(4+Math.sin(t*.25)*2))
  for(let j=0;j<2;j++)dot(24+i,y+j,i%4<2?colors.o:colors.r)
 }
 for(let z=0;z<2;z++)if(z===0||t%24>6)for(const [i,j] of [[0,0],[1,0],[2,0],[2,1],[1,2],[0,3],[1,3],[2,3]])
  dot(12+z*6+i,5-z*4+j,colors.x)
}
