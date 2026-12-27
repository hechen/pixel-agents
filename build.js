import {execFileSync} from 'node:child_process'
import { build } from 'esbuild'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { nightScene } from './art/night.js'
import { bytes } from './art/packs.js'
import { gif } from './art/frames.js'
mkdirSync('dist',{recursive:true})
await build({entryPoints:['art/activity.js'],bundle:true,format:'iife',globalName:'SessionEvents',platform:'neutral',target:'safari17',outfile:'dist/Activity.js'})
const {outputFiles:[js]}=await build({entryPoints:['studio/app.js'],bundle:true,minify:true,write:false,platform:'browser'})
const read=p=>readFileSync(p,'utf8')
writeFileSync('dist/Studio.html',read('studio/index.html').replace('/*STUDIO*/',read('studio/studio.css')).replace('/*MARKET*/',read('studio/market.css')).replace('/*BUNDLE*/',()=>js.text)+'\n<!-- gifenc\n'+read('node_modules/gifenc/LICENSE.md')+'-->')
for(const id of ['codex','claude','team'])for(const state of ['work','done','error'])writeFileSync('dist/'+id+'-'+state+'.gif',gif(id,state))
for(const mode of ['drift','black'])writeFileSync('dist/night-'+mode+'.gif',bytes(nightScene(mode)))
// Explicit allowlist keeps personal configuration, dependencies and editor files out.
const sdk=execFileSync('zip',['-q','-X','-','sdk/README.md','sdk/package.json','sdk/package-lock.json','sdk/tsconfig.json',
  'sdk/src/index.ts','sdk/src/office.js','sdk/examples/office.ts','sdk/test/office.test.ts','sdk/src/protocol.js','sdk/src/registry.js','sdk/src/stages.js','sdk/submit.mjs','sdk/from-pack.mjs','sdk/examples/card.json','sdk/examples/desk.ts','sdk/examples/tide.ts','sdk/examples/stats-face.js','sdk/test/feed.test.ts','sdk/test/registry.test.ts'])
writeFileSync('dist/PixelDesk-SDK.zip',sdk)
const {outputFiles:[code]}=await build({entryPoints:['site/show.js'],bundle:true,minify:true,write:false,platform:'browser',define:{SDK_ARCHIVE:JSON.stringify(sdk.toString('base64')),STUDIO_PAGE:JSON.stringify(read('dist/Studio.html'))}})
const font='node_modules/@fontsource-variable/dm-sans/'
const css=read('site/style.css').replace('FONTDATA',readFileSync(font+'files/dm-sans-latin-wght-normal.woff2').toString('base64'))
const website=read('site/index.html')
  .replaceAll('DOWNLOAD','https://github.com/hechen/pixel-desk/releases/latest/download/PixelDesk-macOS.zip')
  .replace('/*CSS*/',()=>css)
  .replace('/*SITE*/',()=>code.text.replaceAll('</script','<\\/script'))
  +'\n<!-- DM Sans\n'+read(font+'LICENSE')+'-->'
writeFileSync('dist/index.html',website)
writeFileSync('dist/Marketplace.html',website.replace('class="hero"','class="hero" hidden').replace('href="#top"','href="./index.html"'))
