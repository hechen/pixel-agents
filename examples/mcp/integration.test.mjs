import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {validate} from '../../sdk/src/protocol.js'

test('Real MCP client → stdio server → loopback feed', {timeout:30000},async()=>{
 const port=String(49000+Math.floor(Math.random()*12000))
 const client=new Client({name:'pixel-agents-test',version:'1.0.0'})
 const transport=new StdioClientTransport({command:process.execPath,
   args:[fileURLToPath(new URL('server.mjs',import.meta.url))],
   env:{PIXEL_PORT:port,PIXEL_REPO:'hechen/pixel-agents'}})
 const read=async()=>validate(await (await fetch('http://127.0.0.1:'+port+'/pixel-agents/v1')).json())
 const call=(name,args={})=>client.callTool({name,arguments:args})
 try{
   await client.connect(transport)
   assert.deepEqual((await client.listTools()).tools.map(t=>t.name).sort(),['clear_status','github_stats','show_status'])
   assert.equal((await read()).value,'STANDBY')
   const sent=await call('show_status',{phase:'testing',completed:8,total:12})
   assert.ok(!sent.isError,JSON.stringify(sent))
   assert.equal((await read()).progress,8/12)
   assert.ok((await call('show_status',{phase:'testing',completed:10,total:1})).isError)
   assert.equal((await read()).value,'8/12')
   await call('show_status',{phase:'review',number:42})
   assert.equal((await read()).value,'PR 42')
   if(process.env.CHECK_GITHUB==='yes'){
     const result=await call('github_stats')
     assert.equal(JSON.parse(result.content[0].text).repo,'hechen/pixel-agents')
     assert.equal((await read()).value,'PR 42')
     await call('github_stats',{display:true})
     assert.equal((await read()).frames[0].length,832)
   }
   await call('clear_status')
   assert.equal((await read()).value,'STANDBY')
 }finally{await client.close()}
})
