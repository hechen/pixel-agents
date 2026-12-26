import {effects} from '../art/effects.js'
import {catalog,bytes} from '../art/packs.js'
import {colors} from '../art/frames.js'
export function marketplace(container,edit,save,install){
 const products=[...catalog,...effects]
 container.innerHTML='<div class="filters"><input type="search" placeholder="Search packs" aria-label="Search packs"><select aria-label="Category"><option>All categories</option></select><span></span></div><div class="shelf"></div><p class="empty" hidden>No matches. Try another name or category.</p>'
 const input=container.querySelector('input'),select=container.querySelector('select'),grid=container.querySelector('.shelf')
 for(const category of new Set(products.map(x=>x.category)))select.add(new Option(category))
 const cards=products.map(item=>{
   const p=item.make()
   const card=document.createElement('article')
   card.innerHTML='<div class="window"><canvas width="520" height="160"></canvas></div><div class="meta"><h3></h3><small></small></div><p></p><div class="actions"><button>Remix</button><button>Save pack</button></div>'
   card.querySelector('h3').textContent=item.name
   card.querySelector('small').textContent=item.category
   card.querySelector('p').textContent=item.description
   const [open,download]=card.querySelectorAll('button')
   open.onclick=()=>edit(item.make(),item)
   if(item.apply){
     open.textContent='Try effect'
     download.textContent=install?'Install':'Save plugin'
     download.onclick=()=>install?install(item):save(p,item)
   }else download.onclick=()=>save(p,item)
   const canvas=card.querySelector('canvas');canvas.setAttribute('aria-label',item.name+' preview')
   grid.append(card)
   return {item,card,p,canvas}
 })
 function filter(){
   let count=0
   for(const {item,card} of cards){
     card.hidden=!!((select.selectedIndex&&item.category!==select.value)||!(item.name+' '+item.description+' '+item.category).toLowerCase().includes(input.value.toLowerCase().trim()))
     if(!card.hidden)count++
   }
   container.querySelector('.empty').hidden=!!count
   container.querySelector('.filters span').textContent=count+' free '+(count===1?'item':'items')
 }
 input.oninput=select.onchange=filter;filter()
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
}
export function matrix(canvas,f){
 const ctx=canvas.getContext('2d'),s=canvas.width/52
 ctx.fillStyle='#111310';ctx.fillRect(0,0,canvas.width,canvas.height)
 f.forEach((v,i)=>{
   ctx.fillStyle=v?colors[v]:'#222320'
   ctx.fillRect(i%52*s+1,Math.floor(i/52)*s+1,s-2,s-2)
 })
}
