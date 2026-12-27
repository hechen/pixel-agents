<h1 align="center">
  <img src="media/wordmark.svg" width="410" alt="Pixel Desk">
</h1>

<p align="center">
  <strong>I love my Ulanzi TC002. I couldn’t stand the official Mac app.</strong><br>
  So I built Pixel Desk to control all 832 LEDs over Wi-Fi from the Mac menu bar.
</p>

<p align="center">
  <img src="media/pixel-desk.gif" width="648" alt="A 52 × 16 display cycles through a sunset train, Seattle rain, a focus timer, a passing GitHub build and a spaceship. Sample data.">
</p>

<p align="center">
  <a href="https://github.com/hechen/pixel-desk/actions/workflows/registry.yml"><img src="https://img.shields.io/github/actions/workflow/status/hechen/pixel-desk/registry.yml?branch=main&amp;label=CI&amp;style=flat-square&amp;labelColor=20252b&amp;color=68e5af" alt="Registry build status"></a>
  <a href="https://github.com/hechen/pixel-desk/blob/main/registry.json"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fhechen%2Fpixel-desk%2Fmain%2Fregistry.json&amp;query=%24.plugins.length&amp;label=plugins&amp;style=flat-square&amp;labelColor=20252b&amp;color=54def5" alt="Published plugins"></a>
  <a href="https://github.com/hechen/pixel-desk/pulls?q=is%3Apr+is%3Amerged"><img src="https://img.shields.io/github/issues-search/hechen/pixel-desk?query=is%3Apr%20is%3Amerged&amp;label=merged%20PRs&amp;style=flat-square&amp;labelColor=20252b&amp;color=c59bff" alt="Merged pull requests"></a>
  <a href="https://github.com/hechen/pixel-desk/stargazers"><img src="https://img.shields.io/github/stars/hechen/pixel-desk?label=stars&amp;style=flat-square&amp;labelColor=20252b&amp;color=ffbf58" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="https://hechen.github.io/pixel-desk/"><strong>Try Pixel Desk</strong></a> ·
  <a href="https://github.com/hechen/pixel-desk/releases/latest/download/PixelDesk-macOS.zip"><strong>↓ Download for Mac</strong></a> ·
  <a href="#ask-your-agent"><strong>Start with AI</strong></a> ·
  <a href="#pixel-office"><strong>Pixel Office</strong></a> ·
  <a href="#pixel-marketplace"><strong>Plugins</strong></a> ·
  <a href="#put-github-on-your-clock"><strong>GitHub Stats</strong></a> ·
  <a href="examples/mcp/README.md"><strong>MCP</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Submit</strong></a> ·
  <a href="https://github.com/hechen/pixel-desk/pulse"><strong>GitHub Pulse</strong></a>
</p>

