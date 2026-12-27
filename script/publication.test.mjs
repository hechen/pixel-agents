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
 async function api(path,{method='GET',body}={}){
  if(method==='GET'){
   if(path==='/actions/runs/7654/approvals')return state.history
   if(path==='/issues/42')return state.live
   if(path===pathForCatalog+'?ref=main')
    return {type:'file',encoding:'base64',sha:state.sha,content:Buffer.from(JSON.stringify(state.main)).toString('base64')}
  }
  state.writes.push(method+' '+path)
  if(method==='PUT'&&path===pathForCatalog){
   assert.equal(body.branch,'main')
   assert.equal(body.sha,state.sha)
   if(state.conflict){
    state.main=state.conflict
    state.sha='two'
    state.conflict=null
    throw Object.assign(Error('Conflict'),{status:409})
   }
   state.main=JSON.parse(Buffer.from(body.content,'base64').toString())
   return
  }
  if(method==='PATCH'&&path==='/issues/42'){
   assert.deepEqual(body,{state:'closed',state_reason:'completed'})
   state.live.state='closed'
   return
  }
  assert.fail(method+' '+path)
 }
 const run=mode=>approvedJob({mode,event,initial,api,runId:'7654',publicRegistry:async()=>state.site})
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
