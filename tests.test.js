import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync,appendFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {monitor,Activity,event} from './watch.js'
import {frame,gif,agents,states} from './art/frames.js'
import {clock} from './clock.js'
test('60 valid TC002 loops',()=>{
 for(const a of ['team',...Object.keys(agents)])for(const s of Object.keys(states)){
   const data=Buffer.from(gif(a,s))
   assert.equal(data.readUInt16LE(6),52);assert.equal(data.readUInt16LE(8),16)
   assert(data.toString('base64').length<59970)
   assert.notDeepEqual(frame(a,s,0),frame(a,s,6))
 }
 assert.throws(()=>gif('codex','work','NINECHARS'))
})
test('parallel sessions, end and timeout',()=>{
 const a=new Activity()
 a.ingest('x','codex','work',10);a.ingest('y','claude','work',15)
 assert.equal(a.current(15),'team work')
 a.ingest('x','codex','done',30);assert.equal(a.current(31),'claude work')
 a.ingest('y','claude','error',40);assert.equal(a.current(50),'claude error')
 assert.equal(a.current(8040),'clock')
 a.ingest('z','codex','work',9000);assert.equal(a.current(249000),'clock')
 assert.equal(event('codex',{type:'event_msg',payload:{type:'turn_aborted'}}),'error')
})
test('real file notifications and incomplete JSONL',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pixel-'))
 const folder=join(dir,'.codex/sessions/2026/01/01')
 mkdirSync(folder,{recursive:true});mkdirSync(join(dir,'.claude/projects/a'),{recursive:true})
 const c=join(folder,'sample.jsonl'),d=join(dir,'.claude/projects/a/file.jsonl')
 const seen=[],stop=monitor(dir,v=>seen.push(v),true)
 async function expect(value){
   for(let i=0;i<45&&seen.at(-1)!==value;i++)await sleep(100)
   assert.equal(seen.at(-1),value)
 }
 try{
   await sleep(350)
   const row=v=>JSON.stringify({...v,timestamp:new Date().toISOString()})+'\n'
   const first=row({type:'event_msg',payload:{type:'task_started'}})
   appendFileSync(c,first.slice(0,5));await sleep(700);assert.equal(seen.length,0)
   appendFileSync(c,first.slice(5));await expect('codex work|work|idle')
   appendFileSync(d,row({type:'user'}));await expect('team work|work|work')
   appendFileSync(d,row({type:'assistant',message:{stop_reason:'end_turn'}}));await expect('codex work|work|done')
   appendFileSync(c,row({type:'event_msg',payload:{type:'task_complete'}}));await expect('codex done|done|done')
 }finally{stop();rmSync(dir,{recursive:true})}
})
test('identity guard and interrupted demo cleanup',async()=>{
 const config={ip:'10.0.0.2',mac:'123456789abc'}
 const apps=new Set(), posts=[]
 const fake=async(url,opts)=>{
   const {pathname,searchParams}=new URL(url),name=searchParams.get('name')
   if(pathname==='/getBase')return Response.json({mac:config.mac,appVer:'2',mcuVer:'v1'})
   if(pathname==='/api/customList')return Response.json({apps:[...apps]})
   posts.push(pathname)
   if(pathname==='/api/custom')opts.body==='{}'?apps.delete(name):apps.add(name)
   return Response.json({code:200})
 }
 await assert.rejects(clock({...config,mac:'000000000000'},fake).home(),/identity/)
 assert.equal(posts.length,0)
 const controller=new AbortController()
 await assert.rejects(clock(config,fake).demo(()=>controller.abort(),controller.signal,1))
 assert.equal(apps.size,0);assert.deepEqual(posts,['/api/custom','/api/switchDiyApp','/switchApp','/api/custom'])
})
import {catalog,parse,serialize,bytes,message,blank,pack} from './art/packs.js'
test('All marketplace designs and messages round-trip including timing',()=>{
 const items=[...catalog.map(x=>x.make()),...['still','slide','sparkle','pulse'].map(m=>message('HELLO','WORLD',8,m))]
 for(const item of items){
  assert.deepEqual(parse(serialize(item)),item)
  assert(bytes(item).length<44970)
  if(item.frames.length>1)assert(new Set(item.frames.map(x=>x.toString())).size>1)
 }
})
test('Reject damaged, oversized, unrecognized and executable packs',()=>{
 for(const input of ['{','null','{"script":"alert(0)"}',' '.repeat(65536),JSON.stringify({format:'pixel-agents-draft-1',frames:['AAA='],delay:100})])assert.throws(()=>parse(input))
 assert.throws(()=>pack([blank().fill(255)]));assert.throws(()=>pack([blank()],0));assert.throws(()=>pack(Array(49).fill(blank())))
})
import {effects,recognize,recipe} from './art/effects.js'
test('plugin recipes import only known local effects and preserve source pixels',()=>{
 for(const e of effects){
   const p=catalog[0].make(),orig=serialize(p)
   assert.equal(recognize(recipe(e)),e)
   assert.notEqual(serialize(e.apply(p)),orig);assert.equal(serialize(p),orig)
   assert(bytes(e.make()).length<44970)
 }
 assert.throws(()=>recognize('{"format":"pixel-effect-draft-1","id":"snow","script":"bad"}'))
})
import {checkList,transport} from './studio/playlist.js'
test('playlist captures independent clips and keeps clock items separate',()=>{
 const source=serialize(catalog[0].make())
 const draft={items:[{name:' Clock ',source:null},{name:'Train',source}],interval:30,quiet:{start:1320,end:420}}
 const plan=transport(draft)
 assert.deepEqual(plan.items[0],{name:'Clock',gif:null})
 assert.equal(plan.items[1].gif,Buffer.from(bytes(catalog[0].make())).toString('base64'))
 assert.equal(draft.items[0].name,' Clock ')
 assert.throws(()=>checkList({...draft,quiet:{start:0,end:0}}))
 assert.throws(()=>transport({...draft,items:[]}))
 assert.throws(()=>transport({...draft,items:Array(17).fill(draft.items[0])}))
 assert.throws(()=>transport({...draft,items:[{name:'Oops',source:'{}'}]}))
 assert.throws(()=>transport({...draft,interval:1}))
})
import {cities,local,timeFace,observation,loadWeather,value,weatherFace,renderLive,remaining} from './art/live.js'
test('World time follows DST, date offsets and fractional zones',()=>{
 const t=s=>Date.parse('2026-'+s+'Z')
 assert.equal(local('SEA',t('03-08T09:59')).time,'01:59')
 assert.equal(local('SEA',t('03-08T10:00')).time,'03:00')
 assert.equal(local('SEA',t('11-01T08:59')).time,'01:59')
 assert.equal(local('SEA',t('11-01T09:00')).time,'01:00')
 const midnight=t('01-01T00:00')
 assert.equal(local('DEL',midnight).time,'05:30')
 assert.equal(local('SHA',midnight).day-local('SEA',midnight).day,1)
 for(const c of cities){
   assert.match(local(c.id,midnight).time,/^\d\d:\d\d$/)
 }
 assert.equal(remaining(midnight,midnight),'TIME UP')
 assert.equal(remaining(midnight+90000000,midnight),'1D 01:00')
 assert.equal(remaining(midnight+1000,midnight),'00:01')
})
test('Live scenes use descriptors instead of frozen images',async()=>{
 const d={kind:'world',view:'pair',id:'SEA',other:'SHA'}
 const p=transport({items:[{name:'Time',source:null,live:d}],interval:30})
 assert.equal(p.items[0].gif,undefined)
 assert.equal(await renderLive(p.items[0].live),Buffer.from(bytes(timeFace(d))).toString('base64'))
 assert.throws(()=>transport({items:[{name:'Bad',source:null,live:{...d,id:'xx'}}],interval:30}))
})
test('Weather cache deduplicates requests, converts units and labels stale data',async()=>{
 const now=Date.now()
 const current={time:now/1000,temperature_2m:0,relative_humidity_2m:87,weather_code:71,is_day:0,wind_speed_10m:16}
 let count=0
 const fixture=async url=>{count++;assert(url.startsWith('https://api.open-meteo.com/'));return Response.json({current})}
 const [a,b]=await Promise.all([loadWeather('SEA',false,fixture),loadWeather('SEA',false,fixture)])
 assert.equal(count,1);assert.equal(a,b);assert.equal(a.condition,'Snow')
 assert.throws(()=>observation({current:{...current,time:0}},now))
 const d={kind:'weather',id:'SEA',unit:'F',view:'temp'}
 assert.equal(value(d,a),'32°F')
 assert.equal(value({...d,view:'wind'},a),'10 MPH')
 assert.equal(value({...d,unit:'C'},a),'0°C')
 assert.equal(value({...d,view:'humidity'},a),'87%')
 const off=await loadWeather('TYO',false,async()=>{throw Error()})
 assert.equal(value(d,off),'OFFLINE')
 for(const code of [0,1,3,45,51,61,71,95]){
  const r=observation({current:{...current,weather_code:code}},now)
  const f=weatherFace(d,r),old=weatherFace(d,{...r,stale:true})
  assert.notDeepEqual(f.frames[0],old.frames[0])
  assert(bytes(f).length<44970)
 }
})

