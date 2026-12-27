import {checkSheet,isCharacter} from './src/office.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {schemaFor,catalogFile,parseRegistry,checkPlugin,checkChanges} from './src/registry.js'

function checkOffice(p){ if(isCharacter(p))checkSheet(p.scene) }
function read(file,schema){
 const data=parseRegistry(readFileSync(file,'utf8'),schema)
 data.plugins.forEach(checkOffice)
 return data
}
const [cmd,path,registry]=process.argv.slice(2)
try{
 if(cmd==='check'){
   for(const schema of (path?[path.endsWith('registry-v2.json')?2:1]:[1,2])){
     const data=read(path||catalogFile(schema),schema)
     if(registry)checkChanges(read(registry,schema),data)
     console.log('Validated '+data.plugins.length+' plugins in catalog v'+schema+'.')
   }
 }else if(cmd==='add'&&path){
   const p=checkPlugin(JSON.parse(readFileSync(path,'utf8')))
   checkOffice(p)
   const schema=schemaFor(p),file=registry||catalogFile(schema)
   const data=read(file,schema)
   const entries=data.plugins.filter(v=>v.id!==p.id)
   entries.push(p)
   const next={schema,plugins:entries.sort((a,b)=>a.id<b.id?-1:1)}
   const text=JSON.stringify(next,null,2)+'\n'
   checkChanges(data,parseRegistry(text,schema))
   writeFileSync(file,text)
   console.log('Prepared '+p.id+' v'+p.version+'. Review the diff, then open a pull request.')
 }else throw Error('Usage: node sdk/submit.mjs add plugin.json [registry.json] or check [registry.json] [previous.json]')
}catch(error){
 console.error(error.message)
 process.exitCode=1
}
