// Shared by the browser and the read-only GitHub issue check.
import {schemaFor,checkChanges,checkPlugin,parseRegistry,repository} from '../sdk/src/registry.js'
import {checkSheet,isCharacter} from '../sdk/src/office.js'

const prefix='https://hechen.github.io/pixel-desk/#preview/'
const intro='## Pixel Desk submission'
const consent='I have permission to share this plugin and allow its distribution in the Pixel Desk catalog.'
const limit=36000
const encoder=new TextEncoder()
const fence=String.fromCharCode(96).repeat(3)
function json(value){
 return JSON.stringify(value,null,2).replaceAll(String.fromCharCode(96),'\\u0060')
}
export function checkEntry(entry){
 const p=checkPlugin(entry)
 if(isCharacter(p))checkSheet(p.scene)
 return p
}
export function proposedCatalog(p,plugins){
 checkEntry(p)
 const schema=schemaFor(p)
 plugins=plugins.filter(v=>schemaFor(v)===schema)
 const prior=plugins.find(v=>v.id===p.id)
 if(prior){
  if(prior.author!==p.author)throw Error('This ID belongs to a different creator.')
  if(prior.version>=p.version)throw Error('Use a higher version for an update or choose a different ID.')
 }
 const next=[...plugins.filter(v=>v.id!==p.id),p].sort((a,b)=>a.id<b.id?-1:1)
 return checkChanges({schema,plugins},parseRegistry(JSON.stringify({schema,plugins:next},null,2)+'\n',schema))
}
function notes(p,source,setup){
 if(p.scene.type!=='feed')return {}
 let url
 try{url=new URL(source)}catch{}
 if(!url||url.protocol!=='https:'||url.search||url.hash||url.username||url.password||source.length>300)
  throw Error('Link to the public HTTPS source without credentials, query parameters or fragments.')
 if(typeof setup!=='string'||!setup.trim()||setup.length>600)throw Error('Describe setup, network calls and data used in 600 characters or fewer.')
 return {source:url.href,setup:setup.trim()}
}

// Keep common 52 × 16 sheets short enough for a prefilled URL.
export const encodePreview=p=>encodeData(checkEntry(p))
export const decodePreview=async code=>checkEntry(await decodeData(code))
export async function encodeData(p){
 const bytes=encoder.encode(JSON.stringify(p))
 if(bytes.length>limit)throw Error('Listing too large.')
 const compressed=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
 const data=new Uint8Array(await new Response(compressed).arrayBuffer())
 return btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export async function decodeData(code){
 if(!/^[a-zA-Z0-9_-]{1,48000}$/.test(code))throw Error('Invalid preview link.')
 const bytes=Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
 const buffer=new Uint8Array(limit)
 let size=0
 try{
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   if(value.length>limit-size)throw Error('Preview exceeds the size limit.')
   buffer.set(value,size)
   size+=value.length
  }
 }finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)))
}
function bodyFor(p,extra,code){
 const {scene,...details}=p
 const info=code?{...details,type:scene.type,...extra}:{plugin:p,...extra}
 const preview=code?'[Preview this plugin]('+prefix+code+')\n\n':''
 return intro+'\n\n'+preview+fence+'json\n'+json(info)+'\n'+fence+'\n\n'+consent
}
export async function prepareSubmission(p,plugins,source='',setup=''){
 proposedCatalog(p,plugins)
 const extra=notes(p,source,setup)
 let code
 if(typeof CompressionStream==='function')code=await encodePreview(p)
 const url=new URL(repository+'/issues/new')
 url.searchParams.set('title','[Plugin] '+p.id+' v'+p.version)
 const body=bodyFor(p,extra,code)
 url.searchParams.set('body',body)
 if(url.href.length<=5200)return {url:url.href,body,prefilled:true}
 url.searchParams.delete('body')
 return {url:url.href,body:bodyFor(p,extra),prefilled:false}
}

export async function readSubmission(issue,plugins){
 if(issue.pull_request||issue.state!=='open'||!issue.user?.login)throw Error('Expected an open submission issue.')
 const body=issue.body?.replaceAll('\r\n','\n').trim()
 if(!body||body.length>48000||!body.startsWith(intro+'\n')||!body.endsWith(consent))throw Error('Use the complete body from Pixel Desk, including permission to distribute.')
 const blocks=body.split(fence)
 if(blocks.length!==3||!blocks[1].startsWith('json\n'))throw Error('Expected one JSON block.')
 const info=JSON.parse(blocks[1].slice(5))
 const code=blocks[0].split(prefix)[1]?.split(')')[0]
 const p=code?await decodePreview(code):checkEntry(info.plugin)
 if(bodyFor(p,notes(p,info.source,info.setup),code)!==body)throw Error('The preview and issue details must match. Regenerate this submission on the website.')
 if(p.author.toLowerCase()!==issue.user.login.toLowerCase())throw Error('The issue must be opened by the listed GitHub author.')
 return {plugin:p,catalog:proposedCatalog(p,plugins)}
}
