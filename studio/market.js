import {effects} from '../art/effects.js'
import {catalog} from '../art/packs.js'
import {colors} from '../art/frames.js'
export function confirmUninstall(name,detail,remove){
 const dialog=document.getElementById('confirmRemoval')
 if(dialog.open)return
 dialog.querySelector('h2').textContent='Uninstall '+name+'?'
 dialog.querySelector('p').textContent=detail+' Your saved files, draft and playlist copies will stay.'
 dialog.returnValue=''
 dialog.onclose=()=>{if(dialog.returnValue==='uninstall')remove()}
 dialog.showModal()
}

export function marketplace(container,{edit,save,queue,installed,install,uninstall,openPack}){
 const products=[...catalog,...effects]
 const section=document.createElement('section')
 section.className='builtins'
 section.hidden=true
 section.innerHTML=`
   <div class="filters"><h2>Included with Pixel Desk</h2>
   <select aria-label="Category"><option>All categories</option></select>
   <button class="openPack">Open pack…</button></div>
   <p class="packHelp">Edit a copy or add an animation straight to your playlist. Save pack exports an editable JSON file you can open here or in Pixel editor.</p>
   <div class="shelf"></div>`
 container.append(section)
 const select=section.querySelector('select'),grid=section.querySelector('.shelf')
 section.querySelector('.openPack').onclick=openPack
 for(const category of new Set(products.map(x=>x.category)))select.add(new Option(category))
 const cards=products.map(item=>{
   const p=item.make()
   const card=document.createElement('article')
   card.innerHTML='<div class="window"><canvas width="520" height="160"></canvas></div><div class="meta"><h3></h3><small></small></div><p></p><div class="actions"></div>'
   card.querySelector('h3').textContent=item.name
   card.querySelector('p').textContent=item.description
   const canvas=card.querySelector('canvas')
   canvas.setAttribute('aria-label',item.name+' preview')
   grid.append(card)
   return {item,card,p,canvas}
 })
 function actions({item,card,p}){
   const added=installed.has(item.id)
   const meta=card.querySelector('small')
   meta.textContent=added?'✓ Installed':item.category
   meta.classList.toggle('installed',added)
   const bar=card.querySelector('.actions')
   bar.replaceChildren()
   function button(label,fn,style=''){
     const b=document.createElement('button')
     b.textContent=label
     b.className=style
     b.onclick=fn
     bar.append(b)
   }
   if(item.apply){
     button(added?'Open in editor':'Install effect',()=>install(item))
     button('Edit sample',()=>edit(item.make()))
     if(added)button('Uninstall…',()=>uninstall(item),'uninstall')
   }else{
     button('Edit copy',()=>edit(item.make()))
     button('+ Playlist',()=>queue(p,item.name))
     button('Save pack…',()=>save(p,item.name),'savePack')
   }
 }
 let query='',mode='discover'
 function filter(view=mode,q=query){
   if(view!==mode)select.selectedIndex=0
   mode=view;query=q
   const local=view==='installed'
   let count=0
   section.querySelector('.filters').hidden=local
   section.querySelector('.packHelp').hidden=local
   for(const entry of cards){
     const {item,card}=entry
     card.hidden=view==='discover'||(local&&!installed.has(item.id))||
       (select.selectedIndex&&item.category!==select.value)||
       ![item.name,item.description,item.category].join(' ').toLowerCase().includes(q)
     if(!card.hidden){count++;actions(entry)}
   }
   section.hidden=view==='discover'||local&&!count
   return count
 }
 select.onchange=()=>{filter();section.dispatchEvent(new Event('filter'))}
 let t=0
 function render(){
   if(!document.hidden&&container.offsetWidth){
     for(const {canvas,card,p} of cards){
       if(card.hidden)continue
       const r=canvas.getBoundingClientRect()
       if(r.top>innerHeight+100||r.bottom< -100)continue
       matrix(canvas,p.frames[t%p.frames.length])
     }
     if(!(window.skipMotion??matchMedia('(prefers-reduced-motion: reduce)').matches))t++
   }
 }
 render();setInterval(render,130)
 return {filter,section,get count(){return installed.size}}
}
export function matrix(canvas,f){
 const ctx=canvas.getContext('2d'),s=canvas.width/52
 ctx.fillStyle='#111310';ctx.fillRect(0,0,canvas.width,canvas.height)
 f.forEach((v,i)=>{
   ctx.fillStyle=v?colors[v]:'#222320'
   ctx.fillRect(i%52*s+1,Math.floor(i/52)*s+1,s-2,s-2)
 })
}
