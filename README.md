<h1 align="center">
  <img src="media/wordmark.svg" width="410" alt="Pixel Agents">
</h1>

<p align="center">
  <strong>I love my Ulanzi TC002. I couldn’t stand the official Mac app.</strong><br>
  So I built Pixel Agents to control all 832 LEDs over Wi-Fi from the Mac menu bar.
</p>

<p align="center">
  <img src="media/pixel-agents.gif" width="648" alt="A 52 × 16 display cycles through a sunset train, Seattle rain, a focus timer, a passing GitHub build and a spaceship. Sample data.">
</p>

<p align="center">
  <a href="https://github.com/hechen/pixel-agents/actions/workflows/registry.yml"><img src="https://img.shields.io/github/actions/workflow/status/hechen/pixel-agents/registry.yml?branch=main&amp;label=CI&amp;style=flat-square&amp;labelColor=20252b&amp;color=68e5af" alt="Registry build status"></a>
  <a href="https://github.com/hechen/pixel-agents/blob/main/registry.json"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fhechen%2Fpixel-agents%2Fmain%2Fregistry.json&amp;query=%24.plugins.length&amp;label=plugins&amp;style=flat-square&amp;labelColor=20252b&amp;color=54def5" alt="Published plugins"></a>
  <a href="https://github.com/hechen/pixel-agents/pulls?q=is%3Apr+is%3Amerged"><img src="https://img.shields.io/github/issues-search/hechen/pixel-agents?query=is%3Apr%20is%3Amerged&amp;label=merged%20PRs&amp;style=flat-square&amp;labelColor=20252b&amp;color=c59bff" alt="Merged pull requests"></a>
  <a href="https://github.com/hechen/pixel-agents/stargazers"><img src="https://img.shields.io/github/stars/hechen/pixel-agents?label=stars&amp;style=flat-square&amp;labelColor=20252b&amp;color=ffbf58" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="#pixel-office"><strong>Pixel Office</strong></a> ·
  <a href="#pixel-marketplace"><strong>Plugins</strong></a> ·
  <a href="#put-github-on-your-clock"><strong>GitHub Stats</strong></a> ·
  <a href="examples/mcp/README.md"><strong>MCP</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Submit</strong></a> ·
  <a href="https://github.com/hechen/pixel-agents/pulse"><strong>GitHub Pulse</strong></a>
</p>

Pixel Agents works with the **factory firmware**. Leave Ulanzi’s app closed. See when Codex or Claude Code finishes a task, check a GitHub Actions run, then let the clock return to your playlist.

The **Mac app is in private preview**. The [plugin registry](registry.json) and [TypeScript SDK](sdk/README.md) are public. You can build and test a feed today, even without a clock.

## Pixel Office

<p align="center"><img src="media/pixel-office.gif" width="648" alt="Codex and Claude Code work at two desks, finish independently and welcome Sprig. Simulated activity."></p>

**Codex sits on the left. Claude Code sits on the right.** In the private Mac preview (0.7+), open **Agents → Pixel Office** and enable **Automatic status**. Each desk follows new local session events independently. When one agent finishes, its character jumps while the other keeps working. A red cross signals cancellation or an agent error. When both rest, the playlist resumes. With no playlist, the office sleeps.

The built-in watcher needs no hooks or MCP configuration. It reads local session logs and passes only lifecycle states to the app. A completed turn says nothing about whether your tests passed. The animation above uses simulated activity.

