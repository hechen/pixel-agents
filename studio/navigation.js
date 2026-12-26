import {plugins} from '../art/plugins.js'

const groups=[
 ['Workspace',{agents:'Agents',paint:'Pixel editor',message:'Messages',playlist:'Playlist'}],
 ['Displays',{weather:'Weather',world:'World time',...plugins}],
 ['Explore',{market:'Marketplace'}]
]
const aliases={
 agents:'office sessions codex claude automatic status',paint:'art animation draw gif',
 message:'text',playlist:'rotation schedule',world:'date countdown cities',
 music:'music spotify',focus:'timer focus',feed:'day progress json port',
 system:'cpu memory disk',market:'plugins installed store'
}
export const destinations=groups.flatMap(([group,entries])=>
 Object.entries(entries).map(([id,name])=>({id,name,group})))

export function matches(item,query){
 const keywords=[item.name,item.author,aliases[item.id]].join(' ').toLowerCase()
 return query.trim().toLowerCase().split(/\s+/).every(part=>keywords.includes(part))
}

const paths={
 agents:'M2 5h2V3h3V1h2v2h3v2h2v2h2v5h-2v2H2v-2H0V7h2z M4 7v4h2V7zM10 7v4h2V7z',
 weather:'M4 0h2v2H4zM0 4h2v2H0zM1 1h2v2H1zM7 1h2v2H7zM3 3h4v4H3zM5 10h2V8h2V6h4v2h2v2h1v4H4v-4z',
 paint:'M0 1h4v4H0zM6 1h4v4H6zM12 1h4v4h-4zM0 7h4v4H0zM6 7h4v4H6zM12 7h4v4h-4zM0 13h4v3H0zM6 13h4v3H6z',
 message:'M0 2h16v10H7v2H5v2H3v-4H0zM3 6v2h2V6zM7 6v2h2V6zM11 6v2h2V6z',
 world:'M4 0h8v2h2v2h2v8h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2zM4 2v2H2v8h2v2h8v-2h2V4h-2V2zM7 4h2v4h3v2H7z',
 music:'M5 3h5V1h5v12h-5V9h3V5H7v10H1v-4h4z',
 calendar:'M0 3h3V0h2v3h6V0h2v3h3v12H0zM2 7v6h12V7zM4 9h3v2H4z',
 focus:'M5 0h6v2H9v1h3v2h2v2h1v5h-2v2h-2v2H5v-2H3v-2H1V7h2V5h2V3h2V2H5zM7 6v5h2V6z',
 system:'M0 2h16v11H9v1h3v2H4v-2h3v-1H0zM2 4v7h12V4zM4 8h2v2H4zM7 6h2v4H7zM10 7h2v3h-2z',
 actions:'M1 1h5v5H4v4h6V8h2V6h-2V1h5v5h-1v4h-2v2H4v3H2V6H1z',
 stats:'M1 8h3v7H1zM6 2h3v13H6zM11 5h3v10h-3z',
 feed:'M1 1h6v2H1zM7 3h4v2H7zM11 5h2v3h-2zM13 8h2v7h-2zM1 6h5v2H1zM6 8h2v2H6zM8 10h2v5H8zM1 12h3v3H1z',
 playlist:'M0 2h14v2H0zM0 7h7v2H0zM0 12h7v2H0zM9 6h2v2h3v2h2v2h-2v2h-3v2H9z',
 market:'M0 0h7v7H0zM9 0h7v7H9zM0 9h7v7H0zM11 9h2v2h3v2h-3v3h-2v-3H8v-2h3z'
}

const el=id=>document.getElementById(id)
export function navigation(select){
 const dialog=el('chooser'),find=el('find'),library=el('library'),results=el('results')
 let stats=false,current=null,playing=''
 let installed=[]
 function row(item){
   function add(parent){
     let section=[...parent.children].find(s=>s.dataset.group===item.group)
     if(!section){
       section=document.createElement('section')
       section.dataset.group=item.group
       const h=document.createElement('h3')
       h.textContent=item.group
       section.append(h);parent.append(section)
     }
     const b=document.createElement('button')
     b.dataset.go=item.id
     b.setAttribute('aria-label',item.name)
     b.title=item.name
     b.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+(paths[item.id]||paths.market)+'"/></svg><span></span>'
     b.lastChild.textContent=item.name
     b.onclick=()=>{
       if(dialog.open)dialog.close()
       select(item.id)
       if(parent===results)el('switch').focus()
     }
     section.append(b)
     return b
   }
   return {item,link:add(library),result:add(results)}
 }
 const rows=destinations.map(row)
 function filter(){
   for(const {item,link,result} of rows){
     link.hidden=item.id==='stats'&&!stats
     result.hidden=link.hidden||!matches(item,find.value)
   }
   for(const parent of [library,results])for(const section of parent.children){
     section.hidden=!section.querySelector('button:not([hidden])')
   }
   const first=results.querySelector('button:not([hidden])')
   el('noMatches').hidden=!!first
   results.querySelector('.suggested')?.classList.remove('suggested')
   first?.classList.add('suggested')
 }
 function highlight(id,air){
   current=id;playing=air
   for(const {item,link,result} of rows){
     const active=item.id===id
     if(active)el('heading').textContent=item.name
     for(const b of [link,result])b.setAttribute('aria-current',String(active))
     link.classList.toggle('nowPlaying',item.id===air)
     result.title=link.title=item.name+(item.author?' · @'+item.author:'')+(item.id===air?' · On clock':'')
   }
 }
 function open(){
   if(document.querySelector('dialog[open]'))return
   find.value='';filter()
   dialog.showModal()
   results.scrollTop=0
   find.focus()
 }
 function move(e){
   if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return
   const container=dialog.open?results:library
   const buttons=[...container.querySelectorAll('button:not([hidden])')]
   if(!buttons.length)return
   if(e.target===find&&e.key==='Enter'){e.preventDefault();buttons[0].click();return}
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   const i=buttons.indexOf(e.target),n=buttons.length
   if(e.key==='ArrowUp'&&i===0&&dialog.open){find.focus();return}
   buttons[e.key==='ArrowDown'?(i+1)%n:i<=0?n-1:i-1].focus()
 }
 find.oninput=filter
 library.onkeydown=move
 dialog.onkeydown=e=>{
   if(e.key==='Escape'&&!e.isComposing){e.preventDefault();dialog.close();return}
   move(e)
 }
 el('closeCh').onclick=()=>dialog.close()
 el('switch').onclick=open
 window.openSwitcher=open
 document.addEventListener('keydown',e=>{
   if(e.metaKey&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='k'){
     e.preventDefault()
     open()
   }
 })
 filter()
 return {
   show(id,air){
     if(id===current&&air===playing)return
     const changed=current!==id
     highlight(id,air)
     if(changed){
       el('editor').scrollTop=el('market').scrollTop=0
       rows.find(r=>r.item.id===id)?.link.scrollIntoView({block:'nearest'})
     }
   },
   setInstalled(items,hasStats){
     if(stats===hasStats&&items.length===installed.length&&items.every((p,i)=>p===installed[i]))return
     stats=hasStats
     installed=items
     for(const {link,result} of rows.splice(destinations.length)){
       link.remove();result.remove()
     }
     for(const {id,name,author} of items){
       rows.push(row({id:'installed/'+id,name,author,group:'Installed'}))
     }
     filter()
     highlight(current,playing)
   }
 }
}
