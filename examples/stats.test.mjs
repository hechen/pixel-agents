import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readStats, repository, statsSource} from './stats-source.mjs'
import {compact, statsScene} from '../sdk/examples/stats-face.js'
import {validate} from '../sdk/src/protocol.js'

test('Stats count only open items, with distinct search qualifiers',async()=>{
  const repo = repository('https://github.com/owner/repo/')
  assert.equal(repo,'owner/repo')
  for(const bad of ['a','a/..','a/b/c','https://evil.test/a/b','a/b?q=x','a/b#head'])assert.throws(()=>repository(bad))
  const result = await readStats(repo,async url=>{
    const {hostname,pathname,searchParams}=new URL(url)
    assert.equal(hostname,'api.github.com')
    if(pathname==='/repos/owner/repo')return Response.json({stargazers_count:12,forks_count:2,open_issues_count:8})
    assert.equal(pathname,'/search/issues')
    const query = searchParams.get('q')
    assert.match(query,/^repo:owner\/repo is:open is:(pr|issue)$/)
    return Response.json({total_count:query.endsWith(':pr')?3:5,incomplete_results:false})
  })
  assert.deepEqual(result,{stars:12,forks:2,prs:3,issues:5})
  await assert.rejects(readStats(repo,async()=>Response.json({incomplete_results:true})))
  await assert.rejects(readStats(repo,async()=>new Response(null,{status:404})))
})
test('Display polls share a single cached result',async()=>{
  let calls=0
  const get=statsSource('a/b',async()=>({calls:++calls}))
  await Promise.all([get(),get()])
  assert.equal((await get()).calls,1)
})
test('Published sample matches the renderer, including zeroes and abbreviated values',()=>{
  const dir=JSON.parse(readFileSync(new URL('../registry.json',import.meta.url)))
  const sample = dir.plugins.find(item=>item.id==='github-stats')
  assert.deepEqual(statsScene({stars:1832,forks:96,prs:18,issues:74}),sample.scene.preview)
  for(const n of [0,9,101,9999,10000,999500,1000000,1200000,1e9]){
    assert(compact(n).length<=4)
    validate({...statsScene({stars:n,forks:n,prs:n,issues:n}),version:1,expires:10},0)
  }
})
