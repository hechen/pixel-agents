import {deflateSync} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
import {colors,frame} from '../art/frames.js'
const face=frame('codex','work',3)
const palette=colors.map(c=>Buffer.from(c.slice(1),'hex'))
mkdirSync('dist/Pixel.iconset',{recursive:true})
const int=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(type,data){
 const body=Buffer.concat([Buffer.from(type),data])
 let crc=-1
 for(const v of body){crc^=v;for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1}
 return Buffer.concat([int(data.length),body,int((~crc)>>>0)])
}
for(const size of [16,32,128,256,512])for(const scale of [1,2]){
 const n=size*scale,raw=Buffer.alloc(n*(4*n+1))
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=(x+.5)*22/n,v=(y+.5)*22/n
   if(Math.hypot(Math.max(0,Math.abs(u-11)-5.4),Math.max(0,Math.abs(v-11)-5.4))>4)continue
   const i=Math.floor(u-2.5),j=Math.floor(v-2.5)
   const c=i>=0&&i<17&&j>=0&&j<16?face[52*j+i]:0
   const k=(n*4+1)*y+1+x*4
   if(c)palette[c].copy(raw,k)
   else {raw[k]=37-v;raw[k+1]=43-v;raw[k+2]=56-v}
   raw[k+3]=255
 }
 const bytes=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(n),int(n),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
 writeFileSync('dist/Pixel.iconset/icon_'+size+'x'+size+(scale===2?'@2x':'')+'.png',bytes)
}
