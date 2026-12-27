import {submissionUI} from './submit-ui.js'
import {valley} from './valley.js'
import {heading,sleepyCat} from './pixel.js'
import {creator} from './creator.js'
import {office} from '../art/office.js'
import {matrix} from '../studio/market.js'
import {catalog,serialize} from '../art/packs.js'
import {effects,recipe} from '../art/effects.js'
import {packetScene,plugins} from '../art/plugins.js'
import {isCharacter} from '../sdk/src/office.js'
import {isStage,stageTitle} from '../sdk/src/stages.js'
import {stagePreview} from '../art/market-stage.js'
import stageData from '../registry-v2.json'
import {checkRegistry} from '../sdk/src/registry.js'
import data from '../registry.json'

const entries=[...checkRegistry(data).plugins,...checkRegistry(stageData,2).plugins]
const el=id=>document.getElementById(id)
const preview=scene=>scene.type==='stage'?stagePreview(scene):packetScene({...scene.type==='feed'?scene.preview:scene,version:1,expires:1000},0)
const category=p=>isStage(p)?'Stage':isCharacter(p)?'Character':({feed:'Live data',frames:'Animation',card:'Card'})[p.scene.type]
const about=p=>isStage(p)?stageTitle(p.scene.stage)+' · '+p.description:p.id==='github-stats'?'Track stars, forks, open PRs, and issues for any GitHub repository.':p.description
const clips=new Map()
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!motion.matches
function display(canvas,clip){
 if(clip){clips.set(canvas,clip);matrix(canvas,clip.frames[0])}
 else{clips.delete(canvas);matrix(canvas,new Uint8Array(832))}
}
function tick(){
 if(document.hidden||!playing||el('studio').open)return
 const time=performance.now(),modal=document.querySelector('dialog[open]')
 if(!modal)sleepyCat(el('cat'),Math.floor(time/140))
 for(const [canvas,clip] of clips){
  if(clip.frames.length<=1||!canvas.offsetWidth||modal&&!modal.contains(canvas))continue
  const rect=canvas.getBoundingClientRect()
  if(rect.bottom<0||rect.top>innerHeight)continue
  matrix(canvas,clip.frames[Math.floor(time/clip.delay)%clip.frames.length])
 }
}
function playback(state){
 playing=state
 el('pause').setAttribute('aria-label',playing?'Pause animations':'Play animations')
 el('pause').innerHTML='<svg viewBox="0 0 16 16" fill="currentColor"><path d="'+(playing?'M3 2h4v12H3zm6 0h4v12H9z':'M3 1v14l11-7Z')+'"/></svg>'
}
motion.onchange=()=>playback(!motion.matches)
playback(playing)
el('pause').onclick=()=>playback(!playing)
heading();valley(el('sky'));sleepyCat(el('cat'),0)
display(el('office'),office())
setInterval(tick,80)

