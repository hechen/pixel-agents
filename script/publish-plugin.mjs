import {appendFileSync,readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseRegistry,catalogFile,schemaFor} from '../sdk/src/registry.js'
import {approvedJob,project} from './publication.mjs'

const env=process.env
const mode=process.argv[2]
if(env.GITHUB_REPOSITORY!==project||env.GITHUB_REF!=='refs/heads/main'||env.GITHUB_EVENT_NAME!=='issues'||!env.GH_TOKEN)
 throw Error('This command is restricted to the main repository issue workflow.')

async function api(path,{method='GET',body}={}){
 const response=await fetch('https://api.github.com/repos/'+project+path,{
  method,redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{'X-GitHub-Api-Version':'2026-03-10',authorization:'Bearer '+env.GH_TOKEN,accept:'application/vnd.github+json','content-type':'application/json'},
  body:body?JSON.stringify(body):undefined
 })
 if(!response.ok)throw Object.assign(Error(method+' '+path+' failed (HTTP '+response.status+').'),{status:response.status})
 if(response.status!==204)return response.json()
}
async function publicRegistry(p){
 for(let attempt=0;attempt<12;attempt++){
  if(attempt)await delay(5000)
  try{
   const response=await fetch('https://hechen.github.io/pixel-desk/'+catalogFile(schemaFor(p))+'?verify='+env.GITHUB_RUN_ID+'-'+attempt,
    {redirect:'error',signal:AbortSignal.timeout(5000)})
   if(response.ok){
    const data=parseRegistry(await response.text(),schemaFor(p))
    if(data.plugins.some(v=>v.id===p.id&&v.version===p.version))return data
   }
  }catch{ /* allow the CDN to propagate */ }
 }
 throw Error('Could not verify Pages. Leave the issue open and retry this job.')
}

const p=await approvedJob({
 event:JSON.parse(readFileSync(env.GITHUB_EVENT_PATH,'utf8')),
 initial:{plugins:[1,2].flatMap(v=>parseRegistry(readFileSync(catalogFile(v),'utf8'),v).plugins)},
 runId:env.GITHUB_RUN_ID,api,mode,publicRegistry
})
const message=mode==='publish'?'Saved in the Mac registry':'Verified on Pages'
appendFileSync(env.GITHUB_STEP_SUMMARY,message+' · ['+p.id+' v'+p.version+'](https://hechen.github.io/pixel-desk/#plugin/'+p.id+')\n')
