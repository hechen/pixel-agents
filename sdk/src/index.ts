import {createServer} from 'node:http'
import {validate,endpoint} from './protocol.js'
export {validate,endpoint}
export type Accent = 'cyan'|'gold'|'green'|'pink'|'red'|'violet'
export type Card = {type:'card',label:string,value:string,progress?:number,accent?:Accent}
export type Animation = {type:'frames',frames:string[],delay:number}
export type Scene = Card|Animation
export type Packet = Scene & {version:1,expires:number}
export function packet(scene:Scene,ttlSeconds=45):Packet{
  const result:Packet={...scene,version:1,expires:Date.now()+ttlSeconds*1000}
  validate(result)
  return result
}
export function frame(pixel:(x:number,y:number)=>number):string{
  let result=''
  for(let y=0;y<16;y++)for(let x=0;x<52;x++){
    const index=pixel(x,y)
    if(!Number.isInteger(index)||index<0||index>15)throw Error('Palette index must be 0…15')
    result+=index.toString(16)
  }
  return result
}
export function serve(render:()=>Scene|Promise<Scene>, port=43791){
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port')
  const host='127.0.0.1:'+port
  const server=createServer(async(req,res)=>{
    if(req.headers.host!==host||req.headers.origin||req.method!=='GET'||(req.url!==endpoint&&req.url!=='/pixel-agents/v1')){
      res.writeHead(404).end()
      return
    }
    try{
      const json=JSON.stringify(packet(await render()))
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(json)
    }catch{
      res.writeHead(503).end()
    }
  })
  return server.listen(port,'127.0.0.1',()=>console.error('Pixel Desk feed http://'+host+endpoint))
}