import {pluginSpec,pluginFace,focusAt,changeTimer,defaultTimer,readPlugin,packetScene} from './art/plugins.js'
test('Timer crosses breaks, preserves pauses, handles sleep and ends without a final break',()=>{
 const t=changeTimer({...defaultTimer(),work:1,rest:1,rounds:2},'start',1000)
 assert.equal(focusAt(t,1000).label,'01:00')
 assert.equal(focusAt(t,61000).phase,'BREAK')
 assert.equal(focusAt(t,121000).round,2)
 assert.equal(focusAt(t,181000).phase,'DONE')
 const paused=changeTimer(t,'pause',11000)
 assert.equal(focusAt(paused,800000).label,'00:50')
 const next=changeTimer(paused,'skip',800000)
 assert.equal(focusAt(next,900000).phase,'BREAK')
 assert.equal(focusAt(changeTimer(next,'start',910000),970000).round,2)
 assert.equal(focusAt(changeTimer(t,'reset'),1e12).label,'01:00')
 const scene=pluginFace({plugin:'focus'},null,1000,t,true)
 assert.equal(scene.frames.length,15)
 assert.equal(scene.delay,1000)
 assert.notDeepEqual(scene.frames[0],scene.frames[1])
 assert.equal(pluginFace({plugin:'focus'},null,190000,t,true).frames.length,1)
})
test('Full width weather with single, double and three digit readings',()=>{
 for(const temp of [-15,-1,0,4,23,42])for(const unit of ['C','F'])for(const view of ['temp','humidity','wind']){
   const d={kind:'weather',id:'SEA',view,unit}
   const p=weatherFace(d,{at:1,temp,humidity:100,wind:123,condition:'Cloudy'})
   const f=p.frames[0]
   assert(f.some((c,i)=>i%52<16&&c===5))
   assert(f.some((c,i)=>i%52>=47&&c))
   assert(f.some((c,i)=>i%52>31&&c===1))
   if(view==='temp')assert(f.some((c,i)=>i%52>=16&&i%52<=30&&c===14))
   assert(bytes(p).length<44970)
 }
})
test('Plugin descriptors and frames survive transport without embedding source data',async()=>{
 for(const [plugin,data] of Object.entries({
   music:{state:'playing',title:'My example',artist:'Artist',progress:.45},
   calendar:{start:180000,end:250000,title:'Private title'},
   system:{cpu:100,ram:100,disk:100},actions:{number:12345,state:'success'},
   feed:{version:1,type:'frames',frames:['f'.repeat(832)],delay:120,expires:20000}
 })){
   const d=pluginSpec({plugin,port:43791,repo:'a/b',titles:false})
   const item=transport({items:[{name:'demo',live:d}],interval:30}).items[0]
   assert.deepEqual(JSON.parse(item.live),d)
   const p=pluginFace(d,data,12000)
   assert(bytes(p).length>50)
   if(data.title)assert.deepEqual(p,pluginFace(d,{...data,title:'another',artist:'other'},12000))
 }
 assert.throws(()=>pluginSpec({plugin:'feed',port:'foo'}))
 assert.throws(()=>pluginSpec({plugin:'actions',repo:'bad/name?query'}))
 assert.throws(()=>pluginSpec({plugin:'actions',repo:'a/b',workflow:['a.yml']}))
 assert.throws(()=>packetScene({version:1,type:'card',label:'old',value:'text',expires:500},501))
})
test('Plugin bridge coalesces polls and treats malformed feeds as offline',async()=>{
 let count=0
 const bridge={async postMessage(body){
   count++
   assert.deepEqual(body,{action:'source',source:'feed',kind:'plugin',plugin:'feed',ask:'no',port:'45432'})
   return '{"version":1,"type":"script"}'
 }}
 const d={kind:'plugin',plugin:'feed',port:45432,ask:'yes',action:'load'}
 const [a,b]=await Promise.all([readPlugin(d,bridge),readPlugin(d,bridge)])
 assert.equal(a.problem,'FEED OFFLINE')
 assert.equal(a,b)
 assert.equal(count,1)
})

