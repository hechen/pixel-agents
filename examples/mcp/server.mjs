// Local stdio MCP example. The only HTTP listener serves the read-only pixel feed.
import {McpServer} from '@modelcontextprotocol/server'
import {StdioServerTransport} from '@modelcontextprotocol/server/stdio'
import {once} from 'node:events'
import {z} from 'zod'
import {serve} from '../../sdk/src/index.ts'
import {statsSource} from '../stats-source.mjs'
import {statsScene} from '../../sdk/examples/stats-face.js'

const server = new McpServer({name:'pixel-agents',version:'0.1.0'})
const repo = process.env.PIXEL_REPO || 'hechen/pixel-agents'
const port = Number(process.env.PIXEL_PORT || 43795)
const stats = statsSource(repo)
const reply = text => ({content:[{type:'text', text}]})
const idle = {type:'card',label:'AGENT',value:'STANDBY',accent:'cyan'}
let current = idle, until = 0
const feed = serve(()=> Date.now() < until ? current : idle,port)
await once(feed,'listening')

const accents = {building:'cyan',testing:'violet',review:'gold',waiting:'gold',deploying:'pink',done:'green',failed:'red'}
server.registerTool('show_status',{
  description:'Set a short public desk display. Use verified progress only. For review, number is the PR number.',
  inputSchema:z.strictObject({
    phase:z.enum(Object.keys(accents)),
    completed:z.number().int().min(0).max(9999).optional(),
    total:z.number().int().min(1).max(9999).optional(),
    number:z.number().int().min(1).max(999999999).optional(),
    seconds:z.number().int().min(15).max(600).default(90)
  })
}, async ({phase,completed,total,number,seconds})=>{
  if ((completed===undefined)!==(total===undefined) || completed>total ||
      (number!==undefined && (phase!=='review'||total!==undefined))) {
    return {...reply('Provide valid progress or a PR number for review.'),isError:true}
  }
  current = {type:'card',label:phase.toUpperCase(),accent:accents[phase],
    value:number!==undefined?'PR '+number:total!==undefined?completed+'/'+total:'AGENT',
    ...(total===undefined?{}:{progress:completed/total})}
  until=Date.now()+seconds*1000
  return reply('Local feed updated for '+seconds+' seconds.')
})
server.registerTool('github_stats',{
  description:'Read stars, forks, open PRs and open issues for the configured public GitHub repository. Optionally display them for five minutes.',
  inputSchema:z.strictObject({display:z.boolean().default(false)})
},async({display})=>{
  try{
    const values=await stats()
    if(display){current=statsScene(values);until=Date.now()+300000}
    return reply(JSON.stringify({repo,...values}))
  }catch(error){return {...reply(error.message),isError:true}}
})
server.registerTool('clear_status',{
  description:'Return the local pixel feed to standby.',
  inputSchema:z.strictObject({})
},async()=>{
  until=0
  return reply('Standby.')
})

server.server.onclose=()=>feed.close()
await server.connect(new StdioServerTransport())
