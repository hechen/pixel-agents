export function repository(input) {
  const name = input.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'')
  if (!/^[a-z\d][a-z\d-]{0,38}\/[a-z\d_.-]{1,100}$/i.test(name) || name.includes('..') || name.endsWith('/.'))
    throw Error('Use owner/name or a GitHub.com repository URL.')
  return name
}

export async function readStats(input, request = fetch) {
  const repo = repository(input)
  async function get(path) {
    const response = await request('https://api.github.com/'+path, {
      headers:{'User-Agent':'PixelAgents-Stats'}, redirect:'error', signal:AbortSignal.timeout(8000)
    })
    if (!response.ok) throw Error('GitHub returned HTTP '+response.status+'. Check the public repo name and API limits.')
    return response.json()
  }
  async function openCount(type) {
    const params = new URLSearchParams({q:'repo:'+repo+' is:open is:'+type, per_page:'1'})
    const result = await get('search/issues?'+params)
    if (result.incomplete_results !== false) throw Error('Incomplete GitHub search.')
    return result.total_count
  }
  const project = await get('repos/'+repo)
  const [prs,issues] = await Promise.all([openCount('pr'),openCount('issue')])
  const result = {stars:project.stargazers_count,forks:project.forks_count,prs,issues}
  if (Object.values(result).some(n=>!Number.isSafeInteger(n)||n<0)) throw Error('Missing GitHub count.')
  return result
}

// Cache per companion process. A display poll never causes a burst of GitHub calls.
export function statsSource(input, read = readStats) {
  const repo = repository(input)
  let next = 0, pending, result
  return async () => {
    if (pending) return pending
    if (Date.now() < next) {
      if (!result) throw Error('GitHub is unavailable. Retrying in five minutes.')
      return result
    }
    pending = read(repo).then(data => {
      next = Date.now()+900000
      result = data
      return data
    }).catch(error => {
      result = undefined
      next = Date.now()+300000
      throw error
    }).finally(()=>{ pending = undefined })
    return pending
  }
}
