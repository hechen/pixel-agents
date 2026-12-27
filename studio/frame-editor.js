import {colors} from '../art/frames.js'
import {blank,parse,serialize} from '../art/packs.js'

export function palette(row,first,selected,set){
 for(let i=first;i<colors.length;i++){
   const b=document.createElement('button')
   b.style.backgroundColor=colors[i];b.title=i?colors[i]:'Eraser';b.setAttribute('aria-label',b.title)
   if(!i)b.textContent='×'
   b.setAttribute('aria-pressed',String(i===selected))
   b.onclick=()=>{set(i);for(const x of row.children)x.setAttribute('aria-pressed',String(x===b))}
   row.append(b)
 }
}

// The two canvases share drawing and timeline behavior, never their undo stacks.
// Packs always use the clock's 52-column stride, even on the smaller stage grid.
export function frameEditor({controls,canvas,width,active,position,seek,render,paintFrame=render,persist}){
 const el=id=>controls[id]
 let draft,undo=[],redo=[],pointer=null,color=8
 function timeline(){
   el('timeline').replaceChildren(...draft.frames.map((f,i)=>{
     const b=document.createElement('button');b.title='Frame '+(i+1);b.setAttribute('aria-label',b.title)
     const c=document.createElement('canvas');c.width=width;c.height=16;const x=c.getContext('2d')
     f.forEach((v,j)=>{if(j%52<width){x.fillStyle=colors[v];x.fillRect(j%52,Math.floor(j/52),1,1)}})
     b.append(c);b.onclick=()=>{seek(i);render()};return b
   }))
 }
 function sync(){
   const tick=position()
   el('counter').textContent=(tick+1)+' / '+draft.frames.length
   for(const [i,b] of [...el('timeline').children].entries())b.setAttribute('aria-pressed',String(i===tick))
   el('undo').disabled=!undo.length;el('redo').disabled=!redo.length
   el('del').disabled=draft.frames.length===1
   el('add').disabled=el('copy').disabled=draft.frames.length>=48
   if(el('speed')!==document.activeElement)syncSpeed()
 }
 function syncSpeed(){el('speed').value=draft.delay;el('ms').value=draft.delay+' ms'}
 function snapshot(){return {json:serialize(draft),tick:Math.min(position(),draft.frames.length-1)}}
 function remember(){undo.push(snapshot());if(undo.length>60)undo.shift();redo=[]}
 function commit(){timeline();render();persist?.(draft)}
 function restore(from,to){
   if(!from.length)return
   to.push(snapshot());const old=from.pop()
   draft=parse(old.json);seek(old.tick);commit()
   syncSpeed()
 }
 el('undo').onclick=()=>restore(undo,redo);el('redo').onclick=()=>restore(redo,undo)
 for(const k of ['prev','next','copy','add','del'])el(k).onclick=()=>{
   let tick=position()
   const a=draft.frames
   if(k==='prev'||k==='next')tick=(tick+(k==='next'?1:-1)+a.length)%a.length
   else{
     remember()
     if(k==='del'){a.splice(tick,1);tick=Math.min(tick,a.length-1)}
     else {a.splice(tick+1,0,k==='copy'?a[tick].slice():blank());tick++}
   }
   seek(tick);commit()
   el('timeline').children[tick].scrollIntoView({block:'nearest',inline:'nearest'})
 }
 el('speed').onchange=e=>{remember();draft.delay=Number(e.target.value);commit()}
 el('speed').oninput=e=>el('ms').value=e.target.value+' ms'
 palette(el('ink'),0,color,i=>color=i)
 function paint(e){
   if(pointer?.id!==e.pointerId)return
   const b=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*width/b.width),y=Math.floor((e.clientY-b.top)*16/b.height)
   if(x<0||x>=width||y<0||y>=16)return
   const dx=(pointer.x??x)-x,dy=(pointer.y??y)-y,n=Math.max(Math.abs(dx),Math.abs(dy),1)
   for(let i=0;i<=n;i++)draft.frames[position()][Math.round(y+dy*i/n)*52+Math.round(x+dx*i/n)]=pointer.ink
   pointer.x=x;pointer.y=y;paintFrame()
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
   if(!active()||pointer)return
   seek(position());remember();pointer={id:e.pointerId,ink:e.button===2?0:color}
   canvas.setPointerCapture(e.pointerId);paint(e);if(paintFrame!==render)render()
 }
 canvas.onpointermove=paint
 canvas.onlostpointercapture=()=>{if(pointer){pointer=null;commit()}}
 document.addEventListener('keydown',e=>{
   if(!active()||!e.metaKey||e.key.toLowerCase()!=='z'||e.target.closest('input,select,textarea'))return
   e.preventDefault()
   el(e.shiftKey?'redo':'undo').click()
 })
 return {
   get draft(){return draft},sync,
   load(clip){draft=clip;undo=[];redo=[];pointer=null;timeline();el('timeline').scrollLeft=0},
   replace(clip){remember();draft=clip;seek(0);commit()}
 }
}

export function frameControls(copyTo){
 const root=document.getElementById('frameTools')
 const group=copyTo?root.cloneNode(true):root
 if(copyTo)group.querySelector('#saveCharacter').remove()
 const controls=Object.fromEntries([...group.querySelectorAll('[id]')].map(n=>[n.id,n]))
 if(copyTo){
   group.removeAttribute('id')
   for(const [id,node] of Object.entries(controls))node.id='motion-'+id
   controls.ink.replaceChildren()
   copyTo.append(group)
 }
 return controls
}
