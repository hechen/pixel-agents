// The immutable event is the proposal. Never substitute a later issue body.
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
async function currentRegistry(api,p){
 const file=await api(registryPath(p)+'?ref=main')
 if(file.type!=='file'||file.encoding!=='base64'||!file.sha)throw Error('Missing registry on main.')
 const data=checkCatalog(parseRegistry(Buffer.from(file.content,'base64').toString('utf8'),schemaFor(p)))
 return {data,sha:file.sha}
}
export async function approvedJob({event,initial,api,runId,mode,publicRegistry}){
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
 // Compare-and-swap the registry blob. Retry unrelated concurrent approvals.
 for(let attempt=0;attempt<4;attempt++){
  const {data,sha}=await currentRegistry(api,p)
  const now=entry(data,p.id)
  assertCurrent(issue,await api(issuePath))
  if(same(now,p))return p // Safe retry if Pages failed after the commit.
  if(!same(now,entry(initial,p.id)))throw Error('This listing changed while awaiting review. Re-submit against the latest catalog.')
  const next=checkCatalog(proposedCatalog(p,data.plugins))
  const content=Buffer.from(JSON.stringify(next,null,2)+'\n').toString('base64')
  try{
   await api(registryPath(p),{method:'PUT',body:{
    branch:'main',sha,content,message:'Publish '+p.id+' v'+p.version+' from issue #'+issue.number
   }})
   return p
  }catch(e){if(e.status!==409||attempt===3)throw e}
 }
}