import {library,downloadRegistry,contentsURL} from './studio/community.js'
import {registryLimit,registryURL} from './sdk/src/registry.js'
const entry={id:'clock-card',author:'demo',version:1,name:'Clock',description:'Card',scene:{type:'card',label:'TEAM',value:'READY'}}
const directory=(...plugins)=>({schema:1,plugins})
test('Community installs survive a restart, stay pinned, update explicitly and work offline',()=>{
 const data=new Map()
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 const a=library(storage)
 a.refresh(directory(entry))
 a.install(entry.id)
 const b=library(storage)
 b.refresh(directory({...entry,version:2,name:'New'}))
 assert.equal(b.installed[0].version,1)
 assert.throws(()=>b.refresh(directory(entry)))
 assert.equal(b.listings[0].version,2)
 b.install(entry.id)
 b.refresh(directory())
 assert.equal(library(storage).installed[0].name,'New')
 assert.throws(()=>b.install(entry.id))
 b.remove(entry.id)
 assert.equal(library(storage).installed.length,0)
})
test('Registry fetch is limited to the catalog and rejects oversized or unsupported responses',async()=>{
 const fetched=await downloadRegistry(async(url,init)=>{
   assert.equal(url,contentsURL)
   assert.equal(init.headers.Accept,'application/vnd.github.raw+json')
   assert.equal(init.redirect,'error')
   assert.equal(init.credentials,'omit')
   return Response.json(directory(entry))
 })
 assert.deepEqual(fetched,directory(entry))
 await downloadRegistry(async url=>{assert.equal(url,registryURL);return Response.json(directory(entry))},true)
 for(const body of [' '.repeat(registryLimit+1),'<html>error</html>',JSON.stringify(directory({...entry,script:'code'}))]){
   await assert.rejects(downloadRegistry(async()=>new Response(body)))
 }
 await assert.rejects(downloadRegistry(async()=>new Response('',{status:404})))
})
test('An invalid refresh or storage failure preserves the last working version',()=>{
 const data=new Map()
 let fail=false
 const a=library({getItem:k=>data.get(k),setItem:(k,v)=>{if(fail)throw Error('quota');data.set(k,v)}})
 a.refresh(directory(entry))
 a.install(entry.id)
 assert.throws(()=>a.refresh(directory({...entry,script:'code'})))
 assert.equal(a.listings[0].version,1)
 a.refresh(directory({...entry,version:2}))
 fail=true
 assert.throws(()=>a.install(entry.id))
 assert.throws(()=>a.remove(entry.id))
 assert.equal(a.installed[0].version,1)
})

