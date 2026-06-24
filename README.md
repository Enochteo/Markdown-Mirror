# collaborative-md-file

The **bridge**: a small Node script that keeps a real `spec.md` file on disk in
sync with a shared Yjs room, **both ways** — edit the file (Obsidian, VS Code, an
AI agent) and it shows up for everyone in the room; edit in the room (a browser)
and it's written back to the file. This is Person 2's lane of a 3-person
collaborative-markdown project. It also includes the room **server** and a
read-only **share page with comments** (Person 3's lane), described below.

## How it all fits together

Everyone connects to one **room** (`spec-room`) hosted by `server.js`. Each
participant is just a client of that room; the **bridge** is the only client that
also owns a real file on disk.

```mermaid
flowchart LR
    CFG["config.js<br/>room URL · name · key"]
    FILE["spec.md<br/>(file on disk)"]
    BRIDGE["bridge.js<br/>the bridge"]
    SERVER["server.js<br/>room: spec-room<br/>Yjs v13 relay + /read"]
    EDITOR["test-client.html<br/>editable browser"]
    VIEWER["teammate's browser<br/>read-only /read page"]

    CFG -. imported .-> BRIDGE
    FILE <-->|"chokidar watch / atomic write"| BRIDGE
    BRIDGE <-->|"WebSocket · Yjs v13"| SERVER
    EDITOR <-->|"WebSocket · Yjs v13"| SERVER
    SERVER -->|"serves page over HTTP"| VIEWER
    VIEWER <-->|"WebSocket · read-only"| SERVER
```

A single edit travels like this, in either direction:

```mermaid
sequenceDiagram
    participant Disk as spec.md
    participant Bridge as bridge.js
    participant Room as server.js (room)
    participant Browser as browser

    Note over Disk,Browser: Edit on disk → everyone sees it
    Disk->>Bridge: file changed (chokidar)
    Bridge->>Room: push only the diff (WebSocket)
    Room->>Browser: broadcast update
    Browser-->>Browser: re-render live

    Note over Disk,Browser: Type in browser → written back to disk
    Browser->>Room: edit (WebSocket)
    Room->>Bridge: broadcast update
    Bridge->>Disk: atomic write (temp file + rename)
```

**Who built what:** the **bridge** (`bridge.js`, file ⇄ room, loop-safe) is
Person 2's lane; the **server + read-only share page + comments** (`server.js`,
`read.html`) is Person 3's lane; the live editor is Person 1's. The three lanes
meet only at the shared contract in `config.js` (same room name + text key).

## Run it locally

```powershell
npm install

# terminal 1 - the room server (yjs v13 relay + share page at /read)
npm run server

# terminal 2 - the bridge (watches spec.md, syncs both ways)
npm start
```

Then either:

- **See it in a browser:** open `test-client.html`, type, and watch `spec.md`
  change on disk (and vice-versa). It's a stand-in for the real editor.
- **Check it automatically:** in a third terminal, run `npm run smoke` — it
  verifies both sync directions and restores `spec.md`.

## Share it — server, read-only link, comments

`npm run server` runs the room relay **and** serves a clean read-only view, so a
teammate can read the live doc and leave comments with **no install**.

- **Read/comment link:** open `http://localhost:1234/read`. It renders the live
  markdown (read-only, sanitized) with a comments sidebar. Add `?room=NAME` to
  view a different room (default `spec-room`).
- **Health check:** `http://localhost:1234/health` returns `ok` (for cloud probes).
- **Comments** live in `ydoc.getArray('comments')` — separate from the markdown,
  so they never touch `spec.md`.
- **Sensitivity label (mock):** a "Confidential" banner; the Share button is
  blocked while the doc is labeled Confidential. UI-only demo (the label lives in
  `ydoc.getMap('meta')`). Add `?label=General` to preview the unblocked share flow
  (or `?label=Confidential` to force the blocked state).

### Make the link shareable (VS Code port forwarding)

The HTTP page and the WebSocket share one port, so forwarding **one** port (1234)
exposes both. We use VS Code's built-in port forwarding (dev tunnels) — no extra
install, work-PC friendly.

**On the host's machine (whoever runs the server):**

1. `npm run server` (listens on `:1234`).
2. In VS Code, open the **Ports** panel (Ctrl+\` → "Ports" tab, or
   *View → Command Palette → "Ports: Focus on Ports View"*).
3. **Forward a Port** → enter `1234`.
4. Right-click the row → **Port Visibility → Public** (required, or others hit a
   login wall).
5. Copy the forwarded address — it looks like
   `https://abc123-1234.usw.devtunnels.ms`. Share that for the read link.

**On each joiner's machine (bridge / editor):**

Convert the forwarded URL from `https://` to `wss://`, point `ROOM_URL` at it, and
start the bridge — no code change, no own server:

```powershell
$env:ROOM_URL = "wss://abc123-1234.usw.devtunnels.ms"
npm start
```

Quick check before starting the bridge: open `https://abc123-1234.usw.devtunnels.ms/health`
in a browser — it should show `ok`. (If it asks you to sign in, visibility isn't
**Public** yet.)

Notes: use **`wss://`** (not `ws://`) for a tunnel, and use the tunnel host as-is —
the port is baked into the URL, so don't append `:1234`.

### Where this is heading (one-click share)

The goal is to wrap the steps above into a "Share" action: the host clicks share,
and a joiner runs **one small script** that takes the shared URL, sets `ROOM_URL`,
and starts the bridge against their own `spec.md` — establishing the live link with
no manual setup. The pieces already support it (the bridge reads `ROOM_URL` from the
environment); the script is just glue over `npm start`.

### Always-on (optional)

Deploy `node server.js` to a free host (Render / Railway / Fly) for a permanent
URL. The server reads `PORT` from the environment, so no config is needed; rooms
are in-memory (the real source of truth is each person's `spec.md`).

## Files

- `server.js` — the room server: yjs v13 relay + read-only share page at `/read`,
  on one port.
- `read.html` — the read-only share page (live render, comments, mock label).
- `bridge.js` — the bridge (file ⇄ room, loop-safe).
- `config.js` — shared settings (room URL/name, text key, file path). Swap
  `ROOM_URL` to point at the production server.
- `test-client.html` — browser stand-in for the editor.
- `smoke-test.mjs` — automated round-trip check.
- `DECISIONS.md` — why things are the way they are (read before changing sync/server).
