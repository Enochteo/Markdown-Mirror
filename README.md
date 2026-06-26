# Markdown Mirror

A real-time collaborative Markdown editor where the document stays a real `.md` file on your disk. Edit it in the browser, in Obsidian, in VS Code, or with an AI agent, and everyone stays in sync.

*(Screenshot: the home view with `spec.md`, who's online, and recent activity. Add `docs/dashboard.png`.)*

## The problem

Collaborative Markdown tools make you choose between editing live with your team and keeping the document as your own file:

- HackMD, Notion, and Loop are good at real-time editing, but the document is locked inside their app. You can't open it in Obsidian or VS Code, and an AI agent can't touch it.
- A plain `.md` file is yours to edit anywhere, but the moment two people open it you get conflicts and stale copies.

Markdown Mirror gives you both at once: the live, shared editing, and a real file that is still yours.

## How it works

One Markdown document is mirrored, live, in three places at the same time:

- In the browser: a two-pane editor (Markdown source on the left, live preview on the right) with cursors and presence.
- On disk: a real `.md` file. Open it in Obsidian or VS Code and type, and the change reaches everyone.
- For AI agents: point an agent at the file and it edits alongside everyone else.

Edits merge automatically through a CRDT, so there are no conflict files, and the file on disk is always the real document.

```mermaid
flowchart LR
    subgraph LOCAL["On your machine"]
      FILE["spec.md (a real file)"]
      TOOLS["Obsidian / VS Code / AI agent"]
    end
    ROOM["Shared room (live, in memory)"]
    BROWSER["Teammate's browser"]
    VIEWER["Read-only viewer"]

    TOOLS <--> FILE
    FILE <-->|"the bridge, both ways"| ROOM
    BROWSER <-->|"live edits"| ROOM
    ROOM -->|"share link"| VIEWER
```

The piece that makes this work is the bridge. It mirrors the file and the room in both directions, avoids echo loops when it writes a change back, and saves the file atomically so an editor like Obsidian never reads a half-written document.

```mermaid
sequenceDiagram
    participant Disk as spec.md
    participant Bridge as bridge
    participant Room as room
    participant Browser as browser

    Note over Disk,Browser: Edit on disk, everyone sees it
    Disk->>Bridge: file changed
    Bridge->>Room: push only the diff
    Room->>Browser: live update

    Note over Disk,Browser: Type in the browser, it lands on disk
    Browser->>Room: edit
    Room->>Bridge: broadcast
    Bridge->>Disk: atomic write (temp file, then rename)
```

## Workspace documents

Alongside the main file-backed document, you can create extra Workspace documents directly in the browser: quick collaborative scratch docs and side specs, each its own live room.

- Click New document, give it a title, and start typing together.
- It syncs live with anyone you invite and shows up automatically for your teammates.
- These live in the room and your browser only. Unlike the main document, they are not written to disk.

*(Screenshot: the Workspace documents section and the New document dialog. Add `docs/workspace-docs.png`.)*

## Quick start

```powershell
npm install
npm start
```

`npm start` is a guided launcher. Choose host or join:

- Host: pick a file to share (it defaults to `spec.md`). The launcher starts the room, the bridge, and the editor at `http://localhost:5173`. To share, forward port `1234` in VS Code, and `5173` as well if you want others to edit in their browser.
- Join: paste the host's link and pick a local file. Your file becomes a live mirror of the shared document, ready to open in Obsidian or VS Code, or hand to an AI agent.

To just read, with no setup, open the host's `/read` link for a sanitized, view-only page.

## Under the hood

- Sync: Yjs (v13) CRDT, so edits merge with no conflict files.
- Server: a small Yjs WebSocket relay that also serves the read-only `/read` page, both on one port.
- Bridge: loop-safe, diff-based, with atomic writes. On startup an empty room is seeded from the file, so content is never blanked out.
- Contract: the room is `spec-room` and the body lives in `ydoc.getText("content")`. Workspace documents use their own rooms, and the bridge only ever touches the main file.

| Command | What it does |
|---|---|
| `npm start` | guided launcher (host or join) |
| `npm run server` | run the room relay only |
| `npm run bridge` | run the file-to-room bridge directly |
| `npm run smoke` | automated round-trip check |

Design notes and gotchas are in [DECISIONS.md](DECISIONS.md).

## Built with

Node.js, Yjs, y-websocket, ws, chokidar, CodeMirror, Vite, and TypeScript.
# Markdown-Mirror
