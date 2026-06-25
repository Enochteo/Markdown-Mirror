# collaborative-md-file

A real-time collaborative Markdown editor where the document also stays a real `.md` file on disk, so Obsidian and AI agents can edit it directly. Everyone connects to one shared Yjs (CRDT) room over WebSockets, and a small bridge keeps a real file in lockstep with that room, both ways.

## The three surfaces

- **The bridge** (`bridge/`): a small Node script that mirrors a real file to the room and back. It is loop-safe, diff-based, and writes atomically. Edit the file (Obsidian, VS Code, an agent) and everyone in the room sees it; edit in the room and it is written back to the file.
- **The server** (`server/`): the Yjs v13 room relay everyone connects to, plus a read-only, sanitized share page at `/read`, both on one port.
- **The editor** (`person1-editor/`): a two-pane browser editor (Markdown source on the left, live preview on the right) with cursors and presence. It is its own package.

The three meet only at the shared contract: room `spec-room`, with the Markdown body in `ydoc.getText("content")`. Comments live separately in `ydoc.getArray("comments")`, and the bridge never touches them.

## Quick start

```powershell
npm install
npm start
```

`npm start` is a guided launcher. It asks whether you want to **host** or **join**, then starts and supervises the right processes in that one terminal, with labeled output and a clean Ctrl+C that stops everything. There are no manual environment variables and no guessing which port is which.

## Host: share a file you own

Run `npm start` and pick **host**. It asks:

- **Which file to share** (defaults to `spec.md`).
- **Whether to also open the browser editor** at `http://localhost:5173`.

It then starts the room server, the bridge (syncing your file both ways), and optionally the editor, and prints a summary of every surface and URL.

To let others reach it, forward a port with VS Code (no extra install). Open the **Ports** view from the **View** menu, or the Command Palette and run **Ports: Focus on Ports View**:

1. Add a port and enter `1234`.
2. Right-click the row and set **Port Visibility** to **Public**, otherwise others hit a login wall.
3. Copy the `https://...` address. The read link is that address plus `/read`. Joiners paste the same address into the launcher's join flow.

The HTTP page and the WebSocket share one port, so forwarding `1234` exposes both. Quick check before sharing: open `https://<your-forwarded-host>/health`, which should show `ok`.

### Let teammates edit in the browser too (optional)

The browser editor can be shared across computers. Forward `5173` as well (same steps, set it **Public**) and send your forwarded `5173` link. When a teammate opens it, the editor auto-connects back to your room on `1234`, so they edit the live document from their own browser with no setup on their side. The in-app **Share** button walks through all three ways to collaborate and builds the exact link to send.

## Join: get the shared doc as a live local `.md`

Run `npm start` and pick **join**. It asks:

- **The host URL**: paste the `https://...` forwarded link or a `wss://...` URL. The launcher converts it for you and checks `/health`.
- **Which local file to mirror** (defaults to `spec.md`).

A bridge starts, and your local file becomes a live mirror of the shared doc. Open it in Obsidian or VS Code, or point an agent at it: edits sync both ways. This is the Obsidian and agent use case.

## Browser-only viewing

No setup. Open the host's `/read` link. It renders the live Markdown (read-only, sanitized) with a comments sidebar and a mock sensitivity-label banner. Add `?room=NAME` to view a different room (the default is `spec-room`). For full editing in the browser (not just viewing), open the host's forwarded `5173` link instead.

## What each surface and URL is

| URL | What it is |
|-----|------------|
| `ws://localhost:1234` | the room relay (WebSocket) |
| `http://localhost:1234/read` | read-only, sanitized share page with comments |
| `http://localhost:1234/health` | health probe, returns `ok` |
| `http://localhost:5173` | the full editor |

