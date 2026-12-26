import test from 'node:test'
import assert from 'node:assert/strict'
import {checkPlugin,parseRegistry,checkChanges,registryLimit} from '../src/registry.js'
const card={id:'coffee-break',author:'demo',version:1,name:'Coffee',description:'A quiet break',scene:{type:'card',label:'COFFEE',value:'5 MIN'}}
const reg=(...plugins:unknown[])=>({schema:1,plugins})
test('Only bounded scenes with unambiguous IDs and known fields are listed',()=>{
 assert.equal(checkPlugin(card),card)
 const feed={...card,scene:{type:'feed',port:43791,preview:card.scene}}
 assert.equal(checkPlugin(feed),feed)
 for(const bad of [null,{...card,version:0},{...card,author:'user/site'},{...card,id:'../escape'},
    {...card,name:'<script>'},{...card,scene:{...card.scene,version:1}},{...card,url:'https://example.com'},
    {...feed,scene:{...feed.scene,port:22}},{...feed,scene:{...feed.scene,preview:feed.scene}},
    {...card,scene:{type:'frames',frames:['0'],delay:120}}])assert.throws(()=>checkPlugin(bad))
 assert.throws(()=>parseRegistry(JSON.stringify(reg(card,card))))
 assert.throws(()=>parseRegistry(' '.repeat(registryLimit+1)))
})
test('Updates retain identity and increase the version',()=>{
 assert.throws(()=>checkChanges(reg(card),reg({...card,name:'Changed'})))
 assert.throws(()=>checkChanges(reg(card),reg({...card,author:'replacement',version:2})))
 assert.throws(()=>checkChanges(reg({...card,version:2}),reg(card)))
 assert.doesNotThrow(()=>checkChanges(reg(card),reg({...card,name:'Changed',version:2})))
})
