import {test} from 'node:test'
import assert from 'node:assert/strict'
import {prepareSubmission} from '../site/submission.js'
import {approvedJob,project} from './publication.mjs'

const owner={id:2241096}
const approval={user:owner,state:'approved',environments:[{name:'plugin-review'}]}
const card={id:'sky-note',name:'Sky Note',version:1,author:'tester',description:'Test progress',
 scene:{type:'card',label:'TESTS',value:'18/24',accent:'cyan'}}
const other={...card,id:'another',author:'another'}
const catalog=(...plugins)=>({schema:1,plugins})

async function fixture(plugin=card,initial=catalog()){
 const pathForCatalog=initial.schema===2?'/contents/registry-v2.json':'/contents/registry.json'
 const {body}=await prepareSubmission(plugin,initial.plugins)
 const issue={number:42,id:100,title:'[Plugin] '+plugin.id,state:'open',user:{login:'tester',id:50},body}
 const event={action:'opened',repository:{full_name:project,owner},issue}
 const state={history:[approval],live:structuredClone(issue),main:structuredClone(initial),site:catalog(),writes:[],sha:'one'}
 const runs=new Map()
 const ref=sha=>({object:{type:'commit',sha}})
 Object.assign(state,{created:[],removed:[],dispatched:[],reported:[],promoted:[],head:'base'})
 async function api(path,{method='GET',body}={}){
  if(method==='GET'){
   if(path==='/actions/runs/7654/approvals')return state.history
   if(path==='/issues/42')return state.live
   if(path==='/git/ref/heads/main')return ref(state.head)
   if(path==='/git/ref/heads/'+state.branch)return ref(state.tip)
   if(runs.has(path))return runs.get(path)
   if(path.endsWith('/attempts/1/jobs')){
    const run=runs.get(path.split('/attempts')[0])
    const name=run.path.endsWith('mac.yml')?'mac':'check'
    const job={name,head_sha:run.head_sha,status:'completed',conclusion:'success',
     html_url:'https://github.com/'+project+'/actions/runs/'+name,...state.job}
    return {jobs:state.jobs||[job]}
   }
   if(path===pathForCatalog+'?ref='+state.head||path===pathForCatalog+'?ref=main')
    return {type:'file',encoding:'base64',sha:state.sha,content:Buffer.from(JSON.stringify(state.main)).toString('base64')}
  }
  if(method==='POST'&&path==='/git/refs'){
   assert.match(body.ref,/^refs\/heads\/plugin-ci\/7654-/)
   assert.equal(body.sha,state.head)
   state.tip=body.sha
   state.branch=body.ref.slice('refs/heads/'.length)
   state.created.push(state.branch)
   return
  }
  if(method==='DELETE'&&path==='/git/refs/heads/'+state.branch){
   state.removed.push(state.branch)
   return
  }
  if(method==='PUT'&&path===pathForCatalog){
   state.writes.push(method+' '+path)
   assert.equal(body.branch,state.branch)
   assert.equal(body.sha,state.sha)
   state.candidate=JSON.parse(Buffer.from(body.content,'base64').toString())
   state.tip='candidate'+state.created.length
   return {commit:{sha:state.tip,parents:[{sha:state.parent||state.head}]}}
  }
  if(method==='POST'&&path.startsWith('/actions/workflows/')){
   assert.equal(body.ref,state.branch)
   const file=path.split('/')[3]
   state.dispatched.push(file)
   const id=100+runs.size
   runs.set('/actions/runs/'+id,{head_sha:state.tip,head_branch:body.ref,event:'workflow_dispatch',
    path:'.github/workflows/'+file,run_attempt:1,status:'completed',conclusion:'success',...state.result?.[file]})
   return {workflow_run_id:id}
  }
  if(method==='POST'&&path==='/statuses/'+state.tip){
   assert.equal(body.state,'success')
   assert.ok(body.target_url.endsWith('/'+body.context))
   state.reported.push([body.context,state.tip])
   return
  }
  if(method==='PATCH'&&path==='/git/refs/heads/main'){
   assert.deepEqual(state.reported.slice(-2),[['check',state.tip],['mac',state.tip]])
   assert.deepEqual(body,{force:false,sha:state.tip})
   if(state.conflict){
    state.main=state.conflict
    state.sha='two'
    state.head='other'
    state.conflict=null
    throw Object.assign(Error('Conflict'),{status:422})
   }
   if(state.blocked)throw Object.assign(Error('Required checks'),{status:409})
   state.main=state.candidate
   state.head=state.tip
   state.promoted.push(body.sha)
   return
  }
  state.writes.push(method+' '+path)
  if(method==='PATCH'&&path==='/issues/42'){
   assert.deepEqual(body,{state:'closed',state_reason:'completed'})
   state.live.state='closed'
   return
  }
  assert.fail(method+' '+path)
 }
 const run=mode=>approvedJob({mode,event,initial,api,runId:'7654',wait:async()=>state.duringCI?.(),publicRegistry:async()=>state.site})
 return {state,event,publish:()=>run('publish'),finish:()=>run('finish')}
}

