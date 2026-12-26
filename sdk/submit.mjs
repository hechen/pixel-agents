import {readFileSync,writeFileSync} from 'node:fs'
import {parseRegistry,checkPlugin,checkChanges} from './src/registry.js'

const read=file=>parseRegistry(readFileSync(file,'utf8'))
const [cmd,path,registry='registry.json']=process.argv.slice(2)
try{
 if(cmd==='check'){
   const data=read(path||'registry.json')
   if(process.argv[4])checkChanges(read(registry),data)
   console.log('Validated '+data.plugins.length+' plugins.')
 }else if(cmd==='add'&&path){
   const p=checkPlugin(JSON.parse(readFileSync(path,'utf8')))
   const data=read(registry)
   const entries=data.plugins.filter(v=>v.id!==p.id)
   entries.push(p)
   const next={schema:1,plugins:entries.sort((a,b)=>a.id<b.id?-1:1)}
   const text=JSON.stringify(next,null,2)+'\n'
   checkChanges(data,parseRegistry(text))
   writeFileSync(registry,text)
   console.log('Prepared '+p.id+' v'+p.version+'. Review the diff, then open a pull request.')
 }else throw Error('Usage: node sdk/submit.mjs add plugin.json [registry.json] or check [registry.json] [previous.json]')
}catch(error){
 console.error(error.message)
 process.exitCode=1
}
