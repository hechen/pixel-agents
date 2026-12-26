// Node 24+. Public GitHub.com repositories only. No credentials required.
import {serve} from '../sdk/src/index.ts'
import {statsSource} from './stats-source.mjs'
import {statsScene} from '../sdk/examples/stats-face.js'

const getStats = statsSource(process.argv[2] || 'hechen/pixel-agents')
async function scene() {
  try { return statsScene(await getStats()) }
  catch (error) {
    console.error(error.message)
    return {type:'card', label:'GITHUB STATS', value:'UNAVAILABLE', accent:'red'}
  }
}
await scene()
serve(scene,43794)
