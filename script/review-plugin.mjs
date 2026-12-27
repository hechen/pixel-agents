// Review a public issue against the current registry. Never execute contributor code.
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs'
import {isStage,stageTitle} from '../sdk/src/stages.js'
import {parseRegistry,catalogFile} from '../sdk/src/registry.js'
import {readSubmission,encodePreview} from '../site/submission.js'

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
 const current={plugins:[1,2].flatMap(v=>parseRegistry(readFileSync(catalogFile(v),'utf8'),v).plugins)}
 const issue=await submission()
 const {plugin:p}=await readSubmission(issue,current.plugins)
 const title=p.id+' v'+p.version+' by '+p.author+(isStage(p)?' · Pixel Office · '+stageTitle(p.scene.stage):'')
 console.log('Validated '+title+'. Review the artwork, rights and any companion before publishing.')
 if(number==='--event'){
  if(process.env.GITHUB_STEP_SUMMARY){
   const code=await encodePreview(p)
   const prior=current.plugins.find(entry=>entry.id===p.id)
   const issueURL='https://github.com/hechen/pixel-desk/issues/'+issue.number
   const previewURL='https://hechen.github.io/pixel-desk/#preview/'+code
   const summary=[
    '### '+(prior?'Update from v'+prior.version:'New plugin')+' · '+title,
    '[Preview the submitted pixels]('+previewURL+') · [Read issue #'+issue.number+']('+issueURL+')',
    'Check the artwork, authorship and rights.'+(p.scene.type==='feed'?' Inspect the companion source and setup in the issue. No companion code is run.':''),
    'Choose **Review deployments → plugin-review → Approve and deploy** to publish this version. Reject to keep it out of the marketplace.'
   ]
   appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary.join('\n\n')+'\n')
  }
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
