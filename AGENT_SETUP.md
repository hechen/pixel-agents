# Set up Pixel Desk with a coding agent

Use this guide for the task the user chose. The repository includes the Mac app, examples, a plugin SDK and the registry. The examples work without the clock or app. Automatic Codex and Claude Code tracking in the Mac app works independently of MCP.

## Install the Mac app

1. Check for macOS 14 or later. If the current release is already installed, verify it and keep it in place. Do not interrupt active playback or overwrite local builds.
2. Read the latest stable release from [hechen/pixel-desk](https://github.com/hechen/pixel-desk/releases/latest). Download `PixelDesk-macOS.zip` and `SHA256SUMS` from that same tag into a fresh temporary directory. Compare the ZIP’s `shasum -a 256` with its entry.
3. Extract with `ditto -x -k PixelDesk-macOS.zip .`. Run `codesign --verify --deep --strict "Pixel Desk.app"` and `spctl --assess --type execute -vv "Pixel Desk.app"`. Check the identifier is `app.hechen.pixeldesk` and Gatekeeper accepts the notarized Developer ID signature from Chen He. Stop on any mismatch. Keep quarantine and security settings intact.
4. Install in Applications if writable, or the user's Applications folder. Leave pairing and optional permissions to the user. Do not send anything to a device as part of installation.

## Preview Day Progress

1. Check port `43791` on this Mac. If occupied, verify whether it already serves Day Progress. Reuse a working instance. Leave unrelated processes alone.
2. If free, review [the example](sdk/examples/desk.ts) and use Node.js 24+ to run `npm start` in `sdk/`. No package installation, account, MCP configuration or clock address is needed. Keep the process available for the preview and avoid installing a login item.
3. Run `curl -fsS --max-time 3 http://127.0.0.1:43791/pixel-desk/v1`. Check for a version 1 card labeled `DAY PROGRESS` with the percentage for the Mac’s local time.
4. Give the user the [preview steps](README.md#try-a-local-feed) and explain how to stop the process you started. Leave the live display unchanged unless the user asks to replace it.

## Connect the MCP server

1. Reuse a clean checkout of [Pixel Desk](https://github.com/hechen/pixel-desk) or clone it to a stable directory. Preserve local changes. Check for Node 24 or later. Review the local server, dependencies and [MCP guide](examples/mcp/README.md).
2. In `examples/mcp`, run `npm ci --ignore-scripts` and `npm test`. This starts a real stdio client and server on a temporary port, exercises the tools and validates the feed. It closes both when finished.
3. Identify the current client. Use its native MCP configuration command or settings format. Register only the `pixel-desk` server using the absolute Node path from `node -p "process.execPath"` and the absolute path to `examples/mcp/server.mjs`. Use `PIXEL_REPO=hechen/pixel-desk` unless the user specified another public repository. Set `PIXEL_PORT=43795` or choose a free loopback port. Keep existing servers and secrets intact. Reuse a matching entry. Each simultaneous MCP process needs its own port.
4. Verify registration with the client. If a reload is required, say so. Once connected, check the client exposes `show_status`, `github_stats` and `clear_status`. Verify the response from `http://127.0.0.1:43795/pixel-desk/v1` using the chosen port. Keep the client responsible for the server process.
5. If the user wants the feed on a paired Mac app, use **Local feed → Connect a program on this Mac → Connect** (on 0.9.4 and earlier, **Plugins → Local feed → Connect**) with that port. Preview before replacing an active display. Leave unrelated playlists and automatic status settings intact. If the app is unavailable, finish the local checks anyway.
6. Report the paths, selected port, tests and exact client change. Distinguish a working test server, an active client connection and an observed clock display. Include how to remove just this entry.

## Make a character or animation

1. Use a clean checkout and read [the creator guide](sdk/README.md#pixel-office-characters) and [submission steps](CONTRIBUTING.md). Use original artwork. Keep the author's GitHub login accurate. A placeholder is fine for an unpublished draft.
2. For characters, adapt `sdk/examples/office.ts` in a separate file next to the original. Use a new `office-` ID. Draw idle, work, done and error in 13 × 13 cells, with the bottom three rows empty. For ordinary animations, use the full 52 × 16 canvas and a different ID prefix.
3. Generate a local JSON manifest. Copy registry.json to a scratch catalog, then run `node sdk/submit.mjs add character.local.json catalog.local.json` and `node sdk/submit.mjs check catalog.local.json registry.json`. Run `node --test sdk/test/*.test.ts`. Inspect a preview of all frames using the SDK palette.
4. Return the editable source, manifest and preview. Keep drafts local until the user requests publication. If asked to submit, use **Submit plugin JSON** in [Creator tools](https://hechen.github.io/pixel-desk/#create). Check the author and review the public draft with the creator. Publishing the GitHub issue requires their authorization. A direct pull request remains available through the contribution guide.