test('new listing is published once and closed only after matching Pages and main',async()=>{
 const {state,publish,finish}=await fixture(card,catalog(other))
 await publish()
 await publish()
 assert.deepEqual(state.main,catalog(other,card))
 await assert.rejects(finish(),/site/)
 state.site=catalog({...card,name:'Changed'})
 await assert.rejects(finish(),/site/)
 assert.equal(state.live.state,'open')
 assert.deepEqual(state.writes,['PUT /contents/registry.json'])
 state.site=state.main
 await finish()
 await finish()
 assert.deepEqual(state.writes,['PUT /contents/registry.json','PATCH /issues/42'])
})

test('only explicit owner approval on the plugin environment allows writes',async()=>{
 for(const review of [null,{...approval,state:'rejected'},{...approval,user:{id:50}},
                       {...approval,environments:[{name:'github-pages'}]}]){
  const {state,publish,finish}=await fixture()
  state.history=review?[review]:[]
  await assert.rejects(publish(),/approval/)
  await assert.rejects(finish(),/approval/)
  assert.deepEqual(state.created,[])
  assert.deepEqual(state.writes,[])
 }
})

test('wrong repository or unverified creator cannot use publication',async()=>{
 const {event,state,publish}=await fixture()
 event.repository.full_name='some/fork'
 await assert.rejects(publish(),/issue event/)
 event.repository.full_name=project
 event.issue.user.login='someone'
 await assert.rejects(publish(),/author/)
 assert.deepEqual(state.writes,[])
})

test('edited and closed submissions need a fresh review',async()=>{
 for(const change of [{body:'edited'},{title:'new'},{user:{login:'tester',id:51}},{state:'closed'}]){
  const {state,publish}=await fixture()
  Object.assign(state.live,change)
  await assert.rejects(publish(),/changed or closed/)
  assert.deepEqual(state.created,[])
  assert.deepEqual(state.writes,[])
 }
})

test('concurrent unrelated writes survive a retry, conflicting updates stop',async()=>{
 const update={...card,version:3}
 const {state,publish}=await fixture(update,catalog(card))
 state.conflict=catalog(other,card)
 await publish()
 assert.deepEqual(state.main,catalog(other,update))
 assert.equal(state.writes.length,2)
 assert.deepEqual(state.dispatched,['registry.yml','mac.yml','registry.yml','mac.yml'])
 assert.deepEqual(state.promoted,['candidate2'])
 assert.deepEqual(state.removed,state.created)
 for(const next of [catalog(),catalog({...card,version:2})]){
  const conflict=await fixture(update,catalog(card))
  conflict.state.conflict=next
  await assert.rejects(conflict.publish(),/listing changed/)
  assert.equal(conflict.state.writes.length,1)
  assert.deepEqual(conflict.state.main,next)
 }
})

