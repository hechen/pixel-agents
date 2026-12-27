// Registry v2 stage artwork. Keep the original registry and local feed protocol intact.
export const stages=['thinking','tools','planning','reading','writing','editing','search','testing','building','git','terminal','waiting','working','done','error','idle']
export const stageTitle=stage=>stage==='git'?'Git':stage[0].toUpperCase()+stage.slice(1)
export const isStage=p=>p?.scene?.type==='stage'

export function checkStage(scene){
 if(!scene||scene.type!=='stage'||!stages.includes(scene.stage)||
    Object.keys(scene).some(k=>!['type','stage','delay','frames'].includes(k)))
   throw Error('Choose a valid Pixel Office stage.')
 if(!Number.isInteger(scene.delay)||scene.delay<60||scene.delay>1500||scene.delay%10)
   throw Error('Use a delay of 60–1500 ms in 10 ms steps.')
 if(!Array.isArray(scene.frames)||!scene.frames.length||scene.frames.length>48||
    scene.frames.some(f=>typeof f!=='string'||!/^[0-9a-n]{320}$/.test(f)))
   throw Error('Use 1–48 frames of 20 × 16 pixels in the 24-color palette.')
 if(!scene.frames.some(f=>/[^0]/.test(f)))throw Error('Draw at least one pixel before sharing.')
 return scene
}

// Use one base-24 digit per pixel. Session labels are never part of a listing.
export function stageScene(stage,{frames,delay}){
 return checkStage({type:'stage',stage,delay,frames:frames.map(f=>{
   if(!(f instanceof Uint8Array)||f.length!==832)throw Error('Invalid editor frame.')
   let row=''
   for(let y=0;y<16;y++)for(let x=0;x<20;x++)row+=f[y*52+x].toString(24)
   return row
 })})
}
export function stageArt(scene){
 const {frames,delay}=checkStage(scene)
 return {delay,frames:frames.map(s=>{
   const f=new Uint8Array(832)
   for(let i=0;i<s.length;i++)f[Math.floor(i/20)*52+i%20]=parseInt(s[i],24)
   return f
 })}
}
