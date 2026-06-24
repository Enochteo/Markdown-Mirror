# collaborative-md-file

The **bridge**: a small Node script that keeps a real `spec.md` file on disk in
sync with a shared Yjs room, **both ways** — edit the file (Obsidian, VS Code, an
AI agent) and it shows up for everyone in the room; edit in the room (a browser)
and it's written back to the file. This is Person 2's lane of a 3-person
collaborative-markdown project.

## Run it locally

```powershell
npm install

# terminal 1 - local room server (yjs v13, for dev/testing)
npm run server

# terminal 2 - the bridge (watches spec.md, syncs both ways)
npm start
```

Then either:

- **See it in a browser:** open `test-client.html`, type, and watch `spec.md`
  change on disk (and vice-versa). It's a stand-in for the real editor.
- **Check it automatically:** in a third terminal, run `npm run smoke` — it
  verifies both sync directions and restores `spec.md`.

## Files

- `bridge.js` — the bridge (file ⇄ room, loop-safe).
- `config.js` — shared settings (room URL/name, text key, file path). Swap
  `ROOM_URL` to point at the production server.
- `dev-server.js` — local test room (throwaway; Person 3 builds the real server).
- `test-client.html` — browser stand-in for the editor.
- `smoke-test.mjs` — automated round-trip check.
- `DECISIONS.md` — why things are the way they are (read before changing sync/server).
