# Pixel Desk

An open-source Mac menu-bar companion for the [Ulanzi TC002](https://github.com/UlanziTechnology/Ulanzi-U-Clock-TC002/blob/main/protocol/Ulanzi_TC002_protocol-http-mqtt_CN.md). It uses the factory firmware’s LAN API. No vendor app, broker, account or firmware change is required.

## App updates

Pixel Desk 0.9.2 and later check for stable releases on GitHub once a day while running. By default you decide when to install. For older versions, quit Pixel Desk and replace the app in Applications with the [current download](https://github.com/hechen/pixel-desk/releases/latest/download/PixelDesk-macOS.zip) once. Save any work in progress before restarting.

Open the **Pixel Desk** app menu or right-click the menu bar icon.

- **Check for Updates…** checks now, even if scheduled checks are off.
- **Automatic Updates → Check Daily** turns scheduled checks on or off. Turning it off also turns off automatic installation.
- **Automatic Updates → Install Automatically** lets the app download verified updates in the background and install them when you quit. macOS may still ask for authorization.

[Sparkle](https://sparkle-project.org/) verifies the signed release feed and archive. GitHub receives a network request when the app checks for updates. The updater does not need clock credentials, prompts or session data. Plugin installations stay pinned until you update them separately. Development builds skip update checks.

## Ask your agent

[Copy a ready-to-use prompt](https://github.com/hechen/pixel-desk#ask-your-agent) to configure MCP, create a character or report test progress. Pixel Office works without MCP.

## Use it

1. Launch **Pixel Desk.app**. Click **Connect a clock…** or the current connection label. Allow Local Network access if prompted. **Nearby** listens for six seconds. Select the TC002 with the matching device ID ending, then choose **Connect**. To change clocks, stop automatic status and playback first.
2. Choose an agent, draw a scene, write a message or preview live data. Sending creates or updates the dynamic app named `PixelAgents` and selects it. Reserve that name for this app. **Show time** selects the built-in time display. The custom slot remains available.
3. In **Pixel editor**, drag to paint. Right-click or choose black to erase. Duplicate a frame, change the pixels, then press Play. A single draft is stored locally when available. Export a pack to keep an editable copy before clearing website data or changing builds. Undo history is session-only.
4. **Messages** accepts two rows of up to 13 English letters, digits and supported punctuation. Adjust the color or motion, then choose **Edit frames** to paint over it. The resulting pack contains pixels and timing.
5. On the [marketplace website](https://hechen.github.io/pixel-desk/#market), use **Install** for a community listing. For built-in content, choose **Save pack** or **Save effect**. Choose **File → Open Pack…** (⌘O) in the Mac app. In 0.9.5, choose **Pixel editor → Import**. A pack replaces the draft with an undo step. Effects go into the selector and operate only when applied. The shelf in the Mac app also offers direct install. GIF export is for playback. Use JSON packs to exchange editable projects.

### Appearance and menu bar

Click **Settings** at the bottom of the sidebar, press **⌘,** or right-click the menu bar icon and choose **Settings…**. Choose **System** to follow macOS, or select **Light** or **Dark**. This changes the Mac interface only. Preview colors, GIFs and the clock stay the same.

**Menu bar only** hides the Dock icon and opens Pixel Desk in the background on subsequent launches. Click the menu bar icon to reopen the window. Right-click for Settings, updates or Quit. Turn off **Menu bar only** to restore the Dock icon. Closing the window keeps the app running.

### Sidebar and quick switcher

In Pixel Desk 0.9.5 and later, choose a display by name or press **⌘K**. You can also click the heading at the top of the window. Type a name or a keyword like `timer`, `office` or `day`. Use ↑ and ↓ to move, Return to choose and Escape to cancel. Narrow windows show icons. Hover for names or use the switcher. Installed community items open their listing so you can inspect them before opening a copy.

The highlighted row is your Mac selection. **On clock** shows the last display Pixel Desk successfully sent. A green dot marks its source in the sidebar. Pixel Desk cannot detect changes made directly on the clock. Switching views leaves playback running. Use the bottom bar to stop playback or return to the clock face. **Automatic status** lives under **Agents**.

### Do Not Disturb

Click the moon beside the clock connection. Select **Repeat every day**, choose the start and end times, select **Screensaver · Moving pixel** or **Black screen**, then **Save**. The default interval runs from 10 PM through 8:59 AM in the Mac’s time zone. The schedule starts disabled. For a single night, leave daily repeat off and press **Start now**. **Turn off** cancels both the current session and daily repeat.

This setting takes priority over agent activity, live displays and playlist quiet hours. The screensaver uses a dim moving pattern. Black screen sends an all-black frame. Both leave hardware power and brightness settings unchanged. At the end, the Mac resumes the active source or restores the last manually sent scene from memory. After quitting, that manual copy is gone and the clock can return to the time instead.

For Mac-only scheduling, keep Pixel Desk running with the Mac awake and the clock reachable at both transitions. If the Mac sleeps, the clock can keep showing its last frame or animation until the Mac wakes. Schedule changes are made on the Mac, not stored as timers in the TC002 firmware.

#### Optional Synology backup

The NAS can start the screensaver and return to the built-in clock face while the Mac is off. It cannot run Mac plugins or restore a manual scene. Keep the same local time zone on the NAS and Mac, reserve the clock’s IP address in your router and enable Python 3.7 or newer on DSM.

1. Pair the clock. In Do Not Disturb, enable **Repeat every day**, choose the interval and screensaver, then expand **Run while this Mac is off**. Choose **Save & export for Synology…**. This saves the Mac schedule and creates a private Python script containing the clock address, full device ID, interval and screensaver. Do not share it.
2. Copy the file to a private folder on the NAS. Open [DSM Task Scheduler](https://kb.synology.com/en-uk/DSM/help/DSM/AdminCenter/system_taskscheduler) under **Control Panel**. Choose **Create → Scheduled Task → User-defined script**. Run as a regular user who can read the file. Keep the task disabled during setup.
3. In Task Settings, enter `python3 "/volume1/your-folder/pixel-night.py" --check` with the actual NAS path. Run once and check the result. This verifies the paired clock without switching displays.
4. Replace `--check` with `--run`. Schedule the task every day, repeating every minute from 00:00 through 23:59, and enable it. The NAS must be awake and able to reach the clock on the local network. The helper uses local HTTP and opens no listening port.

The helper reserves the custom app name `PDNight` followed by the last four lowercase device ID characters. It checks for this slot on each run. At the end it gives the Mac 12 seconds to resume playback and remove the slot. If the slot remains, the NAS returns the display to the built-in time and removes the slot. Slow wakeups, clock drift or manual overrides may affect which device wins. The helper cannot detect hardware button changes.

**Stop or change the schedule** by disabling the task in DSM first. If the night display remains, run the script once with `--stop`. Turn off or update the schedule on the Mac. Export a new file and replace the old one before re-enabling the task after schedule, pairing or IP changes. **Turn off** in Pixel Desk alone cannot stop an independent NAS task.

### Finding your clock

The Mac and clock need to be on the same trusted network. The factory TC002 announces itself over UDP port 55555. Pixel Desk listens while the Nearby tab scans and when the saved address fails at launch. It checks the full advertised device ID against the clock before saving the pairing. An active Do Not Disturb schedule applies after connection.

After you pair once, Pixel Desk checks the saved address each time it launches. If that address times out or belongs to a different device, the app listens for the same clock for six seconds. It verifies the full device ID at the new address before saving it. A matching four-character ending alone cannot switch your pairing. If the clock is offline or announcements are blocked, Pixel Desk keeps the last saved address.

If the list is empty, check **System Settings → Privacy & Security → Local Network → Pixel Desk**, then choose **Scan again**. Guest networks and separate subnets can block announcements. Use **Enter manually** with the clock’s local IPv4 address and the last four hexadecimal characters of its device ID. Pixel Desk verifies the full saved ID before writing to the clock.

### Pixel Office

Choose **Agents → Pixel Office → Sessions** with **Automatic status** on. Send a new prompt after you start monitoring. Each local session gets its own row. Ordinary Claude web chats and nested Claude Code agents do not appear. Choose a character or enter a nickname of up to eight letters, numbers, spaces or hyphens. The clock uses cyan for Codex and orange for Claude Code. The dots show position in the rotation, up to 16 positions per group. Customize the cast from 12 built-in color variants or install characters from Marketplace. Default colors repeat after six sessions per provider. The app can show up to 128 active and recent sessions.

**Codex 4 · Thinking** means the fourth slot assigned to a Codex session last reported a reasoning event. Slot numbers are temporary and can be reused. Look for the same number in Sessions. The Mac shows the starting project folder name when present in the local session metadata. Choose **Open in Codex** to jump to the matching thread. The button requires a verified Codex thread ID and the desktop app. Claude Code rows show the project when available. Project names stay on the Mac and are excluded from the clock, exports and nickname storage.

Sessions rotate every five seconds. Completions and errors can interrupt for three seconds. **Pin** keeps one session visible while it is active. During rest the rotation continues and a pinned session takes priority again when it wakes. Resting rows expire ten minutes after their last event. Pins last for the current monitoring session. The last 256 nickname and character choices are stored on this Mac using salted session identifiers. Nicknames are visible on the clock and can appear in exported artwork.

**Customize a stage.** In **Agents → Pixel Office → Sessions**, click a character in a session row to edit its current activity. You can also open **Stage animations** and pick a character and stage without running a session. Try **Thinking** for a thought bubble, **Tools** for a wrench or **Done** for a celebration.

1. Choose **Edit animation** to change the existing frames or **Start blank** to draw your own.
2. Draw on the 20 × 16 grid and right-click to erase. Use **Duplicate** to copy a frame, move a few pixels, then choose **Play**. The sample shows where the clock adds the session name, activity and rotation dots.
3. Choose **Save animation**. All sessions using that character at that stage get the new animation on this Mac. Choose different characters to give two sessions different animations. **Cancel** leaves your saved animation unchanged.
4. To revert one stage, choose **Edit animation → Restore default → Save default**.

These edits stay separate from your regular Pixel editor draft and marketplace character sheets. Idle animations appear in resting rows on the Mac. Resting sessions stay out of the clock rotation.

**Install a stage animation.** Open **Stage animations → Browse stage animations**. You can also filter **Marketplace → Discover** by **Stage animations**. Choose **Install in Pixel Office…** on a listing such as **Heart Hop**. Pick a character and choose **Apply** to switch to Sessions and use it for the listed stage. **Later** keeps the download in **Marketplace → Installed** without changing the display. Choose **Use in Pixel Office…** there when ready.

For example, apply Heart Hop to Byte for Done. Other stages and other characters stay as they were. In **Stage animations**, select Byte and Done, then use **Animation** to switch back to your earlier custom animation or the default. **Edit a copy** lets you make a local version. Saving it replaces your custom version for that character and stage. **Marketplace → Installed → Uninstall…** removes the downloaded animation and restores the custom or default animation wherever the download was active.

**Share your work.** In the stage editor choose **Share… → Open marketplace**. The draft contains only the 20 × 16 artwork, timing and stage. Pixel Desk adds the demo label for preview. No project, prompt, nickname or session identifier travels with the draft. Sharing the draft leaves your local save unchanged.

Enter a name, description and GitHub username, then choose **Submit for review**. Check the preview and distribution permission. Continue to GitHub and choose **Create** to make a public issue. For a large animation use **Copy submission** and paste it into the issue. A maintainer reviews it before publication. You can also choose **Share… → Save pack…** and select that file in the website’s **Pixel Office stage animation** form. Choose the stage again when using a pack.

Choose **Two desks** for the original layout. The character on the left follows Codex. The right desk follows Claude Code. Each desk aggregates local sessions, with working sessions taking priority on that desk. A finished or failed turn stays visible for eight seconds. When both desks are idle, a running playlist or live display resumes. Without a playlist, the characters sleep. Quiet hours still take priority. Choose **Classic** for the original agent animations. Changing a character or style updates the automatic display. The activity selectors only override previews, exports and copied frames.

Select **Find characters** to browse the marketplace. Install Sprig, then choose **Use for Codex** or **Use for Claude**. You can also choose an installed character from either desk. Removing one restores the default on affected desks. Clear the marketplace search to see other plugins.

Under **Two desks**, choose **Edit sheet** to draw on a copy. Each frame holds four 13 × 13 poses from left to right in the order idle, working, done and error. Leave the last three rows empty. Use the first 16 swatches including the eraser. Use 1–32 frames. Try eight frames at 120 ms. **Save character** replaces the single local **My character** slot. **Save pack** saves a separate file suitable for conversion with the [developer kit](https://github.com/hechen/pixel-desk/blob/main/sdk/README.md#pixel-office-characters). Only reviewed JSON artwork is distributed. Third-party characters never see the event stream.

### Live displays and playlists

- **Weather** offers temperature, wind speed and relative humidity for 42 cities. The temperature view puts an animated icon on the left, city and humidity in the middle and large digits on the right. Wind and humidity views retain a small temperature readout. Select °F for miles per hour or °C for kilometers per hour. The app requests a city center from [Open-Meteo](https://open-meteo.com/en/docs) when the weather view opens or a weather scene needs updating. No GPS access is requested. Data is rounded and rendered as pixels under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled weather source uses the free endpoint. Check [Open-Meteo’s terms](https://open-meteo.com/en/terms) before commercial use.
- While in use, a city refreshes about every 15 minutes. Refresh is limited to once every 30 seconds. On failure the app marks recent values OLD and retries in two minutes. Observations older than one hour are discarded on refresh. OFFLINE replaces the value when no recent data is available.
- **World time** compares two cities in 24-hour time with a date offset on the second row. The sun and moon indicate local daytime hours from 07:00 up to 19:00 and nighttime otherwise. Use **Local date** for a single city, or **Countdown** with a local date and time. The countdown uses the Mac’s time zone and rounds remaining minutes up.
- **Start live display** uses the current settings. To change the current display, choose **Update live display** or **Replace** followed by its name. Weather and world clock faces re-render by the minute while the Mac is awake and the app is running. Saving a GIF or opening an editor copy captures a snapshot.
- **+ Playlist** preserves live settings or copies the current artwork. In **Playlist**, add the clock face or more scenes, change titles and order, and choose a dwell time from 15 seconds to 10 minutes. The list holds up to 16 items. **Play on clock** begins the rotation. Drafts are saved locally when browser storage is available. Live playback and rotation are session-only, so start them again after quitting. The browser can preview a list but cannot drive the device.
- **Playlist quiet hours** apply while a playlist runs and use the Mac’s local time. The time display takes priority over agents during those hours. Otherwise active agents interrupt the current scene. Once idle, the interrupted scene receives a fresh interval. Right-click the menu-bar icon to skip a scene or stop automation and show the time.

### Live plugins

Choose a source under **Displays** or use **⌘K**. In 0.9.4 and earlier, open **Plugins**. **Sample preview** shows example data. Use **Connect** to read a source, then choose **Start live display**, **Replace** or **Update live display** to put those settings on the clock. Changing the preview alone leaves the previous live configuration active, including any title visibility settings. Save a configuration with **+ Playlist**. Playlist entries store settings like the repository and local port on this Mac. A GIF or an editor copy can include any visible titles.

- **Now Playing** reads playback state, position and duration from the selected running Apple Music or Spotify desktop app about every ten seconds. Allow Automation if prompted. Title and artist are optional. Pixel Desk never starts playback. Long titles scroll through a short excerpt. The pixel font supports English letters, digits and limited punctuation.
- **Calendar** reads the current or next timed event in the next 24 hours. All-day and canceled events are excluded. EventKit needs full calendar access for reading. This app performs no writes. Titles are off by default. Check macOS Privacy & Security if previously denied. Refreshes every minute.
- **Pomodoro** starts at 25 minutes with 5 minute breaks and four rounds. Set each value between 1 and 99. Start the timer separately from sending the display. Pause, resume, skip or reset the session. The last focus round ends without another break. A single timer is shared across scenes and progresses by elapsed wall time even while the Mac sleeps. The Mac sends short animations with seconds every 15 seconds. The physical timer can drift or repeat between updates. Use the Mac time for precision.
- **GitHub Stats** is available from **Marketplace → GitHub Stats → Install → Open GitHub Stats**. Enter owner/repo or paste a GitHub.com repository URL, then choose **Connect**. The top row shows stars and forks. The bottom row shows open PRs and open issues separately. Pin a number, show all four, or rotate through the metrics with the repo name. The preview lists exact counts. The clock abbreviates large numbers. Counts refresh about every 15 minutes while in use. Public requests need no account. Select **Use GitHub CLI** before connecting to read an accessible private repo with your existing local login. A playlist saves the repo name and authentication choice locally. Consider who can see the clock before enabling private stats.
- **GitHub Actions** reads the latest [workflow run](https://docs.github.com/en/rest/actions/workflow-runs) from GitHub.com for owner/repo. Optional filters accept a branch and workflow filename such as ci.yml. Polls about every two minutes. Public requests use the unauthenticated API. For private repositories select the GitHub CLI option before Connect. It requires the locally installed gh at /opt/homebrew/bin or /usr/local/bin with an existing login and Actions read access. The app does not request or store a token. Refreshing frequently or following many repositories can hit API limits.
- **System** shows sampled CPU load, an estimate of active, wired and compressed memory, and usage of the volume containing the home directory. Change the primary metric to move its progress bar. Estimates can differ from Activity Monitor. Samples update about every ten seconds.
- **Local feed** lets a program on your Mac update the display as something changes. For example, a test runner could show **18/24** and a progress bar. Choose **Run demo** for a built-in Day Progress preview. For an external program, start the helper, expand **Connect a program on this Mac**, enter its port and choose **Connect**. Pixel Desk reads the helper’s JSON on this Mac about every ten seconds. Download the SDK from the local Marketplace, unzip it and run `npm start` in the sdk folder with Node 22.18+ or 24+. Connect on port 43791 for day progress. Run `node examples/tide.ts` on port 43792 for animated waves. The SDK README describes both packet types and the palette. Keep the example process running while its display is in use.

### Connect an MCP agent

Follow the [MCP starter](https://github.com/hechen/pixel-desk/tree/main/examples/mcp) with Node 24+. Your MCP client starts a local server. Connect **Local feed → Connect a program on this Mac** (on 0.9.4 and earlier, **Plugins → Local feed**) to 43795 and preview before starting the live display. Give each concurrent server a different port. Automatic status has priority over a playlist, so turn it off if you want uninterrupted MCP updates.

Ask your agent to report real test counts with `show_status`, flag a PR number for review, or show public repository counts with `github_stats` and display enabled. Use `clear_status` to restore standby. The Mac polls about every ten seconds. The server accepts preset phases and numbers. Other local processes can read the feed.

The clock can keep replaying its last pixels after the Mac sleeps, loses connectivity or quits. Stop playback and select **Show time** before leaving a shared space. Stop the feed with Control-C when finished.

### Agent activity

Enable automatic status to monitor new local Codex and Claude Code sessions while the Mac app is running. Close the window to keep monitoring. Reopen with the grid or CPU icon. Quit stops monitoring. No login item is registered. If a session is active when you quit, use Clock face to restore the time. Stop Auto before sending manually.

A native file observer watches new local JSONL events under the Codex sessions and Claude projects directories. It rechecks known files and recent Codex date folders every five seconds. It reads records in memory to classify tool names and common command prefixes. A bundled classifier runs locally in JavaScriptCore. The interface receives only opaque session identifiers, provider, seat numbers and fixed activity categories. Prompts, commands, paths and tool output stay out of the display and registry. The clock receives rendered pixels.

Activity is inferred from local records. A finished turn does not guarantee passing tests. Most silent sessions switch to waiting after one minute and rest after four. Recognized tests and builds can remain active for nine minutes. Terminal states last eight seconds. Long operations, missing file events, changed log formats and sleep can delay or hide updates. Nested subagents are excluded.

## Build and test

Use a Mac with Xcode, Node 24+, npm and zip. From a fresh clone run

```sh
npm ci --ignore-scripts
npm test
./script/build_and_run.sh --build-only
swift test -c release
open dist/PixelDesk.app
```

The build script bundles the renderer and classifier before the Swift tests run. The resulting development app uses ad hoc signing. Node is needed for building, the CLI and the optional JavaScript examples. Pixel Office in the installed Mac app runs entirely on system frameworks. To build both architectures set `UNIVERSAL=1`. Maintainers can pass a Developer ID Application identity through `SIGNING_IDENTITY` to enable hardened runtime and timestamping. Verify both slices, submit a ZIP to Apple for notarization, staple and validate the app, then create a fresh ZIP from the stapled copy.

### Sign a stable update

Use a fresh worktree from the latest `origin/main` with Node and the GitHub CLI. Keep signing on the release Mac.

1. Create a branch named `release/vX.Y.Z`. Increment the version in `package.json` and its lockfile and the integer build number in `script/build_and_run.sh`. Commit the candidate.
2. Run `node script/release.mjs pr`. It pushes only the release branch and opens a PR. Wait for `mac` and `check`, then squash or merge the PR on GitHub. Use a merge commit or squash to keep the full version bump in one diff.
3. Fetch main and check out the exact merge commit in a clean worktree. Run `node script/release.mjs verify PR_NUMBER` after the two post-merge jobs finish. This checks the PR, ancestry, version, build number, tag availability and CI without creating a tag.
4. Build, sign, notarize, staple and verify that commit as described below. When ready to ship, run `node script/release.mjs tag PR_NUMBER` from the same clean commit. It repeats verification and pushes just the version tag. Use that existing tag for the release.

The universal build resolves Sparkle through Swift Package Manager. After stapling, place the final ZIP in its own directory and run `./script/sign-appcast.sh dist/release/PixelDesk-macOS.zip` with the path to that ZIP. The script verifies the embedded public key against the dedicated Keychain account and signs the archive and feed. Keep the private key in the signing Keychain.

Create the GitHub release as a draft. Attach the exact `PixelDesk-macOS.zip`, `SHA256SUMS` and `appcast.xml` together to the matching version tag, then publish as latest. The updater reads [the latest release feed](https://github.com/hechen/pixel-desk/releases/latest/download/appcast.xml). Verify both signatures again on the downloaded files. Forks distributing a separate app must use their own bundle ID, update URL and signing keys.

`npm run build` builds the self-contained website at dist/index.html and browser editor at dist/Studio.html. Serve statically or open locally. The website and editor are standalone. Live weather requires the internet. Running `swift script/check-render.swift dist/Studio.html` exercises the live renderer in WebKit and requests Seattle weather without changing the clock.

The CLI uses its own untracked .clock.json next to the executable. The Mac app stores its pairing in Application Support/PixelDesk/clock.json. The JSON has fields ip (LAN IPv4) and mac (12 lowercase hex digits). Never include either private file in a public repository. The clock speaks plain HTTP. Keep it on a trusted local network. Never forward its port to the internet.

```sh
./pixel check
./pixel show codex work
./pixel gif designer done
./pixel run reviewer npm test
./pixel clock
```

## Community marketplace

The [public repository](https://github.com/hechen/pixel-desk) hosts the showcase, registry, SDK and submission checks. Device pairing stays on the Mac. Developers can follow [Submit a plugin](https://github.com/hechen/pixel-desk/blob/main/CONTRIBUTING.md) to create an entry, validate it with the shared SDK and submit through the website or a pull request. Website submissions publish automatically after owner approval. Check [Pocket Garden](https://github.com/hechen/pixel-desk/pull/1) for an example.

Open **Marketplace → Discover**. Search titles and authors. Choose **Install** to store a local version. In **Installed**, choose **Edit copy** to open a local copy of an animation or card in the pixel editor, or **+ Playlist** to add it without changing the draft. Use Undo to recover the previous draft in the same session. For generic feeds, **Set up feed** selects a local feed port. Start the appropriate helper yourself and choose **Connect**. **Refresh** checks for new versions. Updates require an explicit click. **Uninstall…** asks for confirmation before deleting the local installation. Playlists, active displays and editor copies are independent.

The website includes a snapshot of the validated registry at deployment. Select a plugin to preview it and copy its share link. **Install** opens a link such as `pixeldesk://install/last-light` on a Mac with Pixel Desk 0.9.1 or later. Only the identifier is passed. The app looks up the listing in its own catalog. Confirm Install or Update there. Opening the link never sends pixels or starts a helper. If no app opens, download and launch the latest version or search the app marketplace by name.

Community listings load from GitHub when opening the Mac marketplace. The request uses the fixed public contents API with a raw file fallback for first use. No sign-in, device details or local plugin list are sent. The last validated catalog and installed entries live in the local web data store. Clearing that store removes them. Installs made inside the embedded browser editor stay in that browser. The website’s Install links open the Mac app. Unpublished or removed listings may remain installed offline. Never run an untrusted companion program.

Run `swift script/check-market.swift dist/Studio.html` to install, reload, open and remove the Last Light listing in an isolated WebKit session. This check requires access to GitHub and never writes to the clock.

## Built-in catalog

Choose **Marketplace → Built-in**. The local catalog has ten animation packs and four built-in effects. A plugin file selects one known local renderer by ID. Unknown IDs and added fields are rejected. The experimental local feed SDK runs as a separate process. GitHub hosts the catalog. Pixel Desk has no remote code loader or payment system. Files are drafts. Do not treat either schema as stable. See art/packs.js and art/effects.js. The website and Mac app share the same catalog and renderer.

AppKit owns window lifetime, menu bar, native save and import dialogs, pairing and the restricted device bridge. WKWebView reuses the browser renderer and editing controls. The page cannot request arbitrary URLs through the bridge. Device writes go to the pinned LAN target, with redirection disabled. Pixel Desk is available under the [MIT license](LICENSE). gifenc's MIT notice is embedded in the HTML.
