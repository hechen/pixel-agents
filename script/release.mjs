// Maintainer CLI. Keep signing and release credentials off hosted runners.
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {project} from './publication.mjs'

const execute=(tool,...args)=>execFileSync(tool,args,{encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim()
export function release(mode,number,command=execute){
 const git=(...args)=>command('git',...args)
 const api=path=>JSON.parse(command('gh','api','repos/'+project+path))
 const check=(ok,message)=>{if(!ok)throw Error(message)}
 const version=ref=>JSON.parse(git('show',ref+':package.json')).version
 const build=ref=>Number(git('show',ref+':script/build_and_run.sh').match(/<key>CFBundleVersion<\/key><string>(\d+)<\/string>/)?.[1])

 check(mode==='pr'&&!number||['verify','tag'].includes(mode)&&/^[1-9]\d*$/.test(number),
  'Usage: node script/release.mjs pr | verify PR_NUMBER | tag PR_NUMBER')
 check(!git('status','--porcelain'),'Use a clean release worktree.')
 const remote=git('remote','get-url','--push','--all','origin')
 check(['git@github.com:'+project,'https://github.com/'+project].includes(remote.replace(/\.git$/,'')),
  'Expected the Pixel Desk repository as origin.')
 const sha=git('rev-parse','HEAD')
 const v=version(sha)
 check(/^\d+\.\d+\.\d+$/.test(v),'Expected a stable version.')
 const lock=JSON.parse(git('show',sha+':package-lock.json'))
 check(lock.version===v&&lock.packages[''].version===v,'Update the lockfile version.')
 const tag='v'+v
 const branch='release/'+tag
 let base
 if(mode==='pr'){
  check(git('branch','--show-current')===branch,'Prepare the release on '+branch)
  base=api('/git/ref/heads/main').object.sha
  git('merge-base','--is-ancestor',base,sha)
 }else{
  const pr=api('/pulls/'+number)
  check(pr.merged&&pr.base.ref==='main'&&pr.head.ref===branch&&pr.head.repo?.full_name===project&&
   pr.merge_commit_sha===sha,'Check out the merged '+branch+' PR commit.')
  base=sha+'^1'
  const main=api('/git/ref/heads/main').object.sha
  if(main!==sha)check(api('/compare/'+sha+'...'+main).status==='ahead','Release is outside main.')
  for(const file of ['registry.yml','mac.yml']){
   const runs=api('/actions/workflows/'+file+'/runs?branch=main&event=push&head_sha='+sha+'&per_page=1')
   const run=runs.workflow_runs[0]
   check(run?.head_sha===sha&&run.status==='completed'&&run.conclusion==='success',
    'Wait for a successful main run of '+file+' on '+sha)
  }
 }
 const old=version(base).split('.').map(Number)
 const parts=v.split('.').map(Number)
 const first=parts.findIndex((n,i)=>n!==old[i])
 check(first>=0&&parts[first]>old[first]&&build(sha)>build(base),'Increase both the version and build number.')
 check(!git('ls-remote','--tags',remote,'refs/tags/'+tag),'Release tag already exists.')
 if(mode==='pr'){
  git('push',remote,sha+':refs/heads/'+branch)
  console.log(command('gh','pr','create','--repo',project,'--base','main','--head',branch,
   '--title','Prepare Pixel Desk '+v+' ('+build(sha)+')','--body',
   'Release candidate '+sha+'. Merge after mac and check pass. Sign the verified merge commit on the release Mac.'))
 }else if(mode==='tag'){
  git('push',remote,sha+':refs/tags/'+tag)
  console.log('Tagged '+sha+' as '+tag)
 }else console.log('Verified '+tag+' ('+build(sha)+') at '+sha)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 process.chdir(fileURLToPath(new URL('../',import.meta.url)))
 try{release(process.argv[2],process.argv[3])}catch(error){console.error(error.message);process.exitCode=1}
}
