import {serve} from '../src/index.ts'

// The host asks for a fresh card every ten seconds. No token or clock IP.
serve(()=>{
  const now=new Date()
  const minutes=now.getHours()*60+now.getMinutes()
  return {type:'card',label:'DAY PROGRESS',value:Math.floor(100*minutes/1440)+'% OF DAY',
    accent:'gold',progress:minutes/1440}
})
