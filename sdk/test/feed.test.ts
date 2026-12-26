import test from 'node:test'
import assert from 'node:assert/strict'
import {packet,validate,frame} from '../src/index.ts'
test('Cards and indexed animations',()=>{
 const c=packet({type:'card',label:'Build',value:'Passed',accent:'green',progress:1})
 assert.equal(validate(c),c)
 assert.throws(()=>validate({...c,progress:3}))
 assert.throws(()=>validate({...c,url:'https://example.org'}))
 assert.throws(()=>validate(c,c.expires+1))
 assert.throws(()=>validate({...c,label:'abcdefghijklmn'}))
 const f=frame((x,y)=>(x+y)%16)
 assert.equal(f.length,832)
 assert.equal(packet({type:'frames',frames:[f],delay:120}).version,1)
 assert.throws(()=>packet({type:'frames',frames:['f'],delay:120}))
 assert.throws(()=>frame(()=>16))
})

import {serve,endpoint} from '../src/index.ts'
import {once} from 'node:events'
test('Local server accepts only the expected feed path, host and client',async()=>{
 const port=48000+Math.floor(Math.random()*15000)
 const server=serve(()=>({type:'card',label:'LOCAL',value:'READY'}),port)
 try{
   await once(server,'listening')
   const url='http://127.0.0.1:'+port+endpoint
   const response=await fetch(url)
   assert.equal(response.status,200)
   assert.equal((await fetch('http://127.0.0.1:'+port+'/pixel-agents/v1')).status,200)
   assert.equal(validate(await response.json()).value,'READY')
   assert.equal((await fetch(url+'?x=2')).status,404)
   assert.equal((await fetch(url,{method:'POST'})).status,404)
   assert.equal((await fetch(url,{headers:{origin:'https://example.org'}})).status,404)
 }finally{server.close()}
})
