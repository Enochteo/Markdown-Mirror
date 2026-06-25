# Collaborative Markdown Editor (Person 1)

Browser editor for the Collaborative Markdown Workspace.

You type Markdown on the left. You see it render on the right. Everyone in the
same room edits the same document live.

## What this is

- One shared Yjs document per room.
- The Markdown body lives in `ydoc.getText("content")`.
- The editor binds straight to that shared text. No manual sync loop.
- The preview re-renders whenever the shared text changes (yours or theirs).
- It connects over `y-websocket`.

This is the browser app only. It does not include the file bridge (Person 2) or
the production server + comments (Person 3).

## Stack

- Vite + TypeScript
- CodeMirror 6 editor
- yjs + y-websocket
- y-codemirror.next (binding + remote cursors)
- marked (Markdown preview)

## Files

```
src/
  config.ts     room name, text key, room URL, user name + color
  yjsRoom.ts    the one Y.Doc, the shared Y.Text, the websocket provider
  editor.ts     CodeMirror editor bound to the shared text
  preview.ts    marked preview that follows the shared text
  main.ts       builds the split view + connection status
  styles.css    layout
server/
  dev-websocket-server.mjs   LOCAL DEV ONLY websocket server
```

## Run it locally

You need Node + npm. On this dev box they are not on PATH, so prepend the
portable Node first (run this once per terminal):

```
$env:Path = "C:\Users\t-adarshyh\tools\node-v24.12.0-win-x64;" + $env:Path
```

Then, in two terminals:

1. Install deps:

   ```
   npm install
   ```

2. Start the local dev websocket server (terminal 1):

   ```
   npm run dev:ws
   ```

   This listens on `ws://localhost:1234`. It is for local testing only. It is
   not Person 3's server.

3. Start the app (terminal 2):

   ```
   npm run dev
   ```

4. Open `http://localhost:5173` in two browser tabs. Type in one tab. The other
   tab updates. Both previews update too.

## Config

Config lives in `src/config.ts` and is driven by env vars (see `.env.example`).

- `ROOM_NAME` is `spec-room`. This is part of the team contract. Do not change it.
- The text key is `content`. Also part of the contract. Do not change it.
- `VITE_ROOM_URL` sets the websocket server URL.
  - Unset means use the local dev fallback `ws://localhost:1234`.
  - For the team demo, set it to Person 3's server URL.

To use Person 3's server, copy `.env.example` to `.env` and set:

```
VITE_ROOM_URL=wss://<person3-server-host>
```

Then restart `npm run dev`. No code change needed.

## Team contract

- Room name: `spec-room`.
- Markdown body: `ydoc.getText("content")` only.
- Comments are separate: `ydoc.getArray("comments")`. This app does not touch them.
- Room URL is configurable, so the same app works against the local server or
  Person 3's server.

## Security note

The preview renders Markdown with `marked` and injects the result as HTML. It is
not sanitized. That is fine for a trusted demo. If this ever takes untrusted
input, add a sanitizer (for example DOMPurify) before shipping.

## Scripts

- `npm run dev` - start the app
- `npm run dev:ws` - start the local dev websocket server
- `npm run build` - typecheck + production build
- `npm run typecheck` - typecheck only
- `npm run preview` - serve the production build
