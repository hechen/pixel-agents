import {validate} from './protocol.js'

export const registryLimit=524288
export const repository='https://github.com/hechen/pixel-agents'
export const registryURL='https://raw.githubusercontent.com/hechen/pixel-agents/main/registry.json'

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
 if(p.scene?.type==='feed'){
   object(p.scene,['type','port','preview'])
   if(!Number.isInteger(p.scene.port)||p.scene.port<1024||p.scene.port>65535)throw Error('Invalid local feed port.')
   scene(p.scene.preview)
 }else scene(p.scene)
 return p
}
export function checkRegistry(data){
 object(data,['schema','plugins'])
 if(data.schema!==1||!Array.isArray(data.plugins)||data.plugins.length>64)throw Error('Expected registry v1 with up to 64 plugins.')
 const seen=new Set()
 for(const plugin of data.plugins){
   checkPlugin(plugin)
   if(seen.has(plugin.id))throw Error('Duplicate plugin ID '+plugin.id)
   seen.add(plugin.id)
 }
 return data
}
export function parseRegistry(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>registryLimit)throw Error('Registry is too large.')
 return checkRegistry(JSON.parse(text))
}
export function checkChanges(old,next){
 checkRegistry(old);checkRegistry(next)
 for(const p of next.plugins){
   const prior=old.plugins.find(v=>v.id===p.id)
   if(!prior)continue
   if(p.author!==prior.author)throw Error('Author changed for '+p.id)
   if(p.version<prior.version||p.version===prior.version&&JSON.stringify(p)!==JSON.stringify(prior))
     throw Error('Increase the version of '+p.id)
 }
 return next
}