test('later changes to main or the issue prevent automatic closure',async()=>{
 const {state,finish,publish}=await fixture()
 await publish()
 state.site=state.main
 state.main=catalog()
 await assert.rejects(finish(),/Catalog changed/)
 state.main=state.site
 state.live.body+=' edited'
 await assert.rejects(finish(),/changed or closed/)
 assert.equal(state.live.state,'open')
})

test('approved stage writes only v2 and waits for the matching Pages listing',async()=>{
 const stage={...card,id:'stage-hop',scene:{type:'stage',stage:'done',frames:['n'.repeat(320)],delay:120}}
 const {state,publish,finish}=await fixture(stage,{schema:2,plugins:[]})
 state.history=[]
 await assert.rejects(publish(),/approval/)
 assert.deepEqual(state.writes,[])
 state.history=[approval]
 await publish()
 await publish()
 assert.deepEqual(state.main,{schema:2,plugins:[stage]})
 await assert.rejects(finish(),/site/)
 assert.equal(state.live.state,'open')
 state.site=state.main
 await finish()
 await finish()
 assert.deepEqual(state.writes,['PUT /contents/registry-v2.json','PATCH /issues/42'])
})

test('a single approval covers both checks and only their exact commit advances main',async()=>{
 const {state,publish}=await fixture()
 let polls=0
 state.duringCI=()=>{polls++;assert.deepEqual(state.main,catalog())}
 await publish()
 assert.equal(polls,1)
 assert.deepEqual(state.dispatched,['registry.yml','mac.yml'])
 assert.deepEqual(state.promoted,['candidate1'])
 assert.deepEqual(state.removed,state.created)
})

test('failed, cancelled, skipped or mismatched CI never publishes',async()=>{
 for(const file of ['mac.yml','registry.yml']){
  for(const result of [{conclusion:'failure'},{conclusion:'cancelled'},{conclusion:'skipped'},
   {head_sha:'wrong'},{head_branch:'main'},{event:'push'},{path:'another.yml'}]){
   const {state,publish}=await fixture()
   state.result={[file]:result}
   await assert.rejects(publish(),/did not pass|Unexpected CI run/)
   assert.deepEqual(state.promoted,[])
   assert.deepEqual(state.removed,state.created)
   assert.equal(state.live.state,'open')
  }
 }
})

test('edits, approval loss and branch protection still stop promotion after CI',async()=>{
 for(const change of [s=>s.live.body+=' edited',s=>s.live.state='closed',s=>s.history=[],s=>s.blocked=true]){
  const {state,publish}=await fixture()
  state.duringCI=()=>change(state)
  await assert.rejects(publish(),/changed or closed|approval|Required checks/)
  assert.deepEqual(state.promoted,[])
  assert.equal(state.created.length,1)
  assert.deepEqual(state.removed,state.created)
 }
})

test('an unexpected parent stops dispatch and preserves the changed branch',async()=>{
 const {state,publish}=await fixture()
 state.parent='different'
 await assert.rejects(publish(),/parent/)
 assert.deepEqual(state.dispatched,[])
 assert.deepEqual(state.removed,[])
 assert.deepEqual(state.promoted,[])
})

test('a successful workflow cannot stand in for a missing, skipped or unrelated job',async()=>{
 for(const mismatch of [{jobs:[]},{job:{head_sha:'old'}},{job:{name:'wrong'}},
   {job:{conclusion:'skipped'}},{job:{status:'in_progress'}}]){
  const {state,publish}=await fixture()
  Object.assign(state,mismatch)
  await assert.rejects(publish(),/Missing successful/)
  assert.deepEqual(state.reported,[])
  assert.deepEqual(state.promoted,[])
  assert.deepEqual(state.removed,state.created)
 }
})