The editor at `:5173` is a single app with two screens: a **home** page (the live document, who's here, recent activity, and an in-app guide to the three ways others can collaborate) and the **editor** itself (Markdown source on the left, live preview on the right). The top-right **Share** button opens that same collaboration guide. The read page at `/read` stays a separate, sanitized, view-only surface.

## Start, stop, and change the file

**Start.** Run `npm start`, choose **host** or **join**, and answer the prompts (press Enter to accept `spec.md`). The prompts run every time: nothing is saved between runs. See the Host and Join sections above for the full flows.

**Stop.** Press Ctrl+C in the terminal that is running it. This disconnects cleanly (it closes the file watcher and the WebSocket connection), and the file on disk is left untouched at its last synced state.

- A **joiner** who stops keeps their local file; it simply stops syncing.
- The **host** who stops also stops the server, bridge, and editor together, which disconnects everyone, because the room lives in the server's memory. To also kill the public link, stop forwarding the port in the VS Code Ports panel (or set it back to Private).
- A browser **reader** just closes the tab.

**Change which file you sync.** The path is not saved anywhere: it is the answer you gave at the prompt, held only for that run, and it defaults to `spec.md` (see `bridge/config.js`). The bridge watches that exact path, so moving the file on disk stops the sync (move it back, or repoint the bridge). To point at a different file, stop the bridge with Ctrl+C and run `npm start` again with the new path. To skip the prompts, set the path directly and run the bridge:

```powershell
$env:ROOM_URL = "wss://<host-tunnel>"
$env:FILE_PATH = "C:\path\to\your\file.md"
npm run bridge
```

## Startup behavior (no blank-out)

When the bridge starts against an **empty** room, the on-disk file becomes the source of truth: its content seeds the room. When the room **already has content**, the room wins and is written to the file. So a file's content is never lost to an empty room, and a populated room is never clobbered by an empty file.

## Project layout

```
collaborative-md-file/
  package.json          root scripts orchestrate the launcher + lanes
  spec.md               sample shared document (the default file to sync)
  scripts/
    start.mjs           the guided entry point (npm start)
  bridge/
    bridge.js           file <-> room sync (loop-safe, diff-based, atomic)
    config.js           the shared contract (room name, URL, text key, file path)
  server/
    server.js           Yjs v13 relay + /read share page + /health
    read.html           the read-only share page
  test/
    smoke-test.mjs      automated cross-process round-trip check
  person1-editor/       the browser editor (its own package)
```

## Scripts

- `npm start`: the guided launcher (host or join).
- `npm run bridge`: run the bridge directly. Driven by `ROOM_URL` and `FILE_PATH` (see `bridge/config.js`).
- `npm run server`: run the room server only.
- `npm run smoke`: automated round-trip check. Start a host first (`npm start`, host, `spec.md`), then run this in another terminal. It verifies both sync directions and restores `spec.md`. Run it as a separate process: same-process clients sync through an in-memory channel and give false passes (see `DECISIONS.md`).

## How it fits together

Everyone connects to one room hosted by `server/server.js`. Each participant is just a client of that room; the bridge is the only client that also owns a real file on disk.

```mermaid
flowchart LR
    FILE["spec.md<br/>(file on disk)"]
    BRIDGE["bridge/bridge.js<br/>the bridge"]
    SERVER["server/server.js<br/>room: spec-room<br/>Yjs v13 relay + /read"]
    EDITOR["person1-editor<br/>two-pane editor"]
    VIEWER["teammate's browser<br/>read-only /read page"]

    FILE <-->|"chokidar watch / atomic write"| BRIDGE
    BRIDGE <-->|"WebSocket, Yjs v13"| SERVER
    EDITOR <-->|"WebSocket, Yjs v13"| SERVER
    SERVER -->|"serves page over HTTP"| VIEWER
    VIEWER <-->|"WebSocket, read-only"| SERVER
```

A single edit travels like this, in either direction:

```mermaid
sequenceDiagram
    participant Disk as spec.md
    participant Bridge as bridge/bridge.js
    participant Room as server/server.js (room)
    participant Browser as browser

    Note over Disk,Browser: Edit on disk, everyone sees it
    Disk->>Bridge: file changed (chokidar)
    Bridge->>Room: push only the diff (WebSocket)
    Room->>Browser: broadcast update
    Browser-->>Browser: re-render live

    Note over Disk,Browser: Type in browser, written back to disk
    Browser->>Room: edit (WebSocket)
    Room->>Bridge: broadcast update
    Bridge->>Disk: atomic write (temp file + rename)
```

## Configuration

Everything is driven by environment variables, so nothing in `bridge/config.js` is hand-edited. The launcher sets these for you per intent:

- `ROOM_URL`: the room server, default `ws://localhost:1234`.
- `FILE_PATH`: the file the bridge syncs, default `spec.md`.
- `ROOM_NAME`: `spec-room`, part of the contract, do not change.
- `PORT`: the server's port, default `1234`.
- `VITE_DOC_NAME`: the file name shown in the editor UI. In host mode the launcher sets it to the base name of the file you chose, so the editor shows your actual document (not a hardcoded `spec.md`).

For an always-on room, deploy `server/server.js` to a free host (Render, Railway, Fly). It reads `PORT` from the environment, and rooms are in-memory because the real source of truth is each person's file.

## More

See `DECISIONS.md` for the gotchas: why Yjs is pinned to v13, why same-process tests give false passes, and how the bridge stays loop-safe and seeds an empty room from the file.
