// Interpret only local lifecycle fields. Never log or forward a record.
export function event(agent,r) {
 if(agent==='codex' && r.type==='event_msg'){
   switch(r.payload?.type){
    case 'task_started':case 'item_completed':case 'token_count':return 'work'
    case 'task_complete':return 'done'
    case 'turn_aborted':case 'error':return 'error'
   }
 }
 if(agent==='claude'){
   if(r.isMeta)return
   if(r.type==='user'&&Array.isArray(r.message?.content)&&r.message.content.some(c=>c?.type==='text'&&/^\[Request interrupted by user(?: for tool use)?\]$/.test(c.text)))return 'error'
   if(r.type==='user'||r.type==='api-request')return 'work'
   if(r.type==='assistant')return r.isApiErrorMessage?'error':r.message?.stop_reason&&!['tool_use','pause_turn'].includes(r.message.stop_reason)?'done':'work'
 }
}
// Only fixed categories leave this helper. Never copy identifiers or free text.
function tool(name,input){
 if(typeof name!=='string')return 'tools'
 if(name.startsWith('mcp'))return 'tools'
 if(/^(edit|multiedit|write|notebookedit|apply_patch)$/i.test(name))return 'editing'
 if(/^(read|read_file|list_dir)$/i.test(name))return 'reading'
 if(/^(grep|glob|websearch|webfetch|search_query|search)$/i.test(name))return 'search'
 if(/^(update_plan|todowrite|enterplanmode)$/i.test(name))return 'planning'
 if(!/^(bash|exec_command|shell_command|shell)$/i.test(name))return 'tools'
 try{
   const opts=typeof input==='string'?JSON.parse(input):input
   const cmd=String(opts?.cmd??opts?.command??'').trim().slice(0,256)
   if(/^(?:pytest|jest|vitest|xcodebuild\b[^;&|]*\btest|node --test|(?:npm|yarn|pnpm|swift|go|cargo|bun) (?:run )?test)\b/.test(cmd))return 'testing'
   if(/^(?:make|xcodebuild|(?:npm|pnpm|yarn|swift|go|cargo|bun) (?:run )?build)\b/.test(cmd))return 'building'
   if(/^git\b/.test(cmd))return 'git'
   if(/^(?:rg|grep|find)\b/.test(cmd))return 'search'
   if(/^(?:cat|head|tail|ls|wc)\b/.test(cmd))return 'reading'
 }catch{}
 return 'terminal'
}
export function activityOf(agent,r){
 if(agent==='claude'){
   if(r.isMeta)return
   if(r.type==='user'&&!r.message?.content?.some?.(i=>i.type==='tool_result'))return 'working'
   if(r.type!=='assistant'||!Array.isArray(r.message?.content))return
   const call=r.message.content.findLast(c=>c.type==='tool_use')
   if(call)return tool(call.name,call.input)
   if(r.message.content.some(c=>c.type==='thinking'))return 'thinking'
   if(r.message.content.some(c=>c.type==='text'))return 'writing'
 }else{
   const p=r.payload
   if(r.type==='response_item'){
     if(['function_call','custom_tool_call'].includes(p?.type))return tool(p.name,p.arguments)
     if(p?.type==='reasoning')return 'thinking'
     if(p?.type==='message'&&p.role==='assistant')return 'writing'
   }
   if(r.type==='event_msg'){
     if(p?.type==='task_started')return 'working'
     if(p?.type==='patch_apply_begin')return 'editing'
     if(p?.type==='web_search_begin')return 'search'
     if(p?.type==='exec_command_begin')return 'terminal'
   }
 }
}
export class SessionState {
 constructor(identity){this.identity=identity}
 sessions=new Map()
 seats=new Map()
 ingest(key,agent,state,time,activity){
   if(!state)return
   const old=this.sessions.get(key)
   if(old&&time<old.time)return
   if(old&&old.state!=='work'&&!activity&&state==='work')return
   let seat=this.seats.get(key)
   if(!seat){
     const taken=new Set(Array.from(this.seats.values()).filter(s=>s.agent===agent).map(s=>s.slot))
     let slot=1
     while(taken.has(slot))slot++
     seat={agent,id:this.identity(key),slot}
     this.seats.set(key,seat)
   }
   seat.until=time+600000
   this.sessions.set(key,{agent,state,time,activity:activity??(old?.state==='work'?old.activity:null)??'working'})

 }
 current(now,detailed=false){
   for(const [key,seat] of this.seats)if(seat.until<=now)this.seats.delete(key)
   const recent=new Map()
   const busy=new Set()
   let last
   for(const [key,r] of this.sessions){
     const longTool=['testing','building'].includes(r.activity)
     if(now-r.time>=(r.state==='work'?(longTool?540000:240000):8000)){this.sessions.delete(key);continue}
     if(r.state==='work')busy.add(r.agent)
     else {
       if(!last||r.time>=last.time)last=r
       if(!recent.has(r.agent)||r.time>=recent.get(r.agent).time)recent.set(r.agent,r)
     }
   }
   const classic=busy.size?(busy.size>1?'team':[...busy][0])+' work':last?last.agent+' '+last.state:'clock'
   const pose=agent=>busy.has(agent)?'work':recent.get(agent)?.state??'idle'
   if(detailed==='sessions'){
     const sessions=[]
     for(const [key,r] of this.sessions){
       const {id,slot}=this.seats.get(key)
       const activity=r.state==='work'?(now-r.time>=60000&&!['testing','building'].includes(r.activity)?'waiting':r.activity):r.state
       sessions.push({id,slot,agent:r.agent,state:r.state,activity})
     }
     for(const [key,{id,slot,agent}] of this.seats){
       if(sessions.length>=128)break
       if(!this.sessions.has(key))sessions.push({id,slot,agent,state:'idle',activity:'idle'})
     }
     return JSON.stringify({v:1,classic,codex:pose('codex'),claude:pose('claude'),sessions:sessions.slice(0,128)})
   }
   return detailed?[classic,pose('codex'),pose('claude')].join('|'):classic
 }
}

// Called in an isolated JavaScriptCore context. Keys are already opaque IDs.
export function makeTracker(started){
 const tracker=new SessionState(id=>id)
 return {
   ingest(id,agent,lines,now){
     for(const line of lines.split('\n')){
       if(!line)continue
       try{
         const record=JSON.parse(line), time=Date.parse(record.timestamp)
         if(time<started||!Number.isFinite(time)||time>now+1000)continue
         const category=activityOf(agent,record)
         tracker.ingest(id,agent,event(agent,record)??(category?'work':null),time,category)
       }catch{}
     }
   },
   snapshot(now){return tracker.current(now,'sessions')}
 }
}
