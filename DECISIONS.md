# Decisions & Notes

Key decisions and gotchas for this repo (the **bridge** — Person 2's lane). Read
this before changing the sync or server setup.

## The shared contract (must match teammates exactly)

These live in `config.js` and are the only coordination point between lanes.
Don't change them without telling the team.

- **Room URL** — `ws://localhost:1234` for local dev; Person 3's public `wss://...`
  for the real demo. Swap via the `ROOM_URL` env var (one-line change, no code edit).
- **Room name** — `spec-room`.
- **Text key** — `ydoc.getText('content')`, the markdown body. The editor (Person 1)
  uses this exact key.
- **Comments** — `ydoc.getArray('comments')` is **Person 3 only**. The bridge must
  never read or write it.

## We pin yjs to the stable v13 line

The whole client stack (bridge + editor) uses **yjs v13**, the current *stable*
release. **yjs v14 exists but is a pre-release (beta)** — newer number, not the
recommended version. Don't "upgrade" to v14 expecting it to be better; it isn't
ready, and it's wire-incompatible with v13 (see below).

## `server.js` — the room server

The Yjs room server everyone connects to (`npm run server`). It holds each room's
shared doc and relays edits to all clients, and on the **same port** serves the
read-only share page at `/read` — so a single tunnel exposes both.

- It is **not invented tech** — it's the standard y-websocket reference server
  pattern, built from yjs's own official libraries (`y-protocols`, `lib0`, `ws`),
  pinned to stable **yjs v13** so it speaks the same language as the clients.
- Rooms are **in-memory**: the real source of truth is each person's `spec.md`, so
  no persistence is needed for the demo.
- It replaced the earlier throwaway `dev-server.js` (same relay; `server.js` adds
  the share page + health check). Point `ROOM_URL` at a tunnel/cloud URL to go
  remote — the bridge and editor code don't change.

### Why we don't use `@y/websocket-server`

The "official" current room-server package (`@y/websocket-server`) is built on the
**yjs v14 beta**. A v14 server **cannot decode v13 clients' edits** — it crashes on
every update with `TypeError: store.getClock is not a function` and silently drops
the edit. The websocket connects fine and the client looks connected, but nothing
syncs. We removed that package and use `dev-server.js` (v13) instead.

The older server that used to ship *inside* `y-websocket` was **removed** in
`y-websocket` v3 (so `npx y-websocket` no longer works). That's why we don't just
run the bundled one.

## Testing gotcha: same-process clients bypass the server

`y-websocket` also syncs clients in the **same Node process** via an in-memory
`BroadcastChannel`. So a test that spins up two clients in one script can "pass"
without ever exercising the server relay. To truly test the server path, run
clients as **separate processes** (e.g. the bridge in one terminal, a reader in
another).

## Sync design (the bridge)

- **File -> room: diff, don't overwrite.** On a file change we apply only the
  changed range (common prefix/suffix) to the shared text, so a save never stomps
  a concurrent edit from someone else in the room.
- **Room -> file: atomic write** (planned). Write a temp file then rename, so
  editors like Obsidian never read a half-written file.
- **Loop guard** (planned). The room->file write will re-trigger the file watcher;
  block that echo so the bridge never bounces its own writes back into the room.

## Environment note: OneDrive

Krishna's Obsidian vault lives on OneDrive, which also syncs files. Test the bridge
against a file **inside this repo**, not inside the vault, so OneDrive and the
bridge aren't fighting over the same file.
