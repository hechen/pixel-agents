# Pixel Agents

**Turn a Ulanzi TC002 into a live display for your Mac.** Follow a build, check the weather or draw an animation for all 832 LEDs. The Mac companion talks directly to the clock over Wi-Fi using the factory firmware.

![A 52 by 16 LED display cycling through a sunset train, rainy weather, a focus timer, a passing build and a spaceship. Sample data.](media/pixel-agents.gif)

[Browse the registry](registry.json) · [Submit a plugin](CONTRIBUTING.md) · [TypeScript starter](sdk/README.md) · [Request a feature](https://github.com/hechen/pixel-agents/issues/new)

## On your desk

| Display | What you can see |
| --- | --- |
| Coding | Codex and Claude Code activity, GitHub Actions status |
| Your day | Weather, city clocks, upcoming events and focus sessions |
| Your Mac | CPU, memory, disk and music player status |
| Pixel studio | Custom messages, hand-drawn frames, effects and rotating playlists |

## Install a community plugin

The registry and developer kit are public. The **Mac companion is in private preview**. This repository contains no Mac installer. If you already have Pixel Agents 0.5 or later, open **Marketplace → Discover**, choose **Install**, then open **Installed**. Animation plugins can be edited, added to a playlist or sent to the clock. Feed plugins require a running local companion.

| Plugin | Type | How to try it |
| --- | --- | --- |
| Last Light | Animation | Watch sunset ripples over a mountain lake. |
| Night Signal | Animation | Follow a moving wave of colored lights. |
| [Pocket Garden](https://github.com/hechen/pixel-agents/pull/1) | Animation | See the flowers sway or inspect a complete submission. |
| Day Progress | Local feed | Run the starter below, then choose Set up → Connect. |

## Build your first feed

Use Node 24 or later. The examples run with no dependencies. You can test your JSON response without a clock.

```sh
git clone https://github.com/hechen/pixel-agents.git
cd pixel-agents/sdk
npm start
```

In another terminal run `curl http://127.0.0.1:43791/pixel-agents/v1`. To make your own display, edit [desk.ts](sdk/examples/desk.ts) and restart the server. For a moving scene see [tide.ts](sdk/examples/tide.ts). Any language that serves the same local JSON works.

## How submissions reach the clock

Submit a card, animation or local feed through a [pull request](CONTRIBUTING.md). After review and merge, the app reads [registry.json](registry.json) from main when you browse or refresh the marketplace. Installation saves a local copy. Updates are opt-in. Removing a plugin leaves artwork and playlists you already copied from it intact.

Listings contain data only. There is no plugin script loader. A feed connects to a fixed path on the Mac’s loopback interface after you opt in. Review any separate companion before running it. Keep secrets out of public submissions and feed responses.

This is an independent project for the Ulanzi TC002. The animated preview uses sample data. The v1 registry and feed formats are experimental.