import {isStats} from './studio/community.js'
import {sampleKey} from './art/plugins.js'
import {compact,statsScene} from './sdk/examples/stats-face.js'
test('GitHub Stats marketplace entry and playlist settings',()=>{
 const item={id:'github-stats',author:'hechen',scene:{type:'feed',port:43794}}
 assert.equal(isStats(item),true)
 assert.equal(isStats({...item,author:'someone'}),false)
 assert.equal(isStats({...item,scene:{type:'feed',port:43791}}),false)
 const d=pluginSpec({plugin:'stats',repo:' https://github.com/owner/Example.js/ ',cli:true,view:'rotate'})
 assert.equal(d.repo,'owner/Example.js')
 assert.equal(d.cli,true)
 for(const repo of ['x','a/b?secret','evil.test/o/r','https://github.com/a/b/issues','a/..','//x/y','http://github.com/a/b'])assert.throws(()=>pluginSpec({...d,repo}))
 const plan=transport({items:[{name:'Stats',live:d}],interval:60})
 assert.deepEqual(JSON.parse(plan.items[0].live),d)
 assert.equal(sampleKey(d),sampleKey({...d,view:'stars'}))
 assert.notEqual(sampleKey(d),sampleKey({...d,cli:false}))
})
test('Stats display fits common counts and preserves all four metrics',()=>{
 const data={stars:123456,forks:1234,prs:0,issues:2300000}
 const d={plugin:'stats',repo:'o/name'}
 for(const view of ['all','rotate','stars','forks','prs','issues']){
   const clip=pluginFace({...d,view},data)
   assert.equal(clip.frames.length,view==='rotate'?8:1)
   assert(bytes(clip).length<44970)
 }
 const p=pluginFace(d,data)
 assert.deepEqual(p.frames[0],packetScene({...statsScene(data),version:1,expires:1000},0).frames[0])
 for(const key of Object.keys(data))assert.notDeepEqual(pluginFace(d,{...data,[key]:99}).frames[0],p.frames[0])
 for(const value of [0,5,12,1000,9999,10000,999501,1234567,1000000000]){
   assert(compact(value).length<=4)
   assert.equal(statsScene({...data,stars:value}).frames[0].length,832)
 }
 assert.throws(()=>statsScene({...data,prs:-1}))
})
test('Stats cache shares one read between display modes and separates repo and CLI',async()=>{
 const d={plugin:'stats',repo:'octo-org/example',view:'all'}
 let calls=0
 const bridge={async postMessage(msg){
   calls++
   assert.equal(msg.source,'stats')
   assert.equal(msg.ask,'no')
   return JSON.stringify({stars:2,forks:0,prs:1,issues:0})
 }}
 await readPlugin(d,bridge)
 await readPlugin({...d,view:'rotate'},bridge)
 assert.equal(calls,1)
 await readPlugin({...d,repo:'octo-org/other'},bridge)
 await readPlugin({...d,cli:true},bridge)
 assert.equal(calls,3)
 const fail=await readPlugin({...d,repo:'octo-org/missing'},{postMessage:async()=>'{}'})
 assert.equal(fail.problem,'UNAVAILABLE')
})
import {statsSummary} from './studio/plugins.js'
test('GitHub Stats uses singular and plural labels in previews',()=>{
 assert.equal(statsSummary({stars:1,forks:0,prs:1,issues:2}),'1 star  ·  0 forks  ·  1 open PR  ·  2 open issues')
})

