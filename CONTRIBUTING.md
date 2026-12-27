# Contribute to Pixel Desk

For Mac, editor or SDK changes, [build and test from source](GUIDE.md#build-and-test). Include a short description of the user-visible change, a regression test where possible and the macOS version you tested. Use synthetic session events and sample devices. Keep local settings, logs and signing credentials out of the repository. Contributions to the codebase are under the [MIT license](LICENSE).

## Submit a Pixel Desk plugin

Use an original animation, a two-line card or a local feed. The app reads a reviewed JSON catalog from this repository. An install saves the selected version on the Mac. The app never runs code from a listing.

## Submit from the website

1. Open the [marketplace](https://hechen.github.io/pixel-desk/#market) and choose **Submit a plugin**. Create a card, animation, character or local feed. For art, draw in the browser and select **Use current drawing**, or choose a saved pixel pack. For an existing SDK listing, choose **Submit plugin JSON** in [Creator tools](https://hechen.github.io/pixel-desk/#create).
2. Use your own GitHub login. Choose **Submit for review** and inspect the preview. For a live feed, include an HTTPS source URL, setup steps and a description of data access and network calls. Leave credentials and private data out.
3. Confirm you can share the work, then choose **Continue to GitHub**. Sign in as the listed creator. GitHub opens a draft issue. Large animations may require **Copy submission** and one paste into the issue body.
4. Check the draft and choose **Create** on GitHub. This makes the submission public. Keep the generated body intact so the validator can match the preview, metadata and author. Put additional notes in a comment. Follow the issue for review.

GitHub checks your submission automatically. Once the repository owner approves it, GitHub updates the Mac catalog, publishes the website and closes the issue after verifying both copies. Opening a draft never publishes a plugin. You can submit an update through **Submit plugin JSON** with the same author and ID and a higher version. If you prefer to work in Git, **Export JSON** saves a copy for the pull request route below.

## Submit a Pixel Office stage animation

Open **Agents → Pixel Office → Sessions → Stage animations**. Select a character and stage, draw your animation, then choose **Share… → Open marketplace**. The form loads the stage, timing and pixels. Follow steps 2–4 above. You can also choose **Pixel Office stage animation** on the website, select a stage and use **Open stage editor** or upload a saved stage pack. Only submit art you have permission to distribute.

A stage listing targets one activity such as Thinking, Tools or Done. The person installing it chooses a character. Use a unique `stage-` ID and keep the original stage for every update. Follow the [stage SDK guide](sdk/README.md#pixel-office-stage-animations) for programmatic creation. The app reads stage listings from `registry-v2.json` alongside the original `registry.json`. Older apps continue to use the original catalog.

## Submit a Pixel Office character

Use [the character guide](sdk/README.md#pixel-office-characters) to create a four-pose sheet in the editor or TypeScript. Use an ID beginning with `office-` for characters. The validator checks every pose and the reserved rows. Normal animations still use the full 52 × 16 canvas. Generate your own manifest and follow steps 3–5 below using that file. Include all four poses in the PR preview and confirm you have permission to distribute the artwork.

## Submit by pull request

1. [Fork this repository](https://github.com/hechen/pixel-desk/fork) and clone your fork. Use Node 24 or later.
2. From the repository root, run `cp sdk/examples/card.json my.local.json`. Edit your copy. Use your GitHub login for `author`, a unique lowercase `id`, and version 1. The example card should describe your own display.
3. Run the following commands. They only change files in your checkout.

```sh
node sdk/submit.mjs add my.local.json
node sdk/submit.mjs check
git diff -- registry.json registry-v2.json
```

4. Commit only the changed catalog file (`registry-v2.json` for stages, `registry.json` for everything else) on a branch in your fork. Push it to your fork and [open a pull request](https://github.com/hechen/pixel-desk/compare). Describe the result and include a preview if possible.
5. A maintainer reviews the author, display, data sources, rights and usability. The automated check validates the proposed registry with the base branch validator. After merge to main, users can choose **Marketplace → Refresh** in the Mac app. GitHub caches may take several minutes to update.

For updates keep the same ID and author, increment the integer version and rerun the commands. Updates require an explicit click. A maintainer may remove a listing. Existing offline installs remain until their users remove them.

## Scene choices

All listings require an ID (3–48 lowercase letters, digits or hyphens, starting with a letter), a name up to 34 characters, an author, a positive integer version, a description up to 144 characters and one scene. Keep metadata plain text. Each catalog accepts up to 64 entries and 512 KiB. Do not add new fields. The shared [validator](sdk/src/registry.js) is authoritative.

- **Card** uses the [sample manifest](sdk/examples/card.json). Use up to 13 supported characters per line.
- **Stage animation** uses a 20 × 16 canvas with 1–48 frames and 24 palette indices. See [Heart Hop](registry-v2.json) for an example.
- **Animation** uses `{"type":"frames","delay":120,"frames":[...]}`. Each frame is 832 lowercase hex characters. Use the SDK frame helper to create them. Choose 1–32 frames and a delay of 60–1500 ms in 10 ms increments. The host supplies version and expiry for static scenes. See the [palette and frame guide](sdk/README.md).
- **Feed** uses a preview plus a loopback port. List the public source repository and setup steps in your submission. Include a short, readable setup hint in the description. An installed feed prepares the port. Users first review and start the separate companion themselves and then choose **Connect**. Never ask users to put tokens in a listing.

```json
{
  "type": "feed",
  "port": 43791,
  "preview": {"type": "card", "label": "DAY PROGRESS", "value": "68% OF DAY", "progress": 0.68, "accent": "gold"}
}
```

## Review a website submission

1. Open the [plugin review queue](https://github.com/hechen/pixel-desk/actions/workflows/submission.yml) and select the latest run for the issue. The first job checks the GitHub author, consent, preview, scene, version and catalog limits. Invalid submissions stop here.
2. Use **Preview the submitted pixels** in the run summary. Check the artwork, authorship and distribution rights. For feeds, inspect the companion source and setup instructions in the linked issue. Treat all submission text as untrusted. The automation never runs a contributor’s helper.
3. Choose **Review deployments → plugin-review → Approve and deploy**. This is the only approval required. Choose **Reject** to stop publication.

After that one approval, the publisher puts the proposed catalog on a temporary `plugin-ci/` branch and starts **Registry** (`check`) and **Mac app** (`mac`). No creator PR, second approval or personal token is needed. Both checks must pass on the exact candidate commit. GitHub excludes dispatched jobs from required checks, so the approved publisher verifies each named job and reports its result as a commit status linked to the job log. Ordinary PRs use GitHub’s native checks. The publisher rechecks the owner approval and original issue, then fast-forwards `main` to that commit. If another change lands first, it rebuilds and retests against the new base, up to three attempts. A failed check leaves the issue open and the catalog unchanged. See the CI links in the publication log.

GitHub Pages rebuilds from main. The issue closes after the approved listing is verified on both main and GitHub Pages for the [original catalog](https://hechen.github.io/pixel-desk/registry.json) or [stage catalog](https://hechen.github.io/pixel-desk/registry-v2.json).

An edit or reopen starts another review. If the listing changed meanwhile, have the creator submit against the updated catalog. If deployment or verification fails after a catalog update, the listing may already be visible on Mac. Re-run the failed jobs to finish publication. Repeating the same publication will not duplicate the entry.

### Optional local inspection

From an up-to-date checkout, use Node 24+ and replace 42 with the issue number.

```sh
node script/review-plugin.mjs 42
node script/review-plugin.mjs 42 --save
```

The second command saves a validated snapshot as `<id>.local.json` without overwriting an existing file. Preview it with **Submit plugin JSON** and close the dialog. This leaves the submission and catalog unchanged.

## Review and reporting

Keep submissions limited to your own entry. No secrets, executables, scripts, remote images, tracking, misleading branding, rapid flashing or unlicensed assets. Avoid private information in the PR and any sample data. Maintainers should verify the contributor controls the listed account before merging updates. Inspect the diff for removals or unrelated edits. Test the display on the 52 × 16 grid. Review any companion source separately.

[Report a broken listing](https://github.com/hechen/pixel-desk/issues/new) with the plugin ID, version and reproduction steps. For a suspected security issue, keep private data and exploit details out of public issues.
