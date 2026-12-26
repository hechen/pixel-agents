import {community} from '../studio/community.js'
import {plugins} from '../art/plugins.js'
import {timeFace,local} from '../art/live.js'
import {recipe} from '../art/effects.js'
import {matrix,marketplace} from '../studio/market.js'
import {catalog,serialize} from '../art/packs.js'
const el=id=>document.getElementById(id)
let i=0,t=0,loop,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
const modal=el('studio'),studio=el('editor')
function openEditor(item,clip,side){
 modal.showModal()
 const display=()=>clip?studio.contentWindow.openCommunity(item,clip,side):studio.contentWindow.openFace(item?.id)
 if(studio.contentWindow.openFace)display()
 else{studio.onload=display;studio.srcdoc=STUDIO_PAGE}
}
el('leave').onclick=()=>modal.close()
el('open').onclick=el('try').onclick=()=>openEditor()
el('editScene').onclick=()=>openEditor(catalog[i])
function update(){
 const item=catalog[i]
 el('title').textContent=item.name
 el('pause').textContent=playing?'Ⅱ':'▶'
 el('pause').setAttribute('aria-label',playing?'Pause animations':'Play animations')
 el('demo').setAttribute('aria-label',item.description)
 window.skipMotion=!playing
 loop=item.make()
 matrix(el('demo'),loop.frames[t])
}
el('back').onclick=()=>{i=(i+catalog.length-1)%catalog.length;update()}
el('forward').onclick=()=>{i=(i+1)%catalog.length;update()}
el('pause').onclick=()=>{playing=!playing;update()}
update()
setInterval(()=>{if(!document.hidden&&playing&&!modal.open){t=(t+1)%loop.frames.length;matrix(el('demo'),loop.frames[t])}},130)
marketplace(el('catalog'),(_,item)=>openEditor(item),(p,item)=>{
 const a=document.createElement('a')
 a.href='data:application/json;base64,'+btoa(item.apply?recipe(item):serialize(p))
 a.download=item.id+(item.apply?'.effect.json':'.pixel.json');a.click()
})

community(el('catalog'),{open:openEditor,submit:url=>window.open(url,'_blank','noopener,noreferrer')})()
el('tryWorld').onclick=()=>openEditor({id:'world'})
el('tryWeather').onclick=()=>openEditor({id:'weather'})
function showZones(){
 const now=Date.now()
 matrix(el('twoCities'),timeFace({kind:'world',view:'pair',id:'SEA',other:'SHA'},now).frames[0])
 el('zoneLabel').textContent='Seattle '+local('SEA',now).time+'　/　Shanghai '+local('SHA',now).time
}
showZones();setInterval(showZones,15000)
const previews={music:'Apple Music or Spotify',calendar:'Next event or time left',focus:'Focus and break timer',
  actions:'Latest workflow run',system:'CPU, memory and disk',feed:'Your own local JSON feed'}
for(const [id,name] of Object.entries(plugins)){
 if(id==='stats')continue
 const b=document.createElement('button'),detail=document.createElement('span')
 b.textContent=name+' ↗';detail.textContent=previews[id];b.append(detail)
 b.onclick=()=>openEditor({id})
 el('pluginGrid').append(b)
}
el('sdk').onclick=()=>{
 const a=document.createElement('a')
 a.href='data:application/zip;base64,'+SDK_ARCHIVE
 a.download='PixelDesk-SDK.zip';a.click()
}
