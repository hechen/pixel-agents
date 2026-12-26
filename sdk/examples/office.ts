// Run with Node 24+. Change the artwork and metadata before submitting your own.
import {character} from '../src/office.js'
import {checkPlugin} from '../src/registry.js'

const scene=character(8,120,(pose,t,dot)=>{
  // A tiny potted sprout. Each row uses palette digits, dots leave empty space.
  const sprite=(x:number,y:number,rows:string[])=>rows.forEach((row,j)=>{
    for(const [i,c] of [...row].entries())if(c!=='.')dot(x+i,y+j,parseInt(c,16))
  })
  const nap=pose==='idle', jump=pose==='done' && t%4<2, oops=pose==='error'
  const x=oops?t%2:1, y=jump?3:5
  sprite(x,y-3,[t<4?'..ee...ee..':'..ee....ee.','...feeef...','.....f.....'])
  sprite(x,y,['..eeeeeee..','.ee11111ee.','ee1111111ee','ee1111111ee','.fe11111ef.','.aaaaaaaaa.','..bbbbbbb..','...bbbbb...'])
  sprite(x+3,y+2,nap?['44.44']:oops?['6...6','.666.']:jump?['.e.e.','e...e']:['2...2','2...2'])
  if(pose==='work')sprite(8,11-t%2,['..ee','..ff'])
  if(jump)sprite(0,6,['77.......77'])
})
console.log(JSON.stringify(checkPlugin({
  id:'office-sprig',name:'Sprig',author:'hechen',version:1,
  description:'A little desk plant that sprouts new leaves as you work and jumps for joy at the end of a turn.',
  scene
}),null,2))