import {office,residents} from './art/office.js'
import {checkSheet} from './sdk/src/office.js'
test('a busy desk keeps working while the other celebrates, fails and rests',()=>{
 const a=new Activity()
 a.ingest('c','codex','work',0)
 a.ingest('d','claude','work',1)
 assert.equal(a.current(2,true),'team work|work|work')
 a.ingest('c','codex','done',3)
 assert.equal(a.current(4,true),'claude work|done|work')
 a.ingest('e','claude','error',5)
 assert.equal(a.current(6,true),'claude work|done|work')
 a.ingest('d','claude','error',7)
 assert.equal(a.current(8,true),'claude error|done|error')
 assert.equal(a.current(8004,true),'claude error|idle|error')
 assert.equal(a.current(8007,true),'clock|idle|idle')
})
test('office renders every paired state within the device limit',()=>{
 const unique=new Set()
 residents.forEach(p=>checkSheet(p.scene))
 const states=['idle','work','done','error']
 for(const a of states)for(const b of states){
   const clip=office(null,null,a,b)
   assert.equal(clip.frames.length,32)
   const encoded=bytes(clip)
   assert(encoded.length<44970)
   unique.add(Buffer.from(encoded).toString('base64'))
 }
 assert.equal(unique.size,16)
 assert.throws(()=>office(null,null,'other','idle'))
})
test('reconcile newly appended Codex activity if notifications are dropped',async()=>{
 const home=mkdtempSync(join(tmpdir(),'pixel-drop-'))
 const now=new Date()
 const folder=join(home,'.codex/sessions',String(now.getFullYear()),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0'))
 mkdirSync(folder,{recursive:true})
 const file=join(folder,'session.jsonl')
 const seen=[],stop=monitor(home,value=>seen.push(value),true,()=>({close(){}}))
 try{
   await sleep(50)
   appendFileSync(file,JSON.stringify({type:'event_msg',payload:{type:'task_started'},timestamp:new Date().toISOString()})+'\n')
   for(let i=0;i<80&&!seen.length;i++)await sleep(100)
   assert.deepEqual(seen,['codex work|work|idle'])
 }finally{stop();rmSync(home,{recursive:true})}
})

import {activityOf} from './watch.js'
import {sessionFace,defaultMember,cleanName,crew} from './art/sessions.js'
test('session snapshots separate concurrent providers and never forward raw tools or paths',()=>{
 const tracker=new Activity()
 const call={type:'response_item',payload:{type:'function_call',name:'exec_command',arguments:JSON.stringify({cmd:'swift test --filter privateTest'})}}
 const use={type:'assistant',message:{content:[{type:'tool_use',name:'Edit',input:{file_path:'private/path.ts'}}]}}
 assert.equal(activityOf('codex',call),'testing')
 assert.equal(activityOf('claude',use),'editing')
 use.message.content[0].name='mcp__private_tool'
 assert.equal(activityOf('claude',use),'tools')
 const read=t=>JSON.parse(tracker.current(t,'sessions')).sessions.filter(s=>s.state!=='idle')
 for(const [i,provider] of ['codex','codex','claude','claude'].entries())
   tracker.ingest('/private/path/'+i,provider,'work',10,['editing','testing','building','tools'][i])
 const first=read(11)
 assert.deepEqual(first.map(s=>s.slot),[1,2,1,2])
 assert.equal(new Set(first.map(s=>s.id)).size,4)
 assert(!JSON.stringify(first).includes('private'))
 tracker.ingest('/private/path/0','codex','done',20)
 assert.equal(read(21)[0].activity,'done')
 assert.equal(read(8021).length,3)
 tracker.ingest('/private/path/0','codex','work',9000,'reading')
 assert.equal(read(9001).at(-1).id,first[0].id)
 assert.equal(read(9001).at(-1).slot,1)
 assert.equal(read(70000)[0].activity,'testing')
 assert.equal(read(70000).at(-1).activity,'waiting')
 assert.equal(read(260000).length,2)
 assert.equal(read(540010).length,0)
 assert.equal(JSON.parse(tracker.current(540010,'sessions')).sessions.length,4)
 assert.equal(JSON.parse(tracker.current(620000,'sessions')).sessions.length,0)
 assert.equal(event('claude',{type:'user',isMeta:true}),undefined)
 assert.equal(event('claude',{type:'assistant',message:{stop_reason:'max_tokens'}}),'done')
})
test('each session renders its own 52 × 16 activity page',()=>{
 const s={agent:'codex',slot:2,activity:'building',state:'work'}
 assert.equal(cleanName('my/desk123456'),'MYDESK12')
 const shots=crew.map(m=>sessionFace(s,m,'',1,4))
 assert.equal(new Set(shots.map(p=>bytes(p).toString())).size,crew.length)
 for(const [state,activity] of [['work','waiting'],['work','terminal'],['done','done'],['error','error']]){
   const p=sessionFace({...s,state,activity},defaultMember(s),'DESK TWO',1,4)
   assert.equal(p.frames.length,32)
   assert(bytes(p).length<44970)
   assert.equal(p.frames[0].length,832)
 }
})

import {manifest} from './site/creator.js'
const authoring={name:'Night Read',author:'reader',description:'Read a chapter.',label:'BOOK',value:'ONE CHAPTER',accent:'green'}
test('website exports standalone cards and local feed previews',()=>{
 const card=manifest({...authoring,type:'card'},null,[])
 assert.equal(card.id,'night-read')
 const feed=manifest({...authoring,type:'feed',port:'43791'},null,[])
 assert.deepEqual(feed.scene,{type:'feed',port:43791,preview:card.scene})
 assert.throws(()=>manifest({...authoring,type:'card'},null,[card]))
 assert.throws(()=>manifest({...authoring,type:'feed',port:'443'},null,[]))
 assert.throws(()=>manifest({...authoring,type:'card',label:'too long for a tiny display'},null,[]))
})
test('website converts editor art to validated animation and four-pose listings',()=>{
 const pixels=blank()
 pixels[0]=8
 const make=type=>manifest({...authoring,type},serialize(pack([pixels])),[])
 assert.equal(make('frames').scene.frames[0][0],'8')
 assert.throws(()=>make('character'))
 for(const x of [13,26,39])pixels[x]=1
 assert.equal(make('character').id,'office-night-read')
 pixels[13*52]=1
 assert.throws(()=>make('character'))
 pixels[1]=16
 assert.throws(()=>make('frames'))
})

import {prepareSubmission,readSubmission,decodePreview} from './site/submission.js'
import {readFileSync} from 'node:fs'
const registry=JSON.parse(readFileSync('registry.json','utf8')).plugins
const issueFor=(body,login)=>({state:'open',user:{login},body})
test('prepares a GitHub issue and round-trips the listing and verified identity',async()=>{
 for(const p of registry){
  const {url,body,prefilled}=await prepareSubmission(p,[],'https://github.com/example/feed','Read the local clock. No network calls.')
  const link=new URL(url)
  assert.equal(link.origin+link.pathname,'https://github.com/hechen/pixel-desk/issues/new')
  assert.ok(url.length<=5200)
  if(prefilled)assert.equal(link.searchParams.get('body'),body)
  const result=await readSubmission(issueFor(body.replaceAll('\n','\r\n'),p.author.toUpperCase()),[])
  assert.deepEqual(result.plugin,p)
  assert.deepEqual(result.catalog.plugins,[p])
 }
})
test('rejects stale, edited or unauthorized submissions and missing feed details',async()=>{
 const p=manifest({...authoring,type:'card'},null,[])
 const {body}=await prepareSubmission(p,[])
 const issue=issueFor(body,p.author)
 await assert.rejects(readSubmission({...issue,user:{login:'someone-else'}},[]),/author/)
 await assert.rejects(readSubmission({...issue,state:'closed'},[]))
 await assert.rejects(readSubmission({...issue,pull_request:{}},[]))
 await assert.rejects(readSubmission(issueFor(body.replace(p.name,'Other'),p.author),[]))
 await assert.rejects(readSubmission(issueFor(body.split('I have permission')[0],p.author),[]))
 await assert.rejects(readSubmission(issue,[p]))
 const update={...p,version:2}
 assert.equal((await readSubmission(issueFor((await prepareSubmission(update,[p])).body,p.author),[p])).plugin.version,2)
 const feed=manifest({...authoring,type:'feed',port:'43791'},null,[])
 await assert.rejects(prepareSubmission(feed,[]))
 await assert.rejects(prepareSubmission(feed,[],'https://example.com/?token=private','setup'))
 await assert.rejects(prepareSubmission(feed,[],'https://example.com/feed',''))
 await assert.rejects(decodePreview('not:a:preview'))
})
test('large artwork keeps every pixel in the copy fallback',async()=>{
 let seed=7
 const frames=Array.from({length:32},()=>Array.from({length:832},()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return (seed>>>28).toString(16)
 }).join(''))
 const p={...manifest({...authoring,type:'card'},null,[]),scene:{type:'frames',frames,delay:120}}
 const draft=await prepareSubmission(p,[])
 assert.equal(draft.prefilled,false)
 assert.equal(new URL(draft.url).searchParams.has('body'),false)
 assert.deepEqual((await readSubmission(issueFor(draft.body,p.author),[])).plugin,p)
})

