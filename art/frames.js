import gifenc from 'gifenc'
export const colors = [
  '000000','fff4da','152038','344573','849ac7','c5e6ff','ff7390','ffbe50',
  '51e8ff','2972cb','ff9354','d54937','e09bff','8249da','69f3bc','189780',
  'ff82be','ce407f','c2ed6f','54953a','ffe47d','e18423','a3aaff','5755c4'
].map(s=>'#'+s)
const palette = colors.map(hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)))
export const agents = {
  codex: ['CODEX', 'bot',8], claude:['CLAUDE','fox',10], main:['MAIN','cat',20],
  designer:['DESIGNER','bunny',16], reviewer:['REVIEWER','owl',12],
  release:['RELEASE','frog',18], writer:['WRITER','bear',14],
  feedback:['FEEDBACK','squid',22], crestodian:['CREST','crown',8]
}
export const states = {idle:['IDLE',5],work:['WORK',8],test:['TEST',12],wait:['WAIT',7],done:['DONE',14],error:['ERROR',6]}
const glyph = {'°':'25200','%':'51245',
 '.':'00002',',':'00024',':':'02020','/':'11244','+':'02720',"'":'22000','&':'25256',
 A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',G:'34553',H:'55755',
 I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'65755',O:'25552',P:'65644',
 Q:'25573',R:'65655',S:'34216',T:'72222',U:'55557',V:'55552',W:'55775',X:'55255',Y:'55222',Z:'71247',
 '?':'25102','!':'22202','0':'75557','1':'26227','2':'71247','3':'71317','4':'55711',
 '5':'74617','6':'34757','7':'71122','8':'75757','9':'75716',' ':'00000','-':'00700'
}
export function drawText(f,x,y,str,c){
 for(const ch of str){
  const g=glyph[ch]??glyph['?']
  for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(x+i>=0&&x+i<52&&(+g[j]&(4>>i)))f[(y+j)*52+x+i]=c
  x+=4
 }
}
export function frame(id,state,t,label){
 const a=agents[id], s=states[state]
 if((id!=='team'&&!Object.hasOwn(agents,id))||!Object.hasOwn(states,state)) throw Error('Unknown agent or activity')
 const buf=new Uint8Array(52*16)
 const dot=(x,y,c)=>{if(x>=0&&x<52&&y>=0&&y<16)buf[y*52+x]=c}
 function box(x,y,w,h,c){for(let i=0;i<w;i++)for(let j=0;j<h;j++)dot(x+i,y+j,c)}
 const text=(...args)=>drawText(buf,...args)
 function sparkle(x,y,n,c){
   if(n<6)dot(x,y,c)
   if(n>=2&&n<=4){box(x-1,y,3,1,c);box(x,y-1,1,3,c);dot(x,y,1)}
 }
 function actor(name,x,n){
   const [,kind,c]=agents[name], sh=c+1
   const happy=state==='done', rest=state==='idle', alert=state==='wait', bad=state==='error'
   const y=happy?[5,4,3,3,4,5,6,5,5,5,5,5][n%12]:5+Number(rest?n%12>=6:n%8===6)
   const cx=x+(bad?[0,-1,1,0,0,0,0,0][n%8]:0)
   const b=(dx,dy,w,h,color)=>box(cx+dx,y+dy,w,h,color)
   const p=(dx,dy,color)=>dot(cx+dx,y+dy,color)
   // Feet and shaded torso, behind the head.
   box(x-4,11,9,4,sh);box(x-2,12,5,3,c)
   box(x-4,15,3,1,c);box(x+2,15,3,1,c)
   for(const d of [-1,1]){
     const u=d*4
     switch(kind){
       case 'bot': b(d*6,2,1,3,sh);break
       case 'bunny':b(d*3-1,-4,3,6,c);b(d*3,-3,1,3,1);break
       case 'fox':case 'cat':case 'owl':
         b(u-1,-1,3,3,c);b(u+(d<0?-1:0),-2,2,2,c);p(u+d,-3,c);p(u,-1,kind==='owl'?sh:6);break
       case 'frog':case 'bear':b(u-1,-2,3,4,c);p(u,-2,sh);break
       case 'crown':b(u,-2,1,3,20);b(u-d,-1,1,2,7);break
       case 'squid':b(u,0,1,2,sh);break
     }
   }
   if(kind==='bot'){b(0,-2,1,3,sh);b(-1,-3,3,2,n%8<4?7:6);p(0,-3,1)}
   if(kind==='crown'){b(-4,0,9,1,7);b(-1,-1,3,2,20);p(0,-2,20);p(0,-1,6)}
   b(-4,0,9,8,sh);b(-5,1,11,6,c);b(-4,0,9,7,c);b(-3,0,4,1,kind==='crown'?7:1)
   if(kind==='bot'){b(-4,2,9,4,2);b(-3,1,7,1,sh)}
   if(kind==='fox'||kind==='bear'){b(-4,4,9,2,1);b(-3,5,7,2,1)}
   if(kind==='squid'){for(let j=-4;j<=4;j+=2)b(j,7,1,1+((n+j+4)%4<2?1:0),c)}
   for(const d of [-1,1]){
     const u=d*2, ink=kind==='bot'?8:0
     if(kind==='owl'||kind==='frog'){b(u-1,2,3,4,1);p(u,3,0)}
     if(happy){p(u,2,ink);p(u-1,3,ink);p(u+1,3,ink)}
     else if(n===9||rest&&n<9)b(u-1,4,2,1,ink)
     else if(bad){p(u,3,ink);p(u+d,2,ink);p(u+d,4,ink)}
     else b(u+(alert&&n%12>5?1:0),alert?2:3,1,2,ink)
     if(kind!=='bot')p(d*4,5,kind==='bunny'?17:6)
   }
   if(kind!=='bot')p(0,5,kind==='owl'?7:2)
   if(happy){for(const d of [-1,1])b(d*6-1,n%6<3?4:6,2,2,c)}
   else if(state==='work'||state==='test'){
     // An alternating pair of paws above the laptop bezel.
     box(x-7,15,15,1,4)
     for(const d of [-1,1])box(x+(d===1?4:-6),12-Number((n%4<2)===(d===1)),3,2,1)
     box(x-4,11,9,4,3);box(x-4,11,9,1,5);box(x-1,13,3,1,state==='test'?12:c)
   } else {box(x-5,12,2,2,1);box(x+4,12,2,2,1)}
 }
 if(id==='team'){
   actor('main',8,t);actor('codex',26,(t+5)%24);actor('designer',43,(t+10)%24)
   sparkle(16,4,t%12,20);sparkle(34,7,(t+6)%12,14)
 }else{
   actor(id,8,t)
   if(label!==undefined&&!/^[A-Z0-9 -]{1,8}$/.test(label))throw Error('Use 1–8 uppercase letters, digits, spaces or dashes')
   text(20,2,label??a[0],a[2]);text(20,9,s[0],1)
   switch(state){
     case 'work':
       for(let j=0;j<3;j++)box(39+j*4,12-Number((t+12-j*2)%12<3),2,2,(t+12-j*2)%12<4?8:3)
       break
     case 'idle':text(39,9-Math.floor(t/8),'Z',4);text(44,7-Math.floor(t/8),'Z',5);break
     case 'test':
       for(let j=0;j<4;j++){let h=[2,3,5,4,2,1][(t+j)%6];box(39+j*3,14-h,2,h,j===2?14:12)}
       break
     case 'wait':text(42,9-Number(t%8<4),'?',7);sparkle(16,3,t%12,20);break
     case 'done':
       for(const [dx,dy] of [[0,2],[1,3],[2,4],[3,3],[4,2],[5,1],[6,0]])box(40+dx,9+dy,2,1,14)
       sparkle(2,3,t%12,20);sparkle(15,6,(t+6)%12,14);break
     case 'error':text(43,9,'!',t%12<8?6:11);text(47,9,'!',t%12<8?6:11);break
   }
 }
 return buf
}
export function gif(id,state,label){
 return encode(Array.from({length:24},(_,t)=>frame(id,state,t,label)),130)
}
export function encode(frames,delay){
 const g=gifenc.GIFEncoder()
 frames.forEach((f,i)=>g.writeFrame(f,52,16,{palette:i===0?palette:undefined,delay,repeat:0}))
 g.finish()
 return g.bytes()
}
