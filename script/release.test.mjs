import test from 'node:test'
import assert from 'node:assert/strict'
import {release} from './release.mjs'

function rehearsal({badCheck,merged=true,branch='release/v1.0.0',tag=false}={}){
 const writes=[]
 const remote='git@github.com:hechen/pixel-desk.git'
 function command(tool,cmd,...args){
  if(tool==='gh'){
   if(cmd==='pr'){writes.push([cmd,...args]);return 'PR created'}
   assert.equal(cmd,'api')
   const path=args[0]
   if(path.endsWith('/git/ref/heads/main'))return JSON.stringify({object:{sha:merged?'head':'base'}})
   if(path.endsWith('/pulls/15'))return JSON.stringify({merged,merge_commit_sha:'head',base:{ref:'main'},
    head:{ref:branch,repo:{full_name:'hechen/pixel-desk'}}})
   assert.match(path,/workflows\/(registry|mac)\.yml\/runs\?branch=main&event=push&head_sha=head/)
   return JSON.stringify({workflow_runs:[{head_sha:'head',status:'completed',
    conclusion:badCheck&&path.includes(badCheck)?'failure':'success'}]})
  }
  assert.equal(tool,'git')
  switch(cmd){
   case 'branch':return branch
   case 'remote':return remote
   case 'status':case 'merge-base':return ''
   case 'rev-parse':return 'head'
   case 'ls-remote':return tag?'old tag':''
   case 'push':writes.push([cmd,...args]);return ''
   case 'show':{
    const current=args[0].startsWith('head:')
    if(args[0].endsWith('.sh'))return '<key>CFBundleVersion</key><string>'+(current?19:18)+'</string>'
    return JSON.stringify({version:current?'1.0.0':'0.9.9',packages:{'':{version:'1.0.0'}}})
   }
   default:assert.fail(cmd)
  }
 }
 return {writes,run:mode=>release(mode,mode==='pr'?undefined:'15',command)}
}

test('release preparation only pushes a release branch and opens its main PR',()=>{
 const {run,writes}=rehearsal({merged:false})
 run('pr')
 assert.equal(writes[0][2],'head:refs/heads/release/v1.0.0')
 assert.deepEqual(writes[1].slice(0,8),['pr','create','--repo','hechen/pixel-desk','--base','main','--head','release/v1.0.0'])
 assert.throws(()=>rehearsal({branch:'main'}).run('pr'),/Prepare/)
})

test('verification is read-only and tagging only pushes the checked merge SHA',()=>{
 const {run,writes}=rehearsal()
 run('verify')
 assert.deepEqual(writes,[])
 run('tag')
 assert.deepEqual(writes,[['push','git@github.com:hechen/pixel-desk.git','head:refs/tags/v1.0.0']])
})

test('no tag for unmerged changes, wrong PR, existing tag or either failing workflow',()=>{
 for(const options of [{merged:false},{branch:'other'},{tag:true},{badCheck:'mac.yml'},{badCheck:'registry.yml'}]){
  const {run,writes}=rehearsal(options)
  assert.throws(()=>run('tag'),/Check out|already exists|Wait for/)
  assert.deepEqual(writes,[])
 }
})