test('Mac project metadata never changes rendered or exported session frames',()=>{
 const session={agent:'codex',slot:4,state:'work',activity:'thinking'}
 const named={...session,project:'Private project',canOpen:true}
 for(const name of ['','DESK']){
  assert.deepEqual(sessionFace(named,crew[0],name,0,1),sessionFace(session,crew[0],name,0,1))
 }
})

import {destinations,matches} from './studio/navigation.js'
import {dayProgress} from './art/live.js'
import {plugins as sourceNames} from './art/plugins.js'
test('Sidebar and quick switcher share one entry for every source',()=>{
 const ids=destinations.map(item=>item.id)
 assert.equal(new Set(ids).size,ids.length)
 for(const key of Object.keys(sourceNames))assert.ok(ids.includes(key))
 const search=q=>destinations.filter(item=>matches(item,q)).map(item=>item.id)
 assert.deepEqual(search('  dAy   pro '),['feed'])
 assert.deepEqual(search('claude'),['agents'])
 assert.deepEqual(search('stats github'),['stats'])
 assert.deepEqual(search('nothing like this'),[])
 assert.equal(matches({id:'installed/a',name:'Night Signal',author:'pixelart'},'pixelart night'),true)
})
test('Built-in day progress uses local minutes and survives playlist transport without a port',async()=>{
 const at=(h,m)=>dayProgress(new Date(2026,0,2,h,m)).frames[0].slice(15*52)
 assert.equal(at(0,0).filter(v=>v===20).length,0)
 assert.equal(at(12,0).filter(v=>v===20).length,26)
 assert.equal(at(23,59).filter(v=>v===20).length,52)
 const list=transport({items:[{name:'Day Progress',live:{kind:'day',port:43791}}],interval:30})
 assert.deepEqual(JSON.parse(list.items[0].live),{kind:'day'})
 const bytes=Buffer.from(await renderLive(list.items[0].live),'base64')
 assert.equal(bytes.readUInt16LE(6),52)
 assert.equal(bytes.readUInt16LE(8),16)
})

