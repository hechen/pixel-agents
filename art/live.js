import {pluginSpec,pluginFace,sample,readPlugin,card} from './plugins.js'
import {bigNumber} from './numbers.js'
import {drawText} from './frames.js'
import {blank,sequence,pack,bytes} from './packs.js'
export const cities=[
 ['Seattle','SEA','America/Los_Angeles',47.61,-122.33],['Bellevue','BEL','America/Los_Angeles',47.61,-122.2],
 ['Portland','PDX','America/Los_Angeles',45.52,-122.68],['San Francisco','SFO','America/Los_Angeles',37.77,-122.42],
 ['Los Angeles','LAX','America/Los_Angeles',34.05,-118.24],['Vancouver','YVR','America/Vancouver',49.28,-123.12],
 ['Anchorage','ANC','America/Anchorage',61.22,-149.9],['Honolulu','HNL','Pacific/Honolulu',21.31,-157.86],
 ['Phoenix','PHX','America/Phoenix',33.45,-112.07],['Denver','DEN','America/Denver',39.74,-104.99],
 ['Chicago','CHI','America/Chicago',41.88,-87.63],['Austin','AUS','America/Chicago',30.27,-97.74],
 ['New York','NYC','America/New_York',40.71,-74.01],['Boston','BOS','America/New_York',42.36,-71.06],
 ['Toronto','YYZ','America/Toronto',43.65,-79.38],['Mexico City','MEX','America/Mexico_City',19.43,-99.13],
 ['São Paulo','SAO','America/Sao_Paulo',-23.55,-46.63],['London','LON','Europe/London',51.51,-0.13],
 ['Paris','PAR','Europe/Paris',48.86,2.35],['Amsterdam','AMS','Europe/Amsterdam',52.37,4.9],
 ['Berlin','BER','Europe/Berlin',52.52,13.41],['Rome','ROM','Europe/Rome',41.9,12.5],
 ['Dubai','DXB','Asia/Dubai',25.2,55.27],['New Delhi','DEL','Asia/Kolkata',28.61,77.21],
 ['Bangkok','BKK','Asia/Bangkok',13.76,100.5],['Singapore','SIN','Asia/Singapore',1.35,103.82],
 ['Beijing','BJS','Asia/Shanghai',39.9,116.41],['Shanghai','SHA','Asia/Shanghai',31.23,121.47],
 ['Shenzhen','SZX','Asia/Shanghai',22.54,114.06],['Guangzhou','CAN','Asia/Shanghai',23.13,113.26],
 ['Hangzhou','HGH','Asia/Shanghai',30.27,120.15],['Chengdu','CTU','Asia/Shanghai',30.57,104.07],
 ['Hong Kong','HKG','Asia/Hong_Kong',22.32,114.17],['Taipei','TPE','Asia/Taipei',25.03,121.57],
 ['Seoul','SEL','Asia/Seoul',37.57,126.98],['Tokyo','TYO','Asia/Tokyo',35.68,139.69],
 ['Osaka','OSA','Asia/Tokyo',34.69,135.5],['Sydney','SYD','Australia/Sydney',-33.87,151.21],
 ['Melbourne','MEL','Australia/Melbourne',-37.81,144.96],['Auckland','AKL','Pacific/Auckland',-36.85,174.76],
 ['Cairo','CAI','Africa/Cairo',30.04,31.24],['Cape Town','CPT','Africa/Johannesburg',-33.92,18.42]
].map(([name,id,zone,lat,lon])=>({name,id,zone,lat,lon}))
export function city(id){
 const c=cities.find(x=>x.id===id)
 if(!c)throw Error('Choose a city.')
 return c
}
export function spec(d){
 if(d.kind==='day')return {kind:'day'}
 if(d.kind==='plugin')return pluginSpec(d)
 if(d.kind==='weather'&&['C','F'].includes(d.unit)&&['temp','wind','humidity'].includes(d.view))return {kind:'weather',id:city(d.id).id,unit:d.unit,view:d.view}
 if(d.kind==='world'&&['pair','date'].includes(d.view))return {kind:'world',id:city(d.id).id,other:city(d.other).id,view:d.view}
 if(d.kind==='countdown'&&Number.isSafeInteger(d.target)&&d.target>0&&d.target<8640000000000000&&/^[A-Z0-9 .!?-]{1,12}$/.test(d.label))return {kind:'countdown',label:d.label,target:d.target}
 throw Error('Check your live display settings.')
}
const pad=n=>String(n).padStart(2,'0')
const formatters=new Map()
export function local(id,now){
 const z=city(id).zone
 if(!formatters.has(z))formatters.set(z,new Intl.DateTimeFormat('en-US',{timeZone:z,weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))
 const p=Object.fromEntries(formatters.get(z).formatToParts(now).map(({type,value})=>[type,value]))
 return {time:p.hour+':'+p.minute,date:p.weekday.toUpperCase()+' '+p.month+'/'+p.day,day:Date.UTC(+p.year,+p.month-1,+p.day)/86400000,isDay:+p.hour>=7&&+p.hour<19}
}
function put(f,x,y,c){if(x>=0&&x<52&&y>=0&&y<16)f[Math.round(y)*52+Math.round(x)]=c}
function disc(f,x,y,r,c){
 for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(i*i+j*j<=r*r)put(f,x+i,y+j,c)
}
function sky(f,x,y,day,t){
 if(day){
   disc(f,x,y,1,7)
   for(let i=0;i<4;i++){const a=Math.PI/2*i+(t<6?0:.7854);put(f,x+3*Math.cos(a),y+3*Math.sin(a),20)}
 }else{
   disc(f,x,y,2,22);disc(f,x+1,y-1,2,0);put(f,x+2,y-2,t<6?1:4)
 }
}
export function remaining(target,now){
 const minutes=Math.max(0,Math.ceil((target-now)/60000))
 if(!minutes)return 'TIME UP'
 const days=Math.floor(minutes/1440)
 return (days?Math.min(days,9999)+'D ':'')+pad(Math.floor(minutes/60)%24)+':'+pad(minutes%60)
}
export function timeFace(raw,now=Date.now()){
 const d=spec(raw)
 if(d.kind==='countdown'){
   const text=remaining(d.target,now)
   return pack(sequence(t=>{
     const f=blank()
     drawText(f,26-d.label.length*2,2,d.label,5)
     drawText(f,26-text.length*2,9,text,now>=d.target?14:7)
     if(t<6){put(f,1,11,10);put(f,50,11,10)}
     return f
   },12),160)
 }
 const first=local(d.id,now),other=local(d.other,now)
 return pack(sequence(t=>{
   const f=blank()
   for(const [idx,row] of [first,other].entries()){
     const y=1+8*idx
     if(idx&&d.view==='date'){
       drawText(f,10,y,first.date,14);break
     }
     sky(f,3,y+2,row.isDay,t)
     drawText(f,9,y,idx?d.other:d.id,idx?16:8)
     drawText(f,23,y,row.time,1)
     if(idx&&row.day!==first.day){
       const delta=row.day-first.day
       drawText(f,44,y,(delta>0?'+':'-')+Math.abs(delta),20)
     }
   }
   return f
 },12),160)
}
export function weatherCode(n){
 if(n===0)return 'Clear'
 if(n<=2)return 'Partly cloudy'
 if(n===3)return 'Cloudy'
 if(n<=48)return 'Fog'
 if(n>=95)return 'Thunderstorm'
 if(n>=71&&n<=77||n===85||n===86)return 'Snow'
 return n<60?'Drizzle':'Rain'
}
export function observation(body,now=Date.now()){
 const r=body?.current
 if(!r||![r.time,r.temperature_2m,r.relative_humidity_2m,r.wind_speed_10m,r.weather_code].every(Number.isFinite)||![0,1].includes(r.is_day)||r.time*1000>now+120000||now-r.time*1000>3600000)throw Error('Missing or stale weather')
 return {at:r.time*1000,temp:r.temperature_2m,humidity:r.relative_humidity_2m,wind:r.wind_speed_10m,day:r.is_day===1,condition:weatherCode(r.weather_code)}
}
const cache=new Map(),pending=new Map()
export async function loadWeather(id,force=false,fetcher=fetch){
 const c=city(id),now=Date.now(),old=cache.get(id)
 if(pending.has(id))return pending.get(id)
 if(old&&now<old.next&&(!force||now-old.checked<30000))return old
 const request=(async()=>{
   try{
     const response=await fetcher('https://api.open-meteo.com/v1/forecast?latitude='+c.lat+'&longitude='+c.lon+'&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m&timeformat=unixtime',{signal:AbortSignal.timeout(9000),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
     if(!response.ok)throw Error('Weather unavailable')
     return {...observation(await response.json()),checked:now,next:now+900000}
   }catch{
     return {...(old?.at&&now-old.at<3600000?old:{}),stale:true,checked:now,next:now+120000}
   }
 })()
 pending.set(id,request)
 try{const result=await request;cache.set(id,result);return result}finally{pending.delete(id)}
}
export const cached=id=>cache.get(id)
export function value(d,r){
 if(!r?.at)return 'OFFLINE'
 if(d.view==='humidity')return Math.round(r.humidity)+'%'
 if(d.view==='wind')return Math.round(r.wind*(d.unit==='F' ? .621371 : 1))+(d.unit==='F'?' MPH':' KMH')
 return Math.round(d.unit==='F'?r.temp*1.8+32:r.temp)+'°'+d.unit
}
export function weatherFace(d,r=cached(d.id)){
 return pack(sequence(t=>{
   const f=blank()
   const w=r?.condition||'Unknown'
   if(w==='Clear'||w==='Partly cloudy'){
     const x=w==='Clear'?8:5,y=w==='Clear'?8:5
     disc(f,x,y,4,r.day?20:22)
     if(r.day){
       for(let j=0;j<8;j++){
         const a=(j+t/24)*Math.PI/4;put(f,x+6*Math.cos(a),y+6*Math.sin(a),7)
       }
     }else{disc(f,x+2,y-2,4,0);put(f,12,4,t<12?1:4);put(f,10,7,20)}
   }
   if(w!=='Clear'){
     const y=w==='Partly cloudy'?10:7
     const x=r?.humidity>=99.5||d.view!=='temp'?7+Number(t<12):8+Math.round(Math.sin(t*Math.PI/12))
     disc(f,x-4,y,3,5);disc(f,x,y-2,4,5);disc(f,x+4,y,3,5)
     for(let j=-4;j<=4;j++){put(f,x+j,y+2,4);put(f,x+j,y+3,4)}
     if(['Snow','Drizzle','Rain','Thunderstorm'].includes(w)){
       for(let j=0;j<5;j++){
         const k=(j*2+Math.floor(t/2))%6
         put(f,3+j*3-(k>2?1:0),11+k,w==='Snow'?1:8)
       }
     }
     if(w==='Thunderstorm'&&t%12<7)for(const [dx,dy] of [[9,8],[8,9],[7,10],[8,10],[9,10],[8,11],[7,12],[6,13]])put(f,dx,dy,20)
     if(w==='Fog')for(let j=0;j<9;j++)put(f,x-4+j,13,4)
   }
   if(!r?.at){
     drawText(f,19,2,d.id,8)
     drawText(f,19,9,r?'OFFLINE':'LOADING',r?7:1)
   }else{
     const metric=value(d,r)
     const number=metric.match(/^-?\d+/)[0]
     const humidity=Math.round(r.humidity)+'%'
     const temp=value({...d,view:'temp'},r)
     const sub=r.stale?'OLD':d.view==='temp'?humidity:temp
     drawText(f,18,2,d.id,8)
     const small=sub.length>4?sub.replace('°',''):sub
     drawText(f,Math.max(16,24-small.length*2),9,small,r.stale?7:14)
     if(d.view==='wind'){
       bigNumber(f,number,33,1,18,7,1)
       drawText(f,37,10,d.unit==='F'?'MPH':'KMH',20)
     }else{
       const right=sub.length>3?33:31
       const suffix=d.view==='temp'?'°':'%'
       bigNumber(f,number,right,2,47-right,12,1)
       drawText(f,48,1,suffix,20)
       drawText(f,48,9,d.view==='temp'?d.unit:'H',d.view==='temp'?20:8)
     }
   }
   return f
 },24),140)
}
export function dayProgress(now=new Date()){
 const progress=(now.getHours()*60+now.getMinutes())/1440
 return card('DAY PROGRESS',Math.floor(progress*100)+'% OF DAY',20,progress)
}
export function instant(d){
 if(d.kind==='day')return dayProgress()
 if(d.kind==='plugin')return pluginFace(d,sample(d))
 return d.kind==='weather'?weatherFace(d):timeFace(d)}
export async function renderLive(config){
 const d=spec(JSON.parse(config))
 if(d.kind==='weather')await loadWeather(d.id)
 const scene=d.kind==='plugin'
   ? pluginFace(d,await readPlugin(d,globalThis.webkit?.messageHandlers?.pixel),Date.now(),undefined,true)
   : instant(d)
 return btoa(String.fromCharCode(...bytes(scene)))
}
