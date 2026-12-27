# Pixel Desk local feed SDK

Experimental v1 · Mac companion 0.4 · 52 × 16 pixels

## Start here

Use Node 22.18+ with TypeScript stripping enabled, or Node 24+. From the unpacked sdk folder run `npm start`. No dependencies are needed to run the examples. In the Mac app choose **Local feed → Connect a program on this Mac** (on 0.9.4 and earlier, **Plugins → Local feed**), enter **43791** and choose **Connect**. The example shows the percentage of today that has elapsed. Choose **Start live display** or add it to your playlist. If a display is already playing, select **Update live display**.

Try the animated waves with `node examples/tide.ts` and port **43792**. Leave the chosen process running. Stop it with Control-C. The browser preview uses sample data. The Mac app fetches your feed.

To develop, run `npm ci --ignore-scripts`, `npm run check` and `npm test`. Create a file in examples with this content and run it with Node.

```ts
import {serve} from '../src/index.ts'

serve(() => ({
  type: 'card',
  label: 'READING',
  value: '36 OF 60',
  accent: 'green',
  progress: 36 / 60
}), 43793)
```

The callback can return a Promise. Cache slow data outside the request handler. The host can time out after three seconds of inactivity or five seconds in total. The starter returns HTTP 503 on invalid output. Call packet(scene) in your tests for a validation error.

## Write a producer in another language

Listen on **127.0.0.1** on a port from 1024 through 65535. Respond to `GET /pixel-desk/v1` with HTTP 200 and UTF-8 application/json, at most 65,536 bytes. The Mac checks about every 10 seconds while the face is active. Cache hits and retries can change the interval. Redirects are rejected. No clock address, auth token or executable crosses this boundary.

Each response includes numeric `version` equal to 1, `expires` as an integer Unix timestamp in **milliseconds** in the next hour, and one scene. The helper defaults to 45 seconds of validity. Unknown fields are rejected. Expired responses cannot be rendered again. A disconnected clock can keep looping the last pixels it received. Avoid sensitive content.

- **card** requires `type` equal to `card` plus nonempty strings `label` and `value`. Each line accepts 1–13 English letters, spaces, digits or punctuation from `.,:!?+&%°'/-`. Letters display in uppercase. Optional `accent` is cyan, gold, green, pink, red or violet. Optional `progress` is a number from 0 through 1.
- **frames** requires `type` equal to `frames` plus an array `frames` of 1–32 strings and `delay` in milliseconds from 60 to 1500 in steps of 10. Each string has 832 lowercase hex characters, one palette index per pixel, left to right then top to bottom. Pixel (x,y) is at offset y × 52 + x. The TypeScript frame helper takes a pixel callback.

Palette in index order from 0 to f

```
000000 fff4da 152038 344573 849ac7 c5e6ff ff7390 ffbe50
51e8ff 2972cb ff9354 d54937 e09bff 8249da 69f3bc 189780
```

See src/protocol.js for the validator shared with the app. A feed is a separate program you choose to run. Review its source and dependencies first. Pixel Desk never downloads or launches plugin code. The starter rejects browser Origin requests and unexpected Host values. Other local processes can read a loopback feed. Keep credentials and private metadata out of responses. This draft protocol may change.

## Submit a marketplace listing

Use the [submission guide](https://github.com/hechen/pixel-desk/blob/main/CONTRIBUTING.md) and fork the public catalog. The manifest and command line helper are included here. From the root of the fork, copy sdk/examples/card.json to my.local.json. Set your own ID, author, name, description and scene. Run `node sdk/submit.mjs add my.local.json` and `node sdk/submit.mjs check`. Submit the resulting registry.json change for review.

Local feeds can ship a preview and port. Installing a feed never starts a server. Static card and frame plugins work without a companion.

## Pixel Office stage animations

A stage listing changes one activity for a character chosen at installation. Use **Share… → Save pack…** in the stage editor. From the repository root, convert your pack with the ID, GitHub username, name, description, version and stage.

```sh
node sdk/from-pack.mjs stage-done.pixel.json stage-my-spark yourlogin "My Spark" "A spark when work finishes." 1 done > spark.local.json
node sdk/submit.mjs add spark.local.json
node sdk/submit.mjs check
git diff -- registry-v2.json
```

You can upload the generated listing through **Submit plugin JSON** or submit the catalog diff by pull request. Stage listings live in `registry-v2.json` with `schema` 2. The original catalog and local feed format stay at v1. Use the same author, ID and stage when increasing the version.

The scene has four fields. Set `type` to `stage`, choose a `stage` from [the stage list](src/stages.js), set `delay` to 60–1500 ms in steps of 10 and supply 1–48 strings in `frames`. Each string holds 320 pixels in row order at offset `20 * y + x`. Use one lowercase base-24 digit per pixel. Indices 0–f follow the palette above. Indices g–n are `ff82be ce407f c2ed6f 54953a ffe47d e18423 a3aaff 5755c4`. Leave the right 32 columns of the exported 52 × 16 pack empty. Pixel Office draws the session label and rotation dots there at runtime.

## Pixel Office characters

Pixel Desk understands a four-pose sheet inside an ordinary marketplace animation. This convention is experimental. Older hosts can display the whole sheet. Each frame contains **idle, work, done, error** from left to right, one 13 × 13 square per pose. Keep the last three rows empty for desks and include visible pixels in every pose. Idle means resting. Work covers an active turn. Done marks a finished turn. Error covers cancellation or an observed agent error.

From the public repository root, copy [the Sprig example](examples/office.ts) to a file beside it. Choose your own ID beginning with `office-`, author, name, description and pixel art. The draw callback gets a pose, a zero-based frame number and a dot function. Coordinates run from 0 through 12. Palette index 0 is empty. This example draws a blinking face.

```ts
import {character} from '../src/office.js'

const scene = character(8, 120, (pose, tick, dot) => {
  const ink = pose === 'error' ? 6 : pose === 'done' ? 14 : 8
  const y = pose === 'done' && tick < 4 ? 3 : 5
  for (let x = 2; x <= 10; x++) {
    dot(x, y, ink)
    dot(x, y + 6, ink)
  }
  for (const x of [4, 8]) {
    dot(x, y + 2, ink)
    if (pose !== 'idle' && tick !== 7) dot(x, y + 3, ink)
  }
})
```

Use 1–32 frames. Both desks share a 32-frame loop sampled every 120 ms. Choose 4, 8, 16 or 32 frames at 120 ms to loop smoothly. Other timing is sampled and may skip frames or restart early. Run `node sdk/examples/office.ts > sprig.local.json` to inspect the generated example. From the standalone SDK folder omit the leading `sdk/`.

### Draw instead of coding

In the Mac app choose **Agents → Pixel Office → Edit sheet**. The four poses occupy columns 0–12, 13–25, 26–38 and 39–51 in rows 0–12. Use only the first 16 palette swatches including the eraser. Click **Save pack**. This exports an editable draft. To publish a general animation, use the full canvas and choose an ID without the office prefix.

```sh
node sdk/from-pack.mjs my.pixel.json office-moss your-login "Moss" "A tiny green helper." > moss.local.json
node sdk/submit.mjs add moss.local.json
node sdk/submit.mjs check
```

Replace the draft filename, ID, GitHub login and description with your own. In a fork of the public repository, review the registry diff and submit only registry.json. Append a version number after the description for updates. The character receives no session data. Only pixels are installed.
