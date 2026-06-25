# Decisions & Notes

Key decisions and gotchas for this repo (the **bridge**, Person 2's lane). Read
this before changing the sync or server setup.

## The shared contract (must match teammates exactly)

These live in `bridge/config.js` and are the only coordination point between lanes. Don't change them without telling the team. The guided launcher (`npm start`) sets `ROOM_URL` and `FILE_PATH` through the environment, so `bridge/config.js` is never hand-edited to change a file or URL.

- **Room URL**: `ws://localhost:1234` for local dev; Person 3's public `wss://...`
  for the real demo. Swap via the `ROOM_URL` env var (one-line change, no code edit).
- **Room name**: `spec-room`.
- **Text key**: `ydoc.getText('content')`, the markdown body. The editor (Person 1)
  uses this exact key.
- **Comments**: `ydoc.getArray('comments')` is **Person 3 only**. The bridge must
  never read or write it.

## We pin yjs to the stable v13 line

The whole client stack (bridge + editor) uses **yjs v13**, the current *stable*
release. **yjs v14 exists but is a pre-release (beta)**, a newer number, not the
recommended version. Don't "upgrade" to v14 expecting it to be better; it isn't
ready, and it's wire-incompatible with v13 (see below).

## The room server (`server/server.js`)

The Yjs room server everyone connects to (`npm run server`). It holds each room's
shared doc and relays edits to all clients, and on the **same port** serves the
read-only share page at `/read`, so a single tunnel exposes both.

- It is **not invented tech**: it's the standard y-websocket reference server
  pattern, built from yjs's own official libraries (`y-protocols`, `lib0`, `ws`),
  pinned to stable **yjs v13** so it speaks the same language as the clients.
- Rooms are **in-memory**: the real source of truth is each person's `spec.md`, so
  no persistence is needed for the demo.
- `server/server.js` replaced the earlier throwaway `dev-server.js` (same relay, with the share page and health check added). Point `ROOM_URL` at a tunnel or cloud URL to go remote, and the bridge and editor code don't change.

### Why we don't use `@y/websocket-server`

The "official" current room-server package (`@y/websocket-server`) is built on the
**yjs v14 beta**. A v14 server **cannot decode v13 clients' edits**: it crashes on
every update with `TypeError: store.getClock is not a function` and silently drops
the edit. The websocket connects fine and the client looks connected, but nothing
syncs. We removed that package; `server/server.js` (v13) is the relay instead.

The older server that used to ship *inside* `y-websocket` was **removed** in
`y-websocket` v3 (so `npx y-websocket` no longer works). That's why we don't just
run the bundled one.

## y-websocket v2 (editor) vs v3 (bridge/server): fine to mix

The lanes are on different `y-websocket` majors and **that's OK**:

- Bridge + server: `y-websocket@3`
- Person 1's editor (`person1-editor/`): `y-websocket@2`

They interoperate because **the wire protocol is the same**: both ride on
**yjs v13** + `y-protocols` sync. The v2->v3 change was about the *package* (the
bundled server was removed; ESM-only), not the sync format, and the client
`WebsocketProvider` API the editor uses (`new WebsocketProvider(url, room, doc)`,
`provider.on('status', e => e.status)`, `provider.wsconnected`, `provider.awareness`)
is identical in v3 (verified against the installed v3 source).

So: the editor on v2 connects to the v3 server with no problems. Bumping the editor
to v3 is **safe but optional** (it's Person 1's lane; would need a re-`npm install`
and retest). The only thing that would actually break cross-lane sync is a **yjs**
major mismatch (v13 vs v14), not a `y-websocket` major mismatch.

## The editor shares across two computers by port-swapping

The browser editor (`person1-editor/`) auto-resolves which room server to dial: when it's opened on a forwarded or LAN address, it swaps the editor port (`5173`) for the room port (`1234`) on the same host and connects there. So forwarding both ports and sending your `5173` link lets a teammate open the full editor on another machine with no setup; their editor connects back to your room. A `?server=<url>` query param overrides this for any topology. This is a client-side connection choice only: the server, bridge, and contract are unchanged.

## The editor: one file-backed doc, plus optional Workspace documents

The browser app (`person1-editor/`) has two screens: a **home** screen (the live `spec.md`, presence, activity, and an in-app guide to collaborating) and the **editor** screen (source + live preview). There is no left rail; the chrome is just a top bar (brand/home, presence, Live pill, Help, Theme, Share). The three ways to collaborate (edit in the browser, read-only `/read`, sync to disk) live once in `src/app/collaborate.ts` so the home explainer and the Share dialog can't drift. The `/read` page stays a separate sanitized surface (not part of this app).

The product's focus is the **hero document `spec.md`**: the one file-backed room (`spec-room`) the bridge keeps in lockstep with disk. The home screen also has a separate, additive **Workspace documents** part for spinning up extra collaborative docs. Each is a real, separate CRDT room opened via `?room=<name>`, discoverable to teammates through a shared registry room (`spec-workspace-registry`, the `REGISTRY_ROOM_NAME` constant in `person1-editor/src/config.ts`). These extras are **browser/room-only, not file-backed**: the bridge, disk sync, and `/read` only ever touch `spec.md`, and the registry room holds metadata only (never a document's markdown body).

## Presence counts real people, not the bridge

"Who's here" and the activity feed are derived from Yjs awareness. The bridge is a room client too, but it never sets an awareness identity, so it would otherwise appear as a phantom "Guest". The editor filters out clients with no chosen identity (the bridge, and anyone still on the welcome screen), so only real collaborators are listed and counted.

## Testing gotcha: same-process clients bypass the server

`y-websocket` also syncs clients in the **same Node process** via an in-memory
`BroadcastChannel`. So a test that spins up two clients in one script can "pass"
without ever exercising the server relay. To truly test the server path, run
clients as **separate processes** (e.g. the bridge in one terminal, a reader in
another).

## Sync design (the bridge)

- **File -> room: diff, don't overwrite.** On a file change the bridge applies only the changed range (common prefix/suffix) to the shared text, so a save never stomps a concurrent edit from someone else in the room.
- **Room -> file: atomic write.** The bridge writes a temp file then renames it, so editors like Obsidian never read a half-written file.
- **Loop guard.** The room-to-file write would re-trigger the file watcher. The bridge tags its own room writes with an origin and remembers its own last file write, then ignores that echo (plus a short debounce), so it never bounces its own writes back into the room.
- **Startup seeding: the file is the source of truth on an empty room.** On first sync, if the room is empty and the file has content, the bridge seeds the room from the file. If the room already has content, the room wins and is written to the file. So a file is never blanked out by an empty room, and a populated room is never clobbered by an empty file.

## Environment note: OneDrive

Krishna's Obsidian vault lives on OneDrive, which also syncs files. Test the bridge
against a file **inside this repo**, not inside the vault, so OneDrive and the
bridge aren't fighting over the same file.
