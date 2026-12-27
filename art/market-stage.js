import {stageArt} from '../sdk/src/stages.js'
import {sessionFace} from './sessions.js'

export function stagePreview(scene){
 const activity=scene.stage
 const state=['done','idle','error'].includes(activity)?activity:'work'
 return sessionFace({agent:'codex',slot:1,state,activity},null,'DEMO',0,1,stageArt(scene))
}
