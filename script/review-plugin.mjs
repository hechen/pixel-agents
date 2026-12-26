// Review a public issue against the current registry. Never execute contributor code.
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs'
import {parseRegistry} from '../sdk/src/registry.js'
import {readSubmission} from '../site/submission.js'

const [number,option]=process.argv.slice(2)
async function submission(){
 if(number==='--event')return JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')).issue
 if(!/^[1-9][0-9]{0,9}$/.test(number)||option&&option!=='--save')
  throw Error('Usage: node script/review-plugin.mjs ISSUE_NUMBER [--save]')
 const url='https://api.github.com/repos/hechen/pixel-desk/issues/'+number
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error('Could not read this public Pixel Desk issue.')
 return res.json()
}
try{
 const current=parseRegistry(readFileSync('registry.json','utf8'))
 const issue=await submission()
 const {plugin:p}=await readSubmission(issue,current.plugins)
 const title=p.id+' v'+p.version+' by '+p.author
 console.log('Validated '+title+'. Review the artwork, rights and any companion before publishing.')
 if(number==='--event'){
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,
   '### Validated '+title+'\n\nCheck the preview and distribution rights on the issue. For feeds, review the source and data use separately. This check does not publish anything.\n')
 }else if(option==='--save'){
  const path=p.id+'.local.json'
  writeFileSync(path,JSON.stringify(p,null,2)+'\n',{flag:'wx'})
  console.log('Saved '+path+'. Inspect this copy before adding it to the registry.')
 }
}catch(e){
 const message=e instanceof SyntaxError?'Invalid JSON. Regenerate the issue from the website.':e.message
 console.error('Submission check failed. '+String(message).replace(/[\r\n]/g,' ').slice(0,220))
 process.exitCode=1
}
