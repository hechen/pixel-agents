// Run from the repo root with Node 24+. No tokens, package installs or clock needed.
import { serve } from '../sdk/src/index.ts'

const repo = 'hechen/pixel-agents'
const query = new URLSearchParams({ q: `repo:${repo} is:pr is:merged`, per_page: '1' })
let nextCheck = 0
let card = { type: 'card', label: 'GITHUB', value: 'CHECKING', accent: 'cyan' }

async function github(path) {
  const response = await fetch('https://api.github.com/' + path, {
    headers: { 'User-Agent': 'PixelAgents-Readme' },
    signal: AbortSignal.timeout(8000)
  })
  if (!response.ok) throw Error(`GitHub returned HTTP ${response.status}`)
  return response.json()
}

function count(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('Missing count')
  return n > 99999 ? '99K+' : String(n)
}

async function refresh() {
  nextCheck = Date.now() + 15 * 60 * 1000
  try {
    const [project, prs] = await Promise.all([
      github('repos/' + repo),
      github('search/issues?' + query)
    ])
    if (prs.incomplete_results) throw Error('Incomplete search results')
    card = {
      type: 'card',
      label: 'STARS ' + count(project.stargazers_count),
      value: 'MERGED ' + count(prs.total_count),
      accent: 'gold'
    }
  } catch (error) {
    console.warn(error.message)
    card = { type: 'card', label: 'GITHUB', value: 'UNAVAILABLE', accent: 'red' }
  }
}

// The display can poll every ten seconds. Keep GitHub requests off that path.
await refresh()
serve(() => {
  if (Date.now() >= nextCheck) void refresh()
  return card
}, 43793)