test('Night display uses a dark frame or a moving low-light GIF within the clock limit',async()=>{
 const {nightScene}=await import('./art/night.js')
 const {bytes}=await import('./art/packs.js')
 const black=nightScene('black'),drift=nightScene('drift')
 assert.ok(black.frames[0].every(v=>v===0))
 assert.equal(drift.frames.length,48)
 for(const p of [black,drift])assert.ok(bytes(p).length<44970)
 for(const f of drift.frames)assert.equal(f.filter(Boolean).length,5)
 for(let i=0;i<832;i++)assert.ok(drift.frames.some(f=>f[i]===0))
 assert.throws(()=>nightScene('unknown'))
})

import {stages,stageFor} from './art/session-motion.js'
import {stageClip} from './art/sessions.js'
import {encodeStage,decodeStage} from './studio/stage-library.js'

test('each session stage moves and reads differently before any labels are added',()=>{
 assert.equal(stages.length,16)
 for(const member of [crew[0],crew[1],{...crew[0],id:'office-test'}]){
   const loops=new Set()
   for(const activity of stages){
     const state=['done','error','idle'].includes(activity)?activity:'work'
     assert.equal(stageFor({state,activity}),activity)
     const art=stageClip(member,activity)
     assert(art.frames.some(f=>f.some((v,i)=>v!==art.frames[0][i])),activity)
     assert(art.frames.every(f=>f.every((v,i)=>i%52<20||v===0)))
     loops.add(Buffer.from(bytes(art)).toString('base64'))
     const output=sessionFace({agent:'claude',slot:4,state,activity},member,'',15,16)
     assert(bytes(output).length<=44970)
   }
   assert.equal(loops.size,stages.length)
 }
 assert.equal(stageFor({state:'work',activity:'private data'}),'working')
 assert.equal(stageFor({state:'done',activity:'tools'}),'done')
})
test('stage overrides persist only art and timing, leaving labels and rotation live',()=>{
 const art=pack(Array.from({length:48},(_,i)=>blank().fill(i%24)),230)
 const saved=encodeStage(art),loaded=decodeStage(saved)
 assert.equal(loaded.delay,230)
 assert.equal(loaded.frames.length,48)
 assert.equal(encodeStage(loaded),saved)
 const s={agent:'claude',slot:2,state:'work',activity:'thinking'}
 const custom=sessionFace(s,crew[1],'NOVA',3,5,loaded)
 const expected=sessionFace(s,crew[1],'NOVA',3,5)
 assert.equal(custom.delay,230)
 for(const [n,frame] of custom.frames.entries()){
   assert(frame.every((v,i)=>v===(i%52<20?n%24:expected.frames[0][i])))
   assert(loaded.frames[n].every((v,i)=>v===(i%52<20?n%24:0)))
 }
 assert(bytes(custom).length<=44970)
 assert.throws(()=>decodeStage(JSON.stringify({delay:120,pixels:'AAA='})))
 assert.throws(()=>decodeStage(JSON.stringify({delay:120,pixels:btoa('x'.repeat(320))})))
 assert.throws(()=>decodeStage(JSON.stringify({delay:0,pixels:JSON.parse(saved).pixels})))
})

