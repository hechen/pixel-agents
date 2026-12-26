import {isCharacter,checkSheet} from '../sdk/src/office.js'
import {registryURL,registryLimit,repository,parseRegistry,checkChanges,checkPlugin} from '../sdk/src/registry.js'
import {packetScene} from '../art/plugins.js'
import {matrix,confirmUninstall} from './market.js'

const catalogKey='market.registry.v1',installedKey='market.installed.v1'
const empty=()=>({schema:1,plugins:[]})
export const contentsURL='https://api.github.com/repos/hechen/pixel-desk/contents/registry.json'
export async function downloadRegistry(fetcher=fetch,fallback=false){
 const res=await fetcher(fallback?registryURL:contentsURL,{headers:{Accept:fallback?'application/json':'application/vnd.github.raw+json'},credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
   cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(!res.ok||!res.body||Number(res.headers.get('content-length'))>registryLimit)throw Error('Registry unavailable.')
 const reader=res.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
 let text='',size=0
 try{
   for(;;){
     const {done,value}=await reader.read()
     if(done)break
     size+=value.length
     if(size>registryLimit)throw Error('Registry is too large.')
     text+=decoder.decode(value,{stream:true})
   }
   return parseRegistry(text+decoder.decode())
 }finally{await reader.cancel().catch(()=>{})}
}
export function library(storage){
 function read(key){
   try{return parseRegistry(storage.getItem(key))}catch{return empty()}
 }
 let registry=read(catalogKey),installed=read(installedKey)
 function write(key,data){
   const text=JSON.stringify(data)
   parseRegistry(text)
   storage.setItem(key,text)
 }
 return {
   get installed(){return installed.plugins},
   get listings(){return registry.plugins},
   refresh(next){
     const valid=checkChanges(registry,next)
     write(catalogKey,valid)
     registry=valid
   },
   install(id){
     const p=registry.plugins.find(v=>v.id===id)
     if(!p)throw Error('This listing is unavailable.')
     checkPlugin(p)
     const old=installed.plugins.find(v=>v.id===id)
     if(old&&(p.author!==old.author||p.version<=old.version))throw Error('No compatible update available.')
     const next={schema:1,plugins:[p,...installed.plugins.filter(v=>v.id!==id)]}
     write(installedKey,next)
     installed=next
   },
   remove(id){
     const next={schema:1,plugins:installed.plugins.filter(v=>v.id!==id)}
     write(installedKey,next)
     installed=next
   }
 }
}
function preview(item){
 const scene=item.scene.type==='feed'?item.scene.preview:item.scene
 return packetScene({...scene,version:1,expires:1000},0)
}

// The registry cannot select arbitrary native operations. Only this reviewed
// feed has a built-in client. Older apps can read it directly over loopback.
export const isStats=item=>item?.id==='github-stats'&&item.author==='hechen'&&item.scene.type==='feed'&&item.scene.port===43794
export function community(host,{open,submit,builtins,queue,mac=false,onInstalled=()=>{},onCharacters,onStats}){
 let storage
 try{storage=localStorage}catch{}
 const store=library(storage)
 const section=document.createElement('section')
 section.className='community'
 section.innerHTML=`
   <div class="registryTools"><div role="group" aria-label="Marketplace view"><button class="browse">Discover</button><button class="mine">Installed</button><button class="included">Built-in</button></div>
   <input type="search" aria-label="Search marketplace" placeholder="Search plugins or authors"><button class="reload">Refresh</button></div>
   <div class="communityTitle"><h2>Community plugins</h2><select aria-label="Plugin type"><option value="">All types</option><option value="animation">Animations</option><option value="character">Characters</option><option value="feed">Live data</option></select><button type="button" class="submitPlugin">Submit a plugin ↗</button></div>
   <p class="registryStatus" role="status"></p><div class="shelf"></div><p class="registryEmpty" hidden></p>`
 host.prepend(section)
 section.append(builtins.section)
 const find=selector=>section.querySelector(selector)
 const grid=find('.shelf'),status=find('.registryStatus'),search=find('input')
 const refresh=find('.reload'),mine=find('.mine'),browse=find('.browse')
 const included=find('.included'),type=find('.communityTitle select')
 let requested=false,view='discover',loading=false,cards=[],reviewID=null
 let registryMessage='',feedback=''
 find('.submitPlugin').onclick=()=>submit(repository+'/blob/main/CONTRIBUTING.md')
 function run(action){
   try{action()}catch(e){status.textContent=feedback='Could not save changes. '+e.message}
 }
 function render(){
   onCharacters?.(store.installed)
   onStats?.(store.installed.some(isStats))
   onInstalled(store.installed)
   const local=view==='installed',bundled=view==='builtins'
   mine.textContent='Installed · '+(store.installed.length+builtins.count)
   included.setAttribute('aria-pressed',String(bundled))
   find('.communityTitle').hidden=bundled
   find('.communityTitle h2').textContent=local?'Installed plugins and effects':'Community plugins'
   find('.submitPlugin').hidden=local
   refresh.hidden=bundled
   type.hidden=local
   search.placeholder=bundled?'Search built-in items':local?'Search installed items':'Search plugins or authors'
   status.textContent=feedback||(bundled?'':local?'Open a plugin to use it, or uninstall it from this '+(mac?'Mac.':'browser.'):registryMessage)
   mine.setAttribute('aria-pressed',String(local))
   browse.setAttribute('aria-pressed',String(view==='discover'))
   const q=search.value.toLowerCase().trim()
   const count=builtins.filter(reviewID?'discover':view,q)
   const list=bundled?[]:(local?store.installed:store.listings).filter(p=>
     reviewID ? p.id===reviewID : (local||!type.value||type.value===(isCharacter(p)?'character':p.scene.type==='feed'?'feed':'animation'))&&[p.name,p.author,p.description,p.id,p.scene.type].join(' ').toLowerCase().includes(q))
   const msg=find('.registryEmpty')
   msg.hidden=!!(list.length+count)
   grid.hidden=!list.length
   msg.textContent=reviewID?(loading?'Checking GitHub…':'This plugin is unavailable. Choose Discover to browse all plugins.'):q||bundled||type.value?'No matches.':local?'Choose Discover to install a plugin.':loading?'Checking GitHub…':'No plugins available. Try Refresh.'
   grid.replaceChildren()
   cards=list.map(p=>{
     const installed=store.installed.find(v=>v.id===p.id)
     const conflict=installed&&installed.author!==p.author
     const listing=store.listings.find(v=>v.id===p.id)
     const update=installed&&listing&&listing.author===installed.author&&listing.version>installed.version
     const feed=p.scene.type==='feed'
     const card=document.createElement('article')
     card.innerHTML='<div class="window"><canvas width="520" height="160"></canvas></div><div class="meta"><h3></h3><small></small></div><div class="byline"></div><p></p><div class="actions"></div>'
     const get=s=>card.querySelector(s),canvas=get('canvas')
     canvas.setAttribute('aria-label',p.name+' sample')
     get('h3').textContent=p.name
     get('small').textContent='v'+p.version
     get('.byline').textContent='@'+p.author+' · '+(isCharacter(p)?'Pixel Office character':mac&&isStats(p)?'GitHub.com':feed?'Local feed · '+p.scene.port:p.scene.type==='frames'?'Animation':'Card')
     get('p').textContent=mac&&isStats(p)?'Track stars, forks, open PRs and open issues for a repository. Includes an optional private repo connection.':p.description
     if(installed&&!conflict){
       get('small').textContent='✓ Installed · v'+installed.version
       get('small').className='installed'
     }
     function button(text,fn,style=''){
       const b=document.createElement('button')
       b.textContent=text;b.className=style;b.onclick=()=>run(fn);get('.actions').append(b)
     }
     function install(){
       store.install(p.id)
       feedback=p.name+(update?' updated':' installed')+(mac?' on this Mac.':' in this browser.')
       render()
       grid.querySelector('[data-plugin="'+p.id+'"] button')?.focus({preventScroll:true})
     }
     card.dataset.plugin=p.id
     if(reviewID)card.dataset.review=reviewID
     if(conflict)get('p').textContent='The author of this listing has changed. Manage the previous version under Installed.'
     else if(!installed){
       button('Install',install)
       const hint=document.createElement('span')
       hint.className='installHint'
       hint.textContent=isCharacter(p)?'Adds a Pixel Office character':isStats(p)?'Adds GitHub Stats':feed?'Requires a local program':'Adds to your library'
       get('.actions').append(hint)
     }
     else{
       if(update)button('Update to v'+listing.version,install)
       if(isCharacter(installed)){
         try{
           checkSheet(installed.scene)
           for(const [i,name] of ['Codex','Claude'].entries())button('Use for '+name,()=>open(installed,preview(installed),i))
         }catch{get('p').textContent='Invalid character sheet. Open to edit the animation.'}
       }
       button(isStats(installed)?'Open GitHub Stats':installed.scene.type==='feed'?'Set up feed':isCharacter(installed)?'Edit sheet':'Edit copy',()=>open(installed,preview(installed)))
       if(!isCharacter(installed)&&installed.scene.type!=='feed')button('+ Playlist',()=>queue(preview(installed),installed.name))
       button('Uninstall…',()=>confirmUninstall(p.name,
         isCharacter(installed)?'Desks using this character will return to their default character.':
         'This removes the plugin from your library.',()=>run(()=>{
           store.remove(p.id)
           clearReview()
           feedback=p.name+' uninstalled.'
           render()
           mine.focus({preventScroll:true})
         })),'uninstall')
     }
     grid.append(card)
     const clip=preview(p)
     matrix(canvas,clip.frames[0])
     return {canvas,clip}
   })
 }
 async function reload(){
   if(loading)return
   loading=true;requested=true;refresh.disabled=true
   registryMessage='Checking GitHub…'
   render()
   try{
     let next
     try{next=await downloadRegistry()}catch(error){
       if(store.listings.length||store.installed.length)throw error
       next=await downloadRegistry(fetch,true)
     }
     store.refresh(next)
     registryMessage='From GitHub · '+store.listings.length+' plugins · '+(mac?'Installed versions stay on this Mac.':'Installs stay in this browser.')
   }catch{
     registryMessage='Could not refresh from GitHub. '+(store.listings.length?'Showing saved listings.':'Saved installs remain available.')
   }finally{refresh.disabled=false;loading=false;render()}
 }
 function clearReview(){
   if(reviewID)search.value=''
   reviewID=null
 }
 function choose(next,kind=''){
   clearReview()
   feedback=''
   view=next
   search.value=''
   type.value=kind
   host.scrollTop=0
   render()
 }
 browse.onclick=()=>choose('discover')
 mine.onclick=()=>choose('installed')
 included.onclick=()=>choose('builtins')
 builtins.section.addEventListener('filter',()=>{feedback='';render()})
 type.onchange=search.oninput=()=>{reviewID=null;feedback='';host.scrollTop=0;render()}
 refresh.onclick=()=>{feedback='';reload()}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 setInterval(()=>{
   if(document.hidden||!section.offsetWidth||reduced.matches||window.skipMotion)return
   for(const {canvas,clip} of cards){
     if(clip.frames.length===1)continue
     const rect=canvas.getBoundingClientRect()
     if(rect.top<innerHeight&&rect.bottom>0)matrix(canvas,clip.frames[Math.floor(performance.now()/clip.delay)%clip.frames.length])
   }
 },80)
 render()
 function discover(){if(!requested)reload();else render()}
 discover.sync=message=>{feedback=message;render()}
 discover.characters=()=>choose('discover','character')
 discover.showInstalled=id=>{
   type.value=''
   reviewID=id
   feedback='';view='installed'
   const p=store.installed.find(item=>item.id===id)
   search.value=p?.name??''
   render()
   section.scrollIntoView({block:'start'})
 }
 discover.review=id=>{
   type.value=''
   reviewID=id
   feedback='';view='discover'
   search.value=id
   render()
   if(!loading)reload()
   section.scrollIntoView({block:'start'})
 }
 return discover
}