**Adopt Sprig** from **Marketplace → Sprig → Install** and choose **Use for Codex** or **Use for Claude**. To make your own, [draw four poses or start with TypeScript](sdk/README.md#pixel-office-characters), then [submit an animation](CONTRIBUTING.md). All artwork is data. Installing a character gives it no access to sessions.

## Pixel marketplace

| Last Light | Pocket Garden |
| :---: | :---: |
| ![Sunset reflected in a rippling lake](media/last-light.gif) | ![Five flowers swaying under drifting lights](media/pocket-garden.gif) |
| 16 frames · 170 ms per frame | [View the submission](https://github.com/hechen/pixel-agents/pull/1) |
| **Night Signal** | **Day Progress** |
| ![Thirteen columns of light rising and falling](media/night-signal.gif) | ![Day Progress sample showing 68 percent of the day elapsed](media/day-progress.gif) |
| 16 frames · 110 ms per frame | [Run the local feed](sdk/examples/desk.ts) |

In Pixel Agents 0.5 or later, open **Marketplace → Discover → Install**. Find your plugin under **Installed**. Open an animation to edit individual frames, send it to the clock or add it to a playlist. For a feed, start its companion and choose **Set up → Connect**.

## Put GitHub on your clock

<p align="center"><img src="media/github-stats.gif" width="486" alt="GitHub Stats sample. 1,832 stars and 96 forks above 18 open PRs and 74 open issues."></p>

**GitHub Stats** shows stars and forks across the top, open PRs and open issues below. The preview uses sample values. The [public feed](examples/stats.mjs) queries open items separately because [GitHub’s issues endpoints can include pull requests](https://docs.github.com/en/rest/issues/issues).

**Mac 0.6+** · Choose **Marketplace → GitHub Stats → Install → Set up**. Enter an owner/repo or paste its GitHub.com URL. Public repositories work without signing in. For a private repository, select **Use GitHub CLI** with an existing local login that can read it. Choose **Connect**, pick all four counts, rotate through them or pin one, then start the live display. Add several repositories to a playlist to track a team.

**Mac 0.5 or SDK only** · Run the example below with Node 24+ for a public repo. No token or package install required. Replace `hechen/pixel-agents` with your repo.

```sh
git clone https://github.com/hechen/pixel-agents.git
cd pixel-agents
node examples/stats.mjs hechen/pixel-agents
```

Choose **Set up → Connect** for the GitHub Stats listing on 0.5, or connect **Plugins → Local feed** to port **43794**. Without a clock, inspect the response in a second terminal with `curl http://127.0.0.1:43794/pixel-agents/v1`. Counts refresh about every 15 minutes while in use. Large counts are abbreviated on the display. The [original stars and merged PRs demo](examples/github.mjs) still works on 43793.

## Give an agent a desk display

[Try the local MCP server](examples/mcp/README.md). Tell an agent to show actual test progress, ask for a review with a PR number or put the repository’s four counts on the clock when a session ends. It uses preset states and numbers so your prompts and code stay off the display.

## Make something for 52 × 16

- **Draw a scene.** Paint a frame, duplicate it and move a few pixels. Export an editable pack or a looping GIF.
- **Build a feed.** Start with [Day Progress](sdk/examples/desk.ts) on port `43791` or [animated waves](sdk/examples/tide.ts) on `43792`. Any language that serves the [local JSON format](sdk/README.md) works.
- **Share it.** Follow the [submission guide](CONTRIBUTING.md). A pull request runs the registry checks. After review and merge, users can refresh Marketplace to install it.

<details>
<summary><strong>What else can the Mac app display?</strong></summary>

| At a glance | On the clock |
| --- | --- |
| Your day | Weather, world clocks, upcoming events and focus timers |
| Your Mac | CPU, memory, disk usage and playback status |
| Your desk | Custom messages, pixel art and rotating playlists |

</details>

<details>
<summary><strong>What happens when I install a plugin?</strong></summary>

The app saves a local copy of the version you choose. You decide when to update. Removing a plugin leaves your artwork and playlists intact.

Listings contain data only. Pixel Agents never downloads and runs a plugin script. Local feeds use a fixed path on your Mac’s loopback interface. Review a companion before starting it and keep secrets out of feed responses and submissions.

</details>

---

Independent project for the Ulanzi TC002. The v1 formats are experimental. [Report a bug or suggest a display](https://github.com/hechen/pixel-agents/issues/new).