import {checkStage,stageScene,stageArt} from './sdk/src/stages.js'
import {stagePreview} from './art/market-stage.js'
import {encodeData,decodeData} from './site/submission.js'
import {parseRegistry,checkChanges} from './sdk/src/registry.js'

const stageCatalog=(...plugins)=>({schema:2,plugins})
const hop={...entry,id:'stage-hop',scene:{type:'stage',stage:'done',delay:120,frames:['n'.repeat(320)]}}
test('48 frames with every swatch survive sharing, review, installation and clock rendering',async()=>{
 let seed=1
 const frames=Array.from({length:48},()=>{
  const f=blank()
  for(let y=0;y<16;y++)for(let x=0;x<20;x++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   f[y*52+x]=(seed>>>16)%24
  }
  return f
 })
 const clip=pack(frames,1500)
 const scene=stageScene('testing',{...clip,project:'private',nickname:'private'})
 const code=await encodeData(scene)
 assert.ok(code.length<=24000)
 assert.deepEqual(stageArt(await decodeData(code)),clip)
 assert.equal(new Set(scene.frames.join('')).size,24)
 assert.ok(bytes(stagePreview(scene)).length<=44970)
 const p=manifest({...authoring,type:'stage',stage:'testing'},serialize(clip),registry)
 assert.deepEqual(p.scene,scene)
 const draft=await prepareSubmission(p,registry)
 assert.equal(draft.prefilled,false)
 assert.ok(!draft.body.includes('private'))
 const result=await readSubmission(issueFor(draft.body,p.author),registry)
 assert.deepEqual(result.catalog,stageCatalog(p))
 await assert.rejects(readSubmission(issueFor(draft.body,'someone-else'),registry),/author/)
 const store=library({getItem(){},setItem(){}},2)
 store.refresh(result.catalog)
 store.install(p.id)
 assert.deepEqual(stageArt(store.installed[0].scene),clip)
 frames[0][20]=17
 assert.deepEqual(stageScene('testing',clip),scene)
 assert.throws(()=>manifest({...authoring,type:'stage',stage:'testing'},serialize(clip),registry),/32 columns/)
})
test('stage validation rejects invalid activity, dimensions, palette, timing and unrelated fields',()=>{
 for(const stage of stages)checkStage({...hop.scene,stage})
 for(const change of [{stage:'unknown'},{delay:55},{delay:155},{delay:1510},{frames:[]},
  {frames:['0'.repeat(320)]},{frames:['1'.repeat(319)]},{frames:['1'.repeat(321)]},
  {frames:['o'.repeat(320)]},{frames:Array(49).fill(hop.scene.frames[0])},{nickname:'private'}]){
  assert.throws(()=>checkStage({...hop.scene,...change}))
 }
 const invalid=blank();invalid[0]=24
 assert.throws(()=>stageScene('tools',pack([blank()],120)))
 assert.throws(()=>stageScene('tools',{frames:[invalid],delay:120}))
 assert.throws(()=>parseRegistry(JSON.stringify(stageCatalog(entry)),2))
 assert.throws(()=>parseRegistry(JSON.stringify(directory(hop))))
 assert.throws(()=>parseRegistry(JSON.stringify(stageCatalog({...hop,id:'ordinary'})),2))
 const drift={...hop,version:2,scene:{...hop.scene,stage:'tools'}}
 assert.throws(()=>checkChanges(stageCatalog(hop),stageCatalog(drift)),/Stage changed/)
})
test('stage downloads, version pins and removals are isolated from v1 and use trusted catalog URLs',async()=>{
 const raw=readFileSync('registry-v2.json','utf8')
 for(const fallback of [false,true]){
  const loaded=await downloadRegistry(async url=>{
   assert.equal(url,(fallback?registryURL:contentsURL).replace('registry.json','registry-v2.json'))
   return new Response(raw)
  },fallback,2)
  for(const p of loaded.plugins)assert.ok(bytes(stagePreview(p.scene)).length)
 }
 const data=new Map()
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 const v1=library(storage),v2=library(storage,2,stageCatalog(hop))
 v1.refresh(directory(entry));v1.install(entry.id)
 v2.install(hop.id)
 v2.refresh(stageCatalog({...hop,version:2}))
 assert.equal(library(storage,2).installed[0].version,1)
 v2.install(hop.id)
 assert.equal(library(storage,2).installed[0].version,2)
 v2.refresh(stageCatalog())
 assert.equal(library(storage,2,stageCatalog(hop)).listings.length,0)
 v2.refresh(stageCatalog({...hop,version:3,scene:{...hop.scene,stage:'thinking'}}))
 assert.throws(()=>v2.install(hop.id),/Stage changed/)
 assert.equal(library(storage,2).installed[0].version,2)
 v2.remove(hop.id)
 assert.deepEqual(library(storage,2).installed,[])
 assert.deepEqual(library(storage).installed,[entry])
})
