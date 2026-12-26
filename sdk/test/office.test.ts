import test from 'node:test'
import assert from 'node:assert/strict'
import {character,checkSheet,isCharacter} from '../src/office.js'
import {checkPlugin} from '../src/registry.js'
test('A four-pose character is also a v1 animation',()=>{
 const scene=character(8,120,(_,t,dot)=>dot(0,t,12))
 assert.equal(scene.frames[3].slice(156,208),'c000000000000'.repeat(4))
 const p=checkPlugin({id:'office-pip',author:'studio',name:'Pip',description:'Bot',version:1,scene})
 assert(isCharacter(p))
 assert(!isCharacter({...p,id:'pip'}))
 assert.throws(()=>character(1,120,(_,t,dot)=>dot(13,t,1)))
 assert.throws(()=>character(1,120,()=>{}))
 assert.throws(()=>checkSheet({...scene,frames:[scene.frames[0].slice(0,-1)+'f']}))
})
