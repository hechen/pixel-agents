import {checkStage,isStage} from './stages.js'
import {validate} from './protocol.js'

export const registryLimit=524288
export const repository='https://github.com/hechen/pixel-desk'
export const registryURL='https://raw.githubusercontent.com/hechen/pixel-desk/main/registry.json'

export const schemaFor=p=>isStage(p)?2:1
export const catalogFile=schema=>schema===2?'registry-v2.json':'registry.json'

function object(value,allowed){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))
   throw Error('Unexpected field or object in the plugin registry.')
}
function line(value,max){
 return typeof value==='string'&&value.length<=max&&!!value.trim()&&!/[<>\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(value)
}
function scene(value){
 object(value,['type','label','value','accent','progress','frames','delay'])
 validate({...value,version:1,expires:1000},0)
}
export function checkPlugin(p){
 object(p,['id','name','author','description','version','scene'])
 if(typeof p.id!=='string'||!/^[a-z][a-z0-9-]{2,47}$/.test(p.id))throw Error('Use a 3–48 character lowercase plugin ID.')
 if(typeof p.author!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(p.author))throw Error('Enter the author’s GitHub login.')
 if(!line(p.name,34)||!line(p.description,144))throw Error('Use a short plugin name and description.')
 if(!Number.isSafeInteger(p.version)||p.version<1)throw Error('Use an integer version starting at 1.')
 if(isStage(p)!==p.id.startsWith('stage-'))throw Error('The stage- prefix is reserved for Pixel Office stages.')
 if(isStage(p))checkStage(p.scene)
 else if(p.scene?.type==='feed'){
   object(p.scene,['type','port','preview'])
   if(!Number.isInteger(p.scene.port)||p.scene.port<1024||p.scene.port>65535)throw Error('Invalid local feed port.')
   scene(p.scene.preview)
 }else scene(p.scene)
 return p
}
export function checkRegistry(data,schema=1){
 object(data,['schema','plugins'])
 if(![1,2].includes(schema)||data.schema!==schema||!Array.isArray(data.plugins)||data.plugins.length>64)throw Error('Expected registry v'+schema+' with up to 64 plugins.')
 const seen=new Set()
 for(const plugin of data.plugins){
   checkPlugin(plugin)
   if(schemaFor(plugin)!==schema)throw Error('Wrong catalog for '+plugin.id)
   if(seen.has(plugin.id))throw Error('Duplicate plugin ID '+plugin.id)
   seen.add(plugin.id)
 }
 return data
}
export function parseRegistry(text,schema=1){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>registryLimit)throw Error('Registry is too large.')
 return checkRegistry(JSON.parse(text),schema)
}
export function checkChanges(old,next){
 checkRegistry(old,old.schema);checkRegistry(next,old.schema)
 for(const p of next.plugins){
   const prior=old.plugins.find(v=>v.id===p.id)
   if(!prior)continue
   if(isStage(p)&&p.scene.stage!==prior.scene.stage)throw Error('Stage changed for '+p.id)
   if(p.author!==prior.author)throw Error('Author changed for '+p.id)
   if(p.version<prior.version||p.version===prior.version&&JSON.stringify(p)!==JSON.stringify(prior))
     throw Error('Increase the version of '+p.id)
 }
 return next
}
