import {stageLibrary,drawSprite,stageTitle} from './stage-library.js'
import {stageFor} from '../art/session-motion.js'
import {crew,defaultMember,sessionFace,sessionName,cleanName} from '../art/sessions.js'
import {colors} from '../art/frames.js'
import {poses} from '../sdk/src/office.js'

const el=id=>document.getElementById(id)
const storageKey='office-session-settings-v1'
export function sessionList({notify,redraw,note,bridge,editStage}){
 let automatic=false,rows=[],focus='',pin='',options=crew,cache
 const library=stageLibrary({editStage,note,changed(){
   cache=null;notify();sync();redraw()
 }})
 library.install(options)
 let preferences=new Map()
 try{preferences=new Map(JSON.parse(localStorage.getItem(storageKey)??'[]'))}catch{}
 const character=s=>options.find(m=>m.id===preferences.get(s.id)?.member)??defaultMember(s)
 const title=s=>preferences.get(s.id)?.nickname||sessionName(s)
 const live=()=>rows.filter(s=>s.state!=='idle')
 const selected=()=>live().find(s=>s.id===focus)??live()[0]
 function save(s,change){
   const next={...preferences.get(s.id),...change}
   preferences.delete(s.id);preferences.set(s.id,next)
   if(preferences.size>256)preferences.delete(preferences.keys().next().value)
   try{localStorage.setItem(storageKey,JSON.stringify([...preferences]))}
   catch{note('Session settings could not be saved.',true)}
   cache=null;notify();sync();redraw()
 }
 function render(s,index,count){
   const member=character(s),name=preferences.get(s.id)?.nickname
   const stamp=[s.id,s.slot,s.state,s.activity,name,index,count].join('|')
   if(cache?.stamp!==stamp||cache.member!==member)
     cache={stamp,member,clip:sessionFace(s,member,name,index,count,library.get(member,stageFor(s)))}
   return cache.clip
 }
 function create(s){
   const row=document.createElement('div')
   row.className='sessionRow'
   row.innerHTML='<button class="motionLink"><canvas width="20" height="16" aria-hidden="true"></canvas></button><div class="sessionInfo"><div><strong></strong> · <span></span></div><bdi hidden></bdi><button class="openThread" hidden>Open in Codex ↗</button></div><input placeholder="Nickname" maxlength="8" autocomplete="off" spellcheck="false"><select></select><button>Pin</button>'
   const input=row.querySelector('input'),menu=row.querySelector('select'),pinButton=row.lastElementChild
   const open=row.querySelector('.openThread')
   open.onclick=async()=>{
     if(open.disabled||!bridge)return
     open.disabled=true
     try{await bridge.postMessage({action:'openThread',id:s.id})}
     catch(e){note(e.message||'Could not open the chat.',true)}
     finally{open.disabled=false}
   }
   input.setAttribute('aria-label',sessionName(s)+' nickname')
   input.value=preferences.get(s.id)?.nickname??''
   input.oninput=()=>{input.value=cleanName(input.value)}
   input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
   input.onchange=()=>{input.value=cleanName(input.value).trim();save(s,{nickname:input.value})}
   menu.setAttribute('aria-label',sessionName(s)+' character')
   menu.onchange=()=>save(s,{member:menu.value})
   pinButton.onclick=()=>{
     pin=pin===s.id?'':s.id
     if(pin)focus=pin
     notify();sync();redraw()
   }
   return row
 }
 function drawFace(canvas,person,state){
   const ctx=canvas.getContext('2d'),frame=person.scene.frames[0],pose=poses.indexOf(state)
   for(let y=0;y<13;y++)for(let x=0;x<13;x++){
     ctx.fillStyle=colors[parseInt(frame[y*52+pose*13+x],16)]
     ctx.fillRect(x,y,1,1)
   }
 }
 el('emptyCast').querySelectorAll('canvas').forEach((canvas,i)=>drawFace(canvas,crew[i],'idle'))
 const nodes=new Map()
 const visible=new Set()
 const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(entry.isIntersecting)visible.add(entry.target)
     else visible.delete(entry.target)
   }
 })
 function sync(){
   el('emptyOffice').hidden=!!rows.length
   el('sessionBar').hidden=!rows.length
   if(!rows.length){
     el('emptyTitle').textContent=automatic?'Ready for your next prompt':bridge?'Automatic status is off':'Previewing Pixel Office'
     el('emptyHelp').textContent=automatic?'Send a message in Codex or Claude Code on this Mac. Each session gets its own character.':bridge?'Turn on Automatic status above to see each local session as a character.':'Open the Mac app to follow your local Codex and Claude Code sessions.'
   }
   el('sessionCount').textContent=live().length+' active · '+(rows.length-live().length)+' resting'
   el('sessionMode').textContent=pin?'Pinned · '+title(rows.find(s=>s.id===pin)):live().length>1?'Rotating every 5s':live().length?'Live':'At rest'
   el('sessionMode').disabled=!pin
   if(pin)el('sessionMode').textContent+=' · Unpin'
   for(const [id,row] of nodes)if(!rows.some(s=>s.id===id)){observer.unobserve(row);visible.delete(row);row.remove();nodes.delete(id)}
   for(const s of rows){
     let row=nodes.get(s.id)
     if(!row){row=create(s);nodes.set(s.id,row);el('sessionRows').append(row);observer.observe(row)}
     const name=sessionName(s),menu=row.querySelector('select'),button=row.lastElementChild
     if(row.source!==options){
       menu.replaceChildren(...options.map(m=>new Option(m.name+(m.author?' · @'+m.author:''),m.id)))
       row.source=options
     }
     const person=character(s)
     if(menu.value!==person.id)menu.value=person.id
     row.querySelector('strong').textContent=name
     row.querySelector('span').textContent=s.activity
     const project=row.querySelector('bdi'),open=row.querySelector('.openThread')
     project.hidden=!s.project
     project.title=project.textContent=s.project||''
     open.hidden=!(bridge&&s.agent==='codex'&&s.canOpen)
     open.setAttribute('aria-label','Open '+name+' in Codex')
     row.dataset.status=s.state
     row.classList.toggle('featured',selected()===s)
     button.textContent=pin===s.id?'Unpin':'Pin'
     button.setAttribute('aria-label',button.textContent+' '+name)
     button.setAttribute('aria-pressed',String(pin===s.id))
     const stage=stageFor(s),link=row.querySelector('.motionLink')
     link.title='Edit '+person.name+' · '+stageTitle(stage)
     link.setAttribute('aria-label',link.title)
     link.onclick=()=>library.edit(person,stage,s.agent)
     const clip=library.get(person,stage)
     if(row.clip!==clip){
       row.clip=clip
       drawSprite(link.firstChild,clip,0)
     }
   }
 }
 el('sessionMode').onclick=()=>{pin='';notify();sync()}
 return {
   get count(){return rows.length},
   get pin(){return pin},
   get active(){return live().length>0},
   get label(){const s=selected();return title(s)+' · '+s.activity},
   applyStage(item,done){
     library.apply(item,()=>{cache=null;sync();done()})
   },
   setOptions(members,items){
     const updated=library.setInstalled(items)
     if(updated){cache=null;sync();notify();redraw()}
     const next=[...crew,...members.slice(2)]
     if(next.length===options.length&&next.every((m,i)=>m===options[i]))return
     options=next;library.install(options);cache=null;sync()
   },
   animate(time){
     library.animate(time)
     for(const row of visible)drawSprite(row.querySelector('canvas'),row.clip,time)
   },
   receive(d){
     automatic=!!d.automatic
     rows=d.automatic?d.sessions??[]:[]
     focus=d.focus??'';pin=rows.some(s=>s.id===d.pin)?d.pin:''
     sync()
   },
   preview(){const s=selected();return render(s,live().indexOf(s),live().length)},
   render
 }
}
