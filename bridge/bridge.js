// The bridge: keeps spec.md in sync with the shared Yjs room, both ways.

import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { WebSocket } from 'ws';
import chokidar from 'chokidar';
import { readFile, writeFile, rename } from 'node:fs/promises';

import { ROOM_URL, ROOM_NAME, TEXT_KEY, FILE_PATH } from './config.js';

// Tags room changes the bridge makes itself, so they aren't echoed back.
const FILE_ORIGIN = 'bridge:file';

const ydoc = new Y.Doc();

// WebSocketPolyfill lets Yjs use WebSockets from Node.
const provider = new WebsocketProvider(ROOM_URL, ROOM_NAME, ydoc, {
  WebSocketPolyfill: WebSocket,
});

const content = ydoc.getText(TEXT_KEY);

console.log(`[bridge] file:  ${FILE_PATH}`);
console.log(`[bridge] room:  ${ROOM_NAME} @ ${ROOM_URL}`);
console.log(`[bridge] key:   "${TEXT_KEY}"`);
console.log('[bridge] connecting...');

provider.on('status', ({ status }) => {
  console.log(`[bridge] room status: ${status}`);
});

provider.on('connection-close', () => console.log('[bridge] connection closed'));
provider.on('connection-error', (err) =>
  console.log('[bridge] connection error:', err?.message ?? err),
);

// Apply only the changed range (common prefix/suffix) so we never overwrite the
// whole text and stomp a concurrent edit from someone else in the room.
function pushTextToRoom(newText) {
  const oldText = content.toString();
  if (oldText === newText) return;

  const min = Math.min(oldText.length, newText.length);
  let start = 0;
  while (start < min && oldText[start] === newText[start]) start++;

  let oldEnd = oldText.length;
  let newEnd = newText.length;
  while (
    oldEnd > start &&
    newEnd > start &&
    oldText[oldEnd - 1] === newText[newEnd - 1]
  ) {
    oldEnd--;
    newEnd--;
  }

  ydoc.transact(() => {
    if (oldEnd > start) content.delete(start, oldEnd - start);
    if (newEnd > start) content.insert(start, newText.slice(start, newEnd));
  }, FILE_ORIGIN);
}

// Remember the bridge's own last write so the watcher can ignore the echo it triggers.
let lastWrittenText = null;
let debounceTimer = null;

const watcher = chokidar.watch(FILE_PATH, { ignoreInitial: true });
watcher.on('change', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(async () => {
    try {
      const text = await readFile(FILE_PATH, 'utf8');
      if (text === lastWrittenText) return;
      pushTextToRoom(text);
      console.log('[bridge] file -> room');
    } catch (err) {
      console.log('[bridge] read error:', err.message);
    }
  }, 100);
});

// Write a temp file then rename, so editors never read a half-written file.
async function writeRoomToFile(text) {
  lastWrittenText = text;
  const tmp = `${FILE_PATH}.tmp`;
  await writeFile(tmp, text, 'utf8');
  await rename(tmp, FILE_PATH);
}

content.observe(async (event) => {
  // Skip changes the bridge itself pushed from the file.
  if (event.transaction.origin === FILE_ORIGIN) return;
  try {
    await writeRoomToFile(content.toString());
    console.log('[bridge] room -> file');
  } catch (err) {
    console.log('[bridge] write error:', err.message);
  }
});

// On first sync, seed an empty room from the file so the on-disk content becomes
// the source of truth instead of being blanked out. A room that already has
// content wins (the observe handler above writes it to the file during sync).
let seeded = false;
provider.on('sync', async (isSynced) => {
  if (!isSynced || seeded) return;
  seeded = true;
  if (content.length > 0) return;
  try {
    const fileText = await readFile(FILE_PATH, 'utf8');
    if (fileText.length > 0) {
      pushTextToRoom(fileText);
      console.log('[bridge] seeded room from file');
    }
  } catch {
    // No file yet; the first room edit will create it.
  }
});

process.on('SIGINT', () => {
  console.log('\n[bridge] shutting down...');
  watcher.close();
  provider.destroy();
  process.exit(0);
});