const modal=el('studio'),studio=el('editor')
function editor(item){
 modal.showModal()
 const open=()=>{
   studio.contentWindow.shareStageDraft=async code=>{
     await stageDraft(code)
     modal.close()
   }
   studio.contentWindow.openFace(item?.id,item?.stage)
 }
 if(studio.contentWindow.openFace)open()
 else{studio.onload=open;studio.srcdoc=STUDIO_PAGE}
}
for(const b of document.querySelectorAll('[data-editor]'))b.onclick=()=>{
 const fields=el('builder').elements
 editor(b.closest('#art')&&fields.namedItem('type').value==='stage'?{id:'stages',stage:fields.namedItem('stage').value}:undefined)
}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
})
function menu(open){
 el('nav').classList.toggle('open',open)
 el('hamburger').setAttribute('aria-expanded',String(open))
}
el('hamburger').onclick=()=>menu(!el('nav').classList.contains('open'))
el('nav').onclick=()=>menu(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
let current=0
function scene(delta){
 current=(current+delta+catalog.length)%catalog.length
 const item=catalog[current]
 display(el('demo'),item.make())
 el('scene').textContent=item.name
 el('demo').setAttribute('aria-label',item.description)
}
el('back').onclick=()=>scene(-1)
el('forward').onclick=()=>scene(1)
el('scene').onclick=()=>editor(catalog[current])
scene(0)
function download(name,content){
 const a=document.createElement('a')
 a.download=name
 a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
el('sdk').onclick=()=>{
 const a=document.createElement('a')
 a.href='data:application/zip;base64,'+SDK_ARCHIVE
 a.download='PixelDesk-SDK.zip';a.click()
}
const submission=submissionUI(el,entries,(canvas,scene)=>display(canvas,scene?preview(scene):null))
const stageDraft=creator(el,entries,scene=>display(el('draft'),scene?preview(scene):null),download,submission.review)

const detail=el('detail')
function show(p){
 if(!p)return
 el('title').textContent=p.name
 el('credit').textContent='@'+p.author+' · '+category(p)+' · v'+p.version
 el('about').textContent=about(p)+(p.scene.type==='feed'&&p.id!=='github-stats'?' Run this plugin’s helper on your Mac, then connect to port '+p.scene.port+'. Pixel Desk checks it about every 10 seconds. Installing the plugin only saves its settings.':'')
 el('install').href='pixeldesk://install/'+p.id
 el('copy').textContent='Copy link'
 el('help').textContent=isStage(p)?'Use the latest Pixel Desk. Choose Install in Pixel Office, then pick a character for '+stageTitle(p.scene.stage)+'.':'Requires Pixel Desk 0.9.1 or later on Mac. Review the listing in the app and choose Install.'
 display(el('big'),preview(p.scene))
 if(!detail.open)detail.showModal()
}
function select(p){
 history.replaceState(null,'','#plugin/'+p.id)
 show(p)
}
el('install').onclick=()=>{
 if(location.hash.startsWith('#plugin/stage-'))return
 el('help').textContent='Allow your browser to open Pixel Desk, then choose Install. If nothing opens, download the latest Mac app or search Marketplace for “'+el('title').textContent+'”.'
}
el('copy').onclick=async()=>{
 const url='https://hechen.github.io/pixel-desk/'+location.hash
 try{await navigator.clipboard.writeText(url);el('copy').textContent='Copied!'}
 catch{el('help').textContent=url}
}
detail.onclose=()=>{if(location.hash.startsWith('#plugin/'))history.replaceState(null,'','#market')}
function route(){
 if(location.hash.startsWith('#stage/')){
  const code=location.hash.slice(7)
  history.replaceState(null,'','#create')
  stageDraft(code)
  return
 }
 submission.route()
 if(location.hash.startsWith('#plugin/')){
  const item=entries.find(p=>p.id===location.hash.slice(8))
  if(item)show(item)
  else{el('market').scrollIntoView();el('query').value=location.hash.slice(8);filter()}
 }else if(detail.open)detail.close()
}
function button(parent,text,action){
 const b=document.createElement('button')
 b.textContent=text;b.onclick=action;parent.append(b);return b
}
function card(host,name,kind,desc,clip,caption,action,open,save){
 const article=document.createElement('article')
 article.innerHTML='<button class="screen"><canvas width="520" height="160"></canvas></button><div class="line"><button class="name"></button><span class="tag"></span></div><p></p><div class="line"><span class="by"></span></div>'
 const get=q=>article.querySelector(q)
 get('.name').textContent=name
 get('.name').onclick=get('.screen').onclick=open
 get('.screen').setAttribute('aria-label','Preview '+name)
 get('.tag').textContent=get('.tag').dataset.kind=kind
 get('p').textContent=desc
 if(host===el('builtins'))button(get('.by'),caption,open).className='text'
 else get('.by').textContent=caption
 let b
 if(typeof save==='string'){
  b=document.createElement('a')
  b.href=save;b.textContent=action
  b.onclick=()=>{open();el('install').onclick()}
  article.lastChild.append(b)
 }else b=button(article.lastChild,action,save)
 b.className='small';b.setAttribute('aria-label',action+' '+name)
 host.append(article)
 display(get('canvas'),clip)
 return article
}
const featured=['last-light','github-stats','stage-heart-hop','office-sprig','pocket-garden','night-signal','day-progress']
const rank=p=>featured.includes(p.id)?featured.indexOf(p.id):featured.length
const cards=entries.slice().sort((a,b)=>rank(a)-rank(b)).map(p=>{
 const kind=category(p)
 const article=card(el('list'),p.name,kind,about(p),preview(p.scene),'@'+p.author,'Install ↗',()=>select(p),'pixeldesk://install/'+p.id)
 return {article,kind,keywords:[p.name,p.author,p.id,p.description,kind,p.scene.stage].join(' ').toLowerCase()}
})
let chosen='All'
function filter(){
 const q=el('query').value.toLowerCase().trim().replace(/^@/,'')
 let count=0
 for(const c of cards){
  c.article.hidden=(chosen!=='All'&&chosen!==c.kind)||!c.keywords.includes(q)
  if(!c.article.hidden)count++
 }
 el('total').textContent=count+(count===1?' plugin':' plugins')
 el('none').hidden=count>0
 for(const b of el('filters').children)b.setAttribute('aria-pressed',String(chosen===b.dataset.kind))
}
for(const k of ['All','Animation','Live data','Character','Stage','Card']){
 if(k!=='All'&&!cards.some(c=>c.kind===k))continue
 button(el('filters'),({Stage:'Stage animations',Animation:'Animations',Character:'Characters',Card:'Cards'})[k]||k,()=>{chosen=k;filter()}).dataset.kind=k
}
el('query').oninput=filter
el('reset').onclick=()=>{chosen='All';el('query').value='';filter()}
filter();route();window.addEventListener('hashchange',route)
for(const [id,name] of Object.entries({weather:'Weather',world:'World time',...plugins})){
 if(id!=='stats')button(el('tools'),name+' ↗',()=>editor({id}))
}
const builtins=[...catalog,...effects].map(item=>{
 const clip=item.make()
 return card(el('builtins'),item.name,item.category,item.description,clip,item.apply?'Try effect →':'Remix in editor →',item.apply?'Save effect':'Save pack',()=>editor(item),()=>{
  download(item.id+(item.apply?'.effect.json':'.pixel.json'),item.apply?recipe(item):serialize(clip))
 })
})
function expand(all){
 builtins.forEach((card,i)=>card.hidden=!all&&i>=3)
 el('more').textContent=all?'Show fewer':'Show all '+builtins.length+' packs and effects'
 el('more').setAttribute('aria-expanded',String(all))
 el('more').onclick=()=>{expand(!all);if(all)el('collection').scrollIntoView()}
}
expand(false)
