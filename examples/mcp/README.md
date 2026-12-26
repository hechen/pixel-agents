# Put an AI agent on your clock

Run this reference server on the Mac that runs Pixel Desk. An MCP client launches it over standard input and output. The server exposes three tools and serves a **read-only** local JSON feed. The Mac polls that feed and sends pixels to the clock. The agent never needs a device address.

## Set up

Use Node 24 or newer. From the root of this repository run these commands.

```sh
cd examples/mcp
npm ci --ignore-scripts
npm test
node -p "process.execPath"
pwd
```

Use those last two paths to configure your MCP client. For clients that accept an mcpServers object, replace the example paths and repository in this fragment. Keep your other servers intact.

```json
{
  "mcpServers": {
    "pixel-desk": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/pixel-desk/examples/mcp/server.mjs"],
      "env": {"PIXEL_REPO": "hechen/pixel-desk", "PIXEL_PORT": "43795"}
    }
  }
}
```

Start the server from your MCP client. In Pixel Desk open **Local feed → Connect a program on this Mac** (on 0.9.4 and earlier, **Plugins → Local feed**) and connect to **43795**. Choose **Start live display**, **Replace**, **Update live display**, or add the feed to a playlist. You can also inspect it without a clock with `curl http://127.0.0.1:43795/pixel-desk/v1`.

Use one server per port. If the client starts multiple sessions, give each its own port and add each feed to the playlist. Stop the client to stop the server. The clock can keep showing its last frame until another display replaces it.

## Tools

| Tool | Arguments | Effect |
| --- | --- | --- |
| `github_stats` | `{}` | Reads star, fork, open PR and open issue counts for the configured public repo. Leaves the display alone. |
| `github_stats` | `{"display":true}` | Shows the four counts for five minutes. Checks GitHub at most once every 15 minutes after success. |
| `show_status` | `{"phase":"testing","completed":8,"total":12,"seconds":90}` | Shows a progress bar. Use observed counts. |
| `show_status` | `{"phase":"review","number":42}` | Asks for a human review on the desk display. |
| `clear_status` | `{}` | Returns the feed to standby on the next poll. |

Phases are building, testing, review, waiting, deploying, done and failed. Progress accepts integers up to 9999. Status duration is 15–600 seconds and defaults to 90. The Mac polls roughly every ten seconds. The latest display command wins. There is no event history.

### Give your agent a routine

> When you start the build, show building. During the test run, report actual completed and total tests every 30 seconds. If the build fails, show failed for five minutes and explain the error in chat. When a real pull request needs my attention, show review with its number. Do not send code, filenames or messages to the clock.

> At the end of the session, use github_stats with display enabled. Tell me the number of open PRs separately from open issues. Do not modify any GitHub items.

The example accepts preset states and numbers only. It does not read your prompts, run shell commands, or modify GitHub. The optional lookup contacts api.github.com for the public repository you set at launch. No access token is needed. Local processes can read the feed. Use only public-safe numbers. Tool success confirms the local feed changed, not physical delivery.
