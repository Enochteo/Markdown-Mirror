# Markdown Mirror

**Your Markdown file, mirrored live across every browser, disk, and AI agent.**

Real-time collaborative Markdown, except the document never gets trapped inside a web app. It stays a real `.md` file on your disk, so you (and your AI agents) keep editing it in the tools you already use, live, with everyone else.

> 📸 **[Screenshot: the home dashboard with `spec.md`, presence, and live activity]** _(drop an image at `docs/dashboard.png`)_

---

## The problem

Collaborative Markdown tools make you choose between "live with my team" and "it's my file":

- **HackMD, Notion, Loop:** great real-time editing, but the doc is locked inside their app. You can't open it in Obsidian or VS Code, and an AI agent can't touch it.
- **A plain `.md` file:** yours to edit anywhere, but the moment two people open it you get conflicts and "who has the latest copy?".

You shouldn't have to pick.

## What Markdown Mirror does

Markdown Mirror keeps one Markdown document mirrored live in three places at once, always in sync:

- ✍️ **In the browser:** a two-pane editor (source + live preview) with cursors and presence.
- 💾 **On your disk:** a real `.md` file. Open it in Obsidian or VS Code and type, changes flow to everyone.
- 🤖 **For AI agents:** point an agent at the file and it collaborates like any other teammate.

No conflict files, no lock-in, no "export to share". Edits merge automatically (CRDT), and the file on disk is always the real thing.

```mermaid
flowchart LR
    subgraph YOURS["Lives on your machine"]
      FILE["📄 spec.md<br/>(a real file)"]
      OBS["Obsidian / VS Code / AI agent"]
    end
    ROOM["🌐 Shared room<br/>(live, in memory)"]
    B1["🧑‍💻 Teammate's browser"]
    B2["👀 Read-only viewer"]

    OBS <--> FILE
    FILE <-->|"the bridge<br/>(both ways)"| ROOM
    B1 <-->|"live edits"| ROOM
    ROOM -->|"share link"| B2
```

## Why it's different

| | Markdown Mirror | HackMD / Notion / Loop |
|---|---|---|
| Doc is a real file on disk | ✅ | ❌ |
| Editable in Obsidian / VS Code | ✅ | ❌ |
| AI agents edit it directly | ✅ | ❌ |
| Real-time, conflict-free | ✅ | ✅ |
| No account or install to read | ✅ (share link) | ⚠️ |

The hard, differentiating part is the **bridge**: it mirrors a real file and the live room both ways, without echo loops, and writes the file atomically so Obsidian never reads a half-written doc.

## One edit, both directions

```mermaid
sequenceDiagram
    participant Disk as 📄 spec.md
    participant Bridge as 🔁 bridge
    participant Room as 🌐 room
    participant Browser as 🧑‍💻 browser

    Note over Disk,Browser: Edit on disk → everyone sees it
    Disk->>Bridge: file changed
    Bridge->>Room: push only the diff
    Room->>Browser: live update

    Note over Disk,Browser: Type in browser → written back to disk
    Browser->>Room: edit
    Room->>Bridge: broadcast
    Bridge->>Disk: atomic write (temp + rename)
```

## Also: Workspace documents

Beyond the main file-backed doc, you can spin up extra **Workspace documents** right in the browser: instant collaborative scratch docs and side specs, each its own live room.

- Click **New document**, give it a title + emoji, start typing together.
- They sync live with anyone you invite, and appear automatically for teammates.
- Honest by design: these live in the room and your browser only, they are **not** saved to disk like the main file.

> 📸 **[Screenshot: the "Workspace documents" section + New document dialog]** _(drop an image at `docs/workspace-docs.png`)_

## Try it in 60 seconds

```powershell
npm install
npm start
```

`npm start` is a guided launcher. Pick **host** or **join**:

- **Host:** choose a file to share (defaults to `spec.md`). It starts the room, the bridge, and the editor at `http://localhost:5173`. Forward port `1234` (and `5173` for browser editing) in VS Code to share.
- **Join:** paste the host's link and pick a local file. Your file becomes a live mirror of the shared doc, ready for Obsidian, VS Code, or an AI agent.

No browser-side setup to just read: open the host's `/read` link for a sanitized, view-only page.

## Under the hood

- **CRDT sync:** Yjs (v13) so edits merge with no conflict files.
- **Relay:** a tiny Yjs WebSocket server, plus a sanitized read-only `/read` page, on one port.
- **The bridge:** loop-safe, diff-based, atomic writes. The file seeds an empty room on startup, so content is never blanked out.
- **The contract:** room `spec-room`, body in `ydoc.getText("content")`. Extra docs use their own rooms; the bridge only ever touches the main file.

| Command | What it does |
|---|---|
| `npm start` | guided launcher (host or join) |
| `npm run server` | run the room relay only |
| `npm run bridge` | run the file ⇄ room bridge directly |
| `npm run smoke` | automated round-trip check |

Design notes and gotchas (why Yjs v13, how the loop guard works, why same-process tests lie) live in [`DECISIONS.md`](DECISIONS.md).

## Built with

Node.js · [Yjs](https://github.com/yjs/yjs) (CRDT) · `y-websocket` · `ws` · `chokidar` · CodeMirror · Vite · TypeScript
