// Convert a saved editor draft into a registry animation or Pixel Office stage.
import {readFileSync,statSync} from 'node:fs'
import {stageScene} from './src/stages.js'
import {checkPlugin} from './src/registry.js'
import {checkSheet,isCharacter} from './src/office.js'
const [file,id,author,name,description,version='1',stage]=process.argv.slice(2)
try{
 if(!description)throw Error('Usage: node sdk/from-pack.mjs file.pixel.json id author "Name" "Description" [version] [stage]')
 if(statSync(file).size>65000)throw Error('Draft too large.')
 const draft=JSON.parse(readFileSync(file,'utf8'))
 if(draft.format!=='pixel-agents-draft-1'||!Array.isArray(draft.frames))throw Error('Choose a Save pack JSON file.')
 const frames=draft.frames.map(str=>{
   if(typeof str!=='string'||str.length!==1112)throw Error('Invalid frame.')
   const pixels=Buffer.from(str,'base64')
   if(pixels.length!==832||pixels.toString('base64')!==str)throw Error('Expected 52 × 16 pixels.')
   if(stage){
     if(pixels.some((c,i)=>c&&i%52>=20))throw Error('Keep the right 32 columns empty.')
     return pixels
   }
   if(pixels.some(c=>c>15))throw Error('Choose colors from the first 16 swatches, including the eraser.')
   return Array.from(pixels,c=>c.toString(16)).join('')
 })
 const item=checkPlugin({id,author,name,description,version:Number(version),scene:stage?stageScene(stage,{frames,delay:draft.delay}):{type:'frames',frames,delay:draft.delay}})
 if(isCharacter(item))checkSheet(item.scene)
 console.log(JSON.stringify(item,null,2))
}catch(e){console.error(e.message);process.exitCode=1}
