// The immutable event is the proposal. Never substitute a later issue body.
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {isDeepStrictEqual as same} from 'node:util'
import {parseRegistry,catalogFile,schemaFor} from '../sdk/src/registry.js'
import {checkEntry,proposedCatalog,readSubmission} from '../site/submission.js'

export const project='hechen/pixel-desk'
const registryPath=p=>'/contents/'+catalogFile(schemaFor(p))
const entry=(data,id)=>data.plugins.find(p=>p.id===id)

export async function requireApproval(api,runId,ownerId){
 if(!/^[1-9][0-9]+$/.test(runId))throw Error('Missing workflow run.')
 const history=await api('/actions/runs/'+runId+'/approvals')
 const accepted=history.some(review=>review.state==='approved'&&review.user?.id===ownerId&&
  review.environments?.some(env=>env.name==='plugin-review'))
 if(!accepted)throw Error('No owner approval for plugin-review on this run. Nothing published.')
}

function assertCurrent(snapshot,issue){
 if(issue.pull_request||issue.state!=='open'||issue.id!==snapshot.id||issue.number!==snapshot.number||
    issue.user.id!==snapshot.user.id||issue.user.login!==snapshot.user.login||
    issue.body!==snapshot.body||issue.title!==snapshot.title)
  throw Error('The issue changed or closed. Review its latest revision.')
}
function checkCatalog(data){
 for(const p of data.plugins)checkEntry(p)
 return data
}
async function currentRegistry(api,p,ref='main'){
 const file=await api(registryPath(p)+'?ref='+ref)
 if(file.type!=='file'||file.encoding!=='base64'||!file.sha)throw Error('Missing registry on main.')
 const data=checkCatalog(parseRegistry(Buffer.from(file.content,'base64').toString('utf8'),schemaFor(p)))
 return {data,sha:file.sha}
}
export async function approvedJob({event,initial,api,runId,mode,publicRegistry,wait=delay}){
 const {issue,repository}=event
 if(repository?.full_name!==project||repository.owner?.id!==2241096||!Number.isSafeInteger(issue?.number)||
    !Number.isSafeInteger(issue.id)||!Number.isSafeInteger(issue.user?.id)||
    !['opened','edited','reopened'].includes(event.action))throw Error('Expected a Pixel Desk issue event.')
 const {plugin:p}=await readSubmission(issue,initial.plugins)
 await requireApproval(api,runId,repository.owner.id)
 const issuePath='/issues/'+issue.number
 if(mode==='finish'){
  if(!same(entry(await publicRegistry(p),p.id),p))throw Error('Published site does not contain the approved version.')
  const {data}=await currentRegistry(api,p)
  if(!same(entry(data,p.id),p))throw Error('Catalog changed after publication.')
  const live=await api(issuePath)
  if(live.state==='closed')return p
  assertCurrent(issue,live)
  await api(issuePath,{method:'PATCH',body:{state:'closed',state_reason:'completed'}})
  return p
 }
 if(mode!=='publish')throw Error('Unknown job.')
 // Rebuild and retest if another approved submission or PR lands during CI.
 for(let attempt=0;attempt<3;attempt++){
  const base=await head(api,'main')
  const {data,sha}=await currentRegistry(api,p,base)
  const now=entry(data,p.id)
  assertCurrent(issue,await api(issuePath))
  if(same(now,p))return p // Safe retry if Pages failed after the commit.
  if(!same(now,entry(initial,p.id)))throw Error('This listing changed while awaiting review. Re-submit against the latest catalog.')
  const next=checkCatalog(proposedCatalog(p,data.plugins))
  const content=Buffer.from(JSON.stringify(next,null,2)+'\n').toString('base64')
  const branch='plugin-ci/'+runId+'-'+randomUUID()
  await api('/git/refs',{method:'POST',body:{ref:'refs/heads/'+branch,sha:base}})
  let candidate=base
  try{
   const {commit}=await api(registryPath(p),{method:'PUT',body:{
    branch,sha,content,message:'Publish '+p.id+' v'+p.version+' from issue #'+issue.number
   }})
   if(commit.parents?.length!==1||commit.parents[0].sha!==base||!commit.sha)
    throw Error('Unexpected candidate parent. Nothing published.')
   candidate=commit.sha
   await runChecks(api,branch,candidate,wait)
   if(await head(api,'main')!==base)continue
   await requireApproval(api,runId,repository.owner.id)
   assertCurrent(issue,await api(issuePath))
   try{
    await api('/git/refs/heads/main',{method:'PATCH',body:{sha:candidate,force:false}})
    return p
   }catch(error){
    if(![409,422].includes(error.status)||await head(api,'main')===base)throw error
   }
  }finally{
   try{
    if(await head(api,branch)===candidate)
     await api('/git/refs/heads/'+branch,{method:'DELETE'})
    else console.warn('Candidate moved. Kept '+branch+' for review.')
   }catch{console.warn('Could not clean up '+branch+'. Inspect the branch before removing it.')}
  }
 }
 throw Error('Main kept changing. Retry the publication against the latest catalog.')
}

async function head(api,branch){
 const {object}=await api('/git/ref/heads/'+branch)
 if(object?.type!=='commit'||!object.sha)throw Error('Missing branch head for '+branch)
 return object.sha
}

// GITHUB_TOKEN pushes do not trigger push workflows. Dispatch explicitly and
// follow only the run IDs returned for this branch and its immutable commit.
async function runChecks(api,branch,sha,wait){
 const pending=new Map()
 for(const file of ['registry.yml','mac.yml']){
  const {workflow_run_id:id}=await api('/actions/workflows/'+file+'/dispatches',{
   method:'POST',body:{ref:branch}
  })
  if(!Number.isSafeInteger(id)||id<=0||pending.has(id))throw Error('Invalid CI run for '+file)
  pending.set(id,file)
  console.log('Checking '+sha+' with https://github.com/'+project+'/actions/runs/'+id)
 }
 await reportChecks(api,branch,sha,wait,pending)
}

async function reportChecks(api,branch,sha,wait,pending){
 const deadline=Date.now()+18*60_000
 while(pending.size){
  if(Date.now()>=deadline)throw Error('CI timed out. Nothing published.')
  await wait(10000)
  for(const [id,file] of pending){
   const run=await api('/actions/runs/'+id)
   if(run.head_sha!==sha||run.head_branch!==branch||run.event!=='workflow_dispatch'||
      run.path!=='.github/workflows/'+file)throw Error('Unexpected CI run for '+file)
   if(run.status!=='completed')continue
   if(run.conclusion!=='success')throw Error(file+' did not pass. Nothing published.')
   // Dispatched job checks aren't eligible for branch rules. Publish the
   // exact successful job as a commit status linked back to its Actions log.
   const context=file==='mac.yml'?'mac':'check'
   const {jobs}=await api('/actions/runs/'+id+'/attempts/'+run.run_attempt+'/jobs')
   const matches=jobs.filter(job=>job.name===context)
   const job=matches[0]
   if(matches.length!==1||job.head_sha!==sha||job.status!=='completed'||
      job.conclusion!=='success'||!job.html_url)
    throw Error('Missing successful '+context+' job for '+sha)
   await api('/statuses/'+sha,{method:'POST',body:{
    context,state:'success',target_url:job.html_url,description:'Verified '+context+' job for the approved catalog'
   }})
   pending.delete(id)
  }
 }
}
