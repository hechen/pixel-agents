// Shared by the plugin author and the host. Feed responses carry data only.
export const endpoint='/pixel-agents/v1'
export const accents=['cyan','gold','green','pink','red','violet']
export function validate(packet,now=Date.now()){
 const fail=message=>{throw Error('Pixel feed: '+message)}
 if(!packet||packet.version!==1||typeof packet!=='object'||Array.isArray(packet))fail('expected version 1')
 if(!Number.isSafeInteger(packet.expires)||packet.expires<=now||packet.expires>now+3600000)fail('expiry must be in the next hour')
 const allowed=['version','expires','type']
 if(packet.type==='card'){
   allowed.push('label','value','accent','progress')
   for(const key of ['label','value']){
     const line=packet[key]
     if(typeof line!=='string'||!/^[a-zA-Z0-9 .,:!?+&%°'/-]{1,13}$/.test(line)||!line.trim())fail(key+' must fit 13 supported characters')
   }
   if(packet.accent!==undefined&&!accents.includes(packet.accent))fail('unknown accent')
   if(packet.progress!==undefined&&(!Number.isFinite(packet.progress)||packet.progress<0||packet.progress>1))fail('progress must be 0…1')
 }else if(packet.type==='frames'){
   allowed.push('frames','delay')
   if(!Number.isInteger(packet.delay)||packet.delay<60||packet.delay>1500||packet.delay%10)fail('delay must be 60…1500 ms in 10 ms steps')
   if(!Array.isArray(packet.frames)||packet.frames.length<1||packet.frames.length>32)fail('expected 1…32 frames')
   for(const f of packet.frames)if(typeof f!=='string'||!/^[0-9a-f]{832}$/.test(f))fail('each frame needs 832 lowercase hex pixels')
 }else fail('expected card or frames')
 if(Object.keys(packet).some(k=>!allowed.includes(k)))fail('unexpected field')
 return packet
}