Turn a Ulanzi TC002 into a weather station, world clock, pixel art canvas or tiny office. Pixel Desk uses the **factory firmware**. The [Mac app](Sources/PixelDesk), [marketplace](https://hechen.github.io/pixel-desk/#market), [SDK](sdk/README.md) and [MCP server](examples/mcp) are open source under the [MIT license](LICENSE).

## Get started on Mac

1. [Download Pixel Desk](https://github.com/hechen/pixel-desk/releases/latest/download/PixelDesk-macOS.zip) for **macOS 14 or later** on Apple Silicon or Intel. Unzip it, move **Pixel Desk.app** to Applications and open it.
2. Try the editor and save a GIF, even without a clock. To connect, put the TC002 on the same trusted network as your Mac. Click **Connect a clock…** and allow Local Network access if prompted. Pixel Desk listens for nearby clocks. Select the matching device ID ending and choose **Connect**. Pixel Desk reconnects at launch, even after an IP change, when it can hear the clock on the network. If the clock is missing, try **Scan again** or **Enter manually**.
3. Pick a scene and send it. Select **Show time** to show the time again. For agent activity, turn on **Automatic status** and start a new turn in Codex or Claude Code.

**Updating from 0.9.1 or earlier?** Quit Pixel Desk and replace the app once with [the latest download](https://github.com/hechen/pixel-desk/releases/latest/download/PixelDesk-macOS.zip). Starting with 0.9.2, the app checks daily and asks before installing. Choose **Pixel Desk → Automatic Updates → Install Automatically** for hands-off updates. [Update settings](GUIDE.md#app-updates)

The Mac app runs without Node.js or a vendor account. Calendar and media access are optional. [Release notes and SHA-256](https://github.com/hechen/pixel-desk/releases/latest) · [User guide](GUIDE.md) · [Build from source](GUIDE.md#build-and-test)

## Ask your agent

Paste one of these prompts into Codex, Claude Code or another coding agent that can work on your Mac. You can try the examples without a clock.

**Install the Mac app**

```text
Install the latest stable Mac release from https://github.com/hechen/pixel-desk.
Follow AGENT_SETUP.md. Verify the checksum, signature and notarization.
Keep my existing settings and leave the clock display alone.
```

**Connect my agent to Pixel Desk**

```text
Set up Pixel Desk for this MCP client. Use https://github.com/hechen/pixel-desk
and follow AGENT_SETUP.md. Configure the local server, preserve my other
settings, and test the connection. Show me what works and anything that
needs a restart. Leave my current clock display alone.
```

**Preview a [local feed](#try-a-local-feed) on my Mac**

```text
Follow AGENT_SETUP.md in https://github.com/hechen/pixel-desk to run
Day Progress. Check whether it's already running on port 43791 first.
Verify the percentage, tell me how to preview it and how to stop it.
Leave my current clock display alone.
```

**Make my own Pixel Office character**

```text
Use https://github.com/hechen/pixel-desk and AGENT_SETUP.md to build me
a little lavender moth called Luna. Animate it resting, typing, celebrating
and reacting to an error. Show me a preview, validate the marketplace
submission and keep the editable files local for my review.
```

**Follow my next coding session**

```text
Use the Pixel Desk MCP tools while you work. Show real test progress
when you know the total. If you need my review, show the PR number.
Keep prompts, paths and code off the clock. Clear the status when done.
```

Prefer manual setup? See [MCP configuration](examples/mcp/README.md) or [create a plugin](CONTRIBUTING.md).

## Give the clock a rest

On macOS, click the moon beside the clock connection. Choose **Repeat every day**, set **10 PM to 9 AM**, pick **Moving pixel** or **Black screen**, and choose **Save**. For one night, leave repeat off and choose **Start now**. [Do Not Disturb](GUIDE.md#do-not-disturb) pauses all displays. Keep the Mac awake, connected and running Pixel Desk at both transitions.

## Pixel Office

<p align="center"><img src="media/sessions.gif" width="648" alt="Four example sessions cycle through editing, building, testing and reading. Orbit finishes a turn."></p>

**Give each session a character.** On your Mac, choose **Agents → Pixel Office → Sessions** and enable **Automatic status**. Send a new message in Codex or Claude Code on this Mac. Activity before monitoring started, Claude web chats and nested Claude Code agents are excluded. Each row shows the project folder when available. Choose **Open in Codex** to jump to that chat. Project names stay on your Mac. Choose a character, set an optional nickname or pin one session. The clock normally rotates every five seconds. Activity labels are inferred from local events. A finished turn does not prove tests passed.

<p align="center"><img src="media/pixel-office.gif" width="486" alt="Two characters at desks, with Sprig joining later. Simulated activity."></p>

**Two desks** keeps Codex on the left and Claude Code on the right. Both layouts work without MCP or hooks. The watcher reads local logs. Only artwork, activity labels and optional nicknames appear on the clock. Both previews use simulated sessions.

**Change one stage** in **Agents → Pixel Office → Sessions → Stage animations**. Browse the marketplace for **Heart Hop**, choose **Install in Pixel Office…** and pick a character to celebrate completed tasks. To share your own, open **Edit animation → Share…**. [See how to submit, switch and restore animations](GUIDE.md#pixel-office).

**Adopt Sprig** from **Marketplace → Sprig → Install** and choose **Use for Codex** or **Use for Claude**. To make your own, [draw four poses or start with TypeScript](sdk/README.md#pixel-office-characters), then [submit an animation](CONTRIBUTING.md). All artwork is data. Installing a character gives it no access to sessions.

## Pixel marketplace

| Last Light | Pocket Garden |
| :---: | :---: |
| ![Sunset reflected in a rippling lake](media/last-light.gif) | ![Five flowers swaying under drifting lights](media/pocket-garden.gif) |
| 16 frames · 170 ms per frame | [View the submission](https://github.com/hechen/pixel-desk/pull/1) |
| **Night Signal** | **Day Progress** |
| ![Thirteen columns of light rising and falling](media/night-signal.gif) | ![Day Progress sample showing 68 percent of the day elapsed](media/day-progress.gif) |
| 16 frames · 110 ms per frame | [Try Day Progress](#try-a-local-feed) |

[Explore plugins on the web](https://hechen.github.io/pixel-desk/#market) and click **Install** to open a listing in Pixel Desk 0.9.1 or later. Check the author and preview, then confirm **Install** on your Mac. You can also use **Marketplace → Discover → Install** inside the app. [Create a plugin](https://hechen.github.io/pixel-desk/#create) to export your own listing for review.

Find your plugin under **Installed**. Open an animation to edit individual frames, send it to the clock or add it to a playlist. For a feed like Day Progress, [start the companion program](#try-a-local-feed) before choosing **Set up feed → Connect**. Choose **Uninstall…** in **Installed** to remove a plugin. Existing drafts, exported files and playlist copies stay in place.

### Use a saved pack

Try **Marketplace → Built-in → Coffee Break**. **Edit copy** opens the animation in Pixel editor. **+ Playlist** adds a scene without touching your draft. Built-in animations need no installation.

**Save pack…** writes an editable `.pixel.json` file with the pixels and frame timing. Open it with **⌘O** or **Pixel editor → Open pack…**. In 0.9.5, use **Pixel editor → Import**. Undo restores the previous draft during the same session. Choose **Save GIF** for playback or **Send to clock** to display it. **Stop auto & send** turns off automatic agent status after a successful send.

## Try a local feed

A **local feed** lets a program on your Mac supply the numbers or pixels you want to see. A test runner could show **18/24 passed**. [Day Progress](sdk/examples/desk.ts) shows how much of today has elapsed. At noon it reads **50% OF DAY**.

**Seeing “Feed offline” next to a green clock connection?** The green dot means Pixel Desk can reach your clock. The feed needs a separate program on your Mac. Installing Day Progress adds the listing and port number. You start the program yourself.

**Using Pixel Desk 0.9.5 or later?** Press **⌘K**, type **day** and press **Return**. Choose **Run demo** to preview Day Progress using your Mac’s clock. You can send it or save it to a playlist without installing Node.js. **Exit demo** changes the preview. Use **Stop live display** to stop playback on your clock.

### Start the external Day Progress example

With Git and [Node.js 24 or later](https://nodejs.org/) installed, paste this into Terminal. If you already have the repository, just run `npm start` inside its `sdk` folder.

```sh
git clone https://github.com/hechen/pixel-desk.git &&
cd pixel-desk/sdk &&
npm start
```

1. Leave Terminal open. In Pixel Desk, choose **Local feed → Connect a program on this Mac** (on 0.9.4 and earlier, **Plugins → Local feed**).
2. Enter **43791** and click **Connect** or **Retry**. Check the percentage in the Mac preview. You can do this without a clock.
3. To put it on your clock, click **Start live display**, **Replace** or **Update live display**. Updating replaces whatever is live, including Weather.
4. To finish, choose **Stop live display** if you started it, then press **Control-C** in the Terminal running the example.

### If the feed stays offline

Open [the local feed](http://127.0.0.1:43791/pixel-desk/v1) in a browser on the same Mac, or run this in a second Terminal window.

```sh
curl http://127.0.0.1:43791/pixel-desk/v1
```

- **You see `DAY PROGRESS`** — Check the port in Pixel Desk and click **Retry**. Pixel Desk checks about every ten seconds. The percentage changes roughly every 14 minutes.
- **Connection refused** — Check the first Terminal for errors. Closing it stops the example. Run `npm start` again in the `sdk` folder.
- **`EADDRINUSE`** — A program already uses that port. If the response shows Day Progress, use the running copy. Otherwise leave that program alone and try [animated waves](sdk/examples/tide.ts) with `node examples/tide.ts` in the `sdk` folder on port **43792**.

Want your own data? Start with the [local JSON format](sdk/README.md) or [connect an AI agent over MCP](examples/mcp/README.md).

## Put GitHub on your clock

<p align="center"><img src="media/github-stats.gif" width="486" alt="GitHub Stats sample. 1,832 stars and 96 forks above 18 open PRs and 74 open issues."></p>

**GitHub Stats** shows stars and forks across the top, open PRs and open issues below. The preview uses sample values. The [public feed](examples/stats.mjs) queries open items separately because [GitHub’s issues endpoints can include pull requests](https://docs.github.com/en/rest/issues/issues).

**Mac app** · Choose **Marketplace → GitHub Stats → Install → Open GitHub Stats**. Enter an owner/repo or paste its GitHub.com URL. Public repositories work without signing in. For a private repository, select **Use GitHub CLI** with an existing local login that can read it. Choose **Connect**, pick all four counts, rotate through them or pin one, then start the live display. Add several repositories to a playlist to track a team.

**Standalone SDK** · Run the example below with Node 24+ for a public repo. No token or package install required. Replace `hechen/pixel-desk` with your repo.

```sh
git clone https://github.com/hechen/pixel-desk.git
cd pixel-desk
node examples/stats.mjs hechen/pixel-desk
```

Choose **Set up → Connect** for the GitHub Stats listing on 0.5, or connect **Local feed → Connect a program on this Mac** (on 0.9.4 and earlier, **Plugins → Local feed**) to port **43794**. Without a clock, inspect the response in a second terminal with `curl http://127.0.0.1:43794/pixel-desk/v1`. Counts refresh about every 15 minutes while in use. Large counts are abbreviated on the display. The [original stars and merged PRs demo](examples/github.mjs) still works on 43793.

## Give an agent a desk display

[Try the local MCP server](examples/mcp/README.md). Tell an agent to show actual test progress, ask for a review with a PR number or put the repository’s four counts on the clock when a session ends. It uses preset states and numbers so your prompts and code stay off the display.

## Make something for 52 × 16

- **Draw a scene.** Paint a frame, duplicate it and move a few pixels. Export an editable pack or a looping GIF.
- **Build a feed.** Start with [Day Progress](sdk/examples/desk.ts) on port `43791` or [animated waves](sdk/examples/tide.ts) on `43792`. Any language that serves the [local JSON format](sdk/README.md) works.
- **Share it.** Choose **Submit a plugin** on the [website](https://hechen.github.io/pixel-desk/#market), review your listing and confirm the prefilled public issue on GitHub. GitHub checks your submission and [publishes it after approval](CONTRIBUTING.md#review-a-website-submission). Users can then refresh Marketplace to install it. You can also [submit by pull request](CONTRIBUTING.md#submit-by-pull-request).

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

Listings contain data only. Pixel Desk never downloads and runs a plugin script. Review a [local feed](#try-a-local-feed) companion before starting it and keep secrets out of feed responses and submissions.

</details>

---

Independent project for the Ulanzi TC002. The v1 formats are experimental. [Report a bug or suggest a display](https://github.com/hechen/pixel-desk/issues/new).
