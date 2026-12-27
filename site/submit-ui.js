import {isStage,stageTitle} from '../sdk/src/stages.js'
import {decodePreview,prepareSubmission,proposedCatalog} from './submission.js'

export function submissionUI(el,plugins,draw){
 const modal=el('submission'),form=el('confirm'),next=el('continue')
 const status=el('submissionStatus'),error=el('submissionError'),file=el('manifest')
 let item,revision=0
 function message(node,text){
  node.textContent=text
  node.hidden=!text
 }
 function show(p,reviewing){
  form.hidden=!reviewing
  el('previewInfo').hidden=reviewing
  el('reviewHeading').textContent=reviewing?'Review submission':'Plugin preview'
  el('reviewName').textContent=p?.name??'Preview unavailable'
  el('reviewMeta').textContent=p?'@'+p.author+' · '+p.id+' · v'+p.version+(isStage(p)?' · Pixel Office · '+stageTitle(p.scene.stage):''):''
  el('reviewDescription').textContent=p?.description??'Ask the creator for a fresh link.'
  el('previewJSON').textContent=p?JSON.stringify(p,null,2):''
  draw(el('reviewCanvas'),p?.scene)
  modal.showModal()
  modal.scrollTop=0
 }
 async function update(){
  const token=++revision
  next.removeAttribute('href')
  next.setAttribute('aria-disabled','true')
  el('long').hidden=true
  message(error,'')
  el('payload').value=''
  if(!el('consent').checked){status.textContent='Confirm permission to continue.';return}
  status.textContent='Preparing your submission…'
  try{
   const draft=await prepareSubmission(item,plugins,form.elements.source.value.trim(),form.elements.setup.value)
   if(token!==revision)return
   el('payload').value=draft.body
   el('long').hidden=draft.prefilled
   next.href=draft.url
   next.setAttribute('aria-disabled','false')
   status.textContent=draft.prefilled?'The next step opens a prefilled GitHub issue.':'Paste the copied text before choosing Create.'
  }catch(e){
   if(token===revision){message(error,e.message);status.textContent=''}
  }
 }
 function review(p){
  proposedCatalog(p,plugins)
  item=p
  form.reset()
  el('login').textContent='@'+p.author
  el('feedNotes').hidden=p.scene.type!=='feed'
  update()
  show(p,true)
 }
 form.oninput=update
 form.onsubmit=e=>e.preventDefault()
 next.onclick=()=>{
  if(next.hasAttribute('href'))status.textContent='Finish on GitHub. Your issue becomes public only when you choose Create.'
 }
 el('copyIssue').onclick=async()=>{
  const area=el('payload')
  try{
   await navigator.clipboard.writeText(area.value)
   status.textContent='Copied. Paste into the issue description on GitHub.'
  }catch{
   area.parentElement.open=true
   area.focus();area.select()
   status.textContent='Copy the selected text and paste it into GitHub.'
  }
 }
 el('upload').onclick=()=>file.click()
 file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  message(el('fileError'),'')
  try{
   if(f.size>65000)throw Error('Choose a plugin JSON file under 65 KB.')
   review(JSON.parse(await f.text()))
  }catch(e){
   message(el('fileError'),e instanceof SyntaxError?'Choose a valid JSON plugin listing.':e.message)
  }finally{file.value=''}
 }
 modal.addEventListener('close',()=>{
  if(modal.open)return
  revision++
  form.reset()
  next.removeAttribute('href')
  el('payload').value=''
  if(location.hash.startsWith('#preview/'))history.replaceState(null,'','#create')
 })
 async function route(){
  if(!location.hash.startsWith('#preview/'))return
  const hash=location.hash
  const p=await decodePreview(hash.slice(9)).catch(()=>null)
  if(location.hash===hash)show(p,false)
 }
 return {review,route}
}
