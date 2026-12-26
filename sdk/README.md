# Pixel Agents local feed SDK

Experimental v1 · Mac companion 0.4 · 52 × 16 pixels

## Start here

Use Node 22.18+ with TypeScript stripping enabled, or Node 24+. From the unpacked sdk folder run `npm start`. No dependencies are needed to run the examples. In the Mac app choose **Plugins → Local feed**, enter **43791** and choose **Connect**. The example shows the percentage of today that has elapsed. Choose **Start live display** or add it to your playlist. If a display is already playing, select **Update live display**.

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

Listen on **127.0.0.1** on a port from 1024 through 65535. Respond to `GET /pixel-agents/v1` with HTTP 200 and UTF-8 application/json, at most 65,536 bytes. The Mac checks about every 10 seconds while the face is active. Cache hits and retries can change the interval. Redirects are rejected. No clock address, auth token or executable crosses this boundary.

Each response includes numeric `version` equal to 1, `expires` as an integer Unix timestamp in **milliseconds** in the next hour, and one scene. The helper defaults to 45 seconds of validity. Unknown fields are rejected. Expired responses cannot be rendered again. A disconnected clock can keep looping the last pixels it received. Avoid sensitive content.

- **card** requires `type` equal to `card` plus nonempty strings `label` and `value`. Each line accepts 1–13 English letters, spaces, digits or punctuation from `.,:!?+&%°'/-`. Letters display in uppercase. Optional `accent` is cyan, gold, green, pink, red or violet. Optional `progress` is a number from 0 through 1.
- **frames** requires `type` equal to `frames` plus an array `frames` of 1–32 strings and `delay` in milliseconds from 60 to 1500 in steps of 10. Each string has 832 lowercase hex characters, one palette index per pixel, left to right then top to bottom. Pixel (x,y) is at offset y × 52 + x. The TypeScript frame helper takes a pixel callback.

Palette in index order from 0 to f

```
000000 fff4da 152038 344573 849ac7 c5e6ff ff7390 ffbe50
51e8ff 2972cb ff9354 d54937 e09bff 8249da 69f3bc 189780
```

See src/protocol.js for the validator shared with the app. A feed is a separate program you choose to run. Review its source and dependencies first. Pixel Agents never downloads or launches plugin code. The starter rejects browser Origin requests and unexpected Host values. Other local processes can read a loopback feed. Keep credentials and private metadata out of responses. This draft protocol may change.

## Submit a marketplace listing

Use the [submission guide](https://github.com/hechen/pixel-agents/blob/main/CONTRIBUTING.md) and fork the public catalog. The manifest and command line helper are included here. From the root of the fork, copy sdk/examples/card.json to my.local.json. Set your own ID, author, name, description and scene. Run `node sdk/submit.mjs add my.local.json` and `node sdk/submit.mjs check`. Submit the resulting registry.json change for review.

Local feeds can ship a preview and port. Installing a feed never starts a server. Static card and frame plugins work without a companion.
