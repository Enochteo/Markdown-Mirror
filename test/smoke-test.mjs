// Automated round-trip check for the bridge. Run with the server and bridge:
//   npm run server     (terminal 1)
//   npm run bridge     (terminal 2)
//   npm run smoke      (terminal 3)
// Verifies both directions sync, then restores spec.md.

import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { WebSocket } from 'ws';
import { writeFile, readFile } from 'node:fs/promises';
import { ROOM_URL, ROOM_NAME, TEXT_KEY, FILE_PATH } from '../bridge/config.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const original = await readFile(FILE_PATH, 'utf8').catch(() => '');

const ydoc = new Y.Doc();
const provider = new WebsocketProvider(ROOM_URL, ROOM_NAME, ydoc, {
  WebSocketPolyfill: WebSocket,
});
const ytext = ydoc.getText(TEXT_KEY);

await new Promise((resolve) => provider.on('sync', resolve));
await sleep(300);

let pass = true;

const diskMarker = 'DISK-' + Date.now();
await writeFile(FILE_PATH, `# Spec\n\nedited on disk ${diskMarker}\n`, 'utf8');
await sleep(800);
const seenInRoom = ytext.toString().includes(diskMarker);
console.log(`1) file -> room : ${seenInRoom ? 'PASS' : 'FAIL'}`);
pass = pass && seenInRoom;

const roomMarker = 'ROOM-' + Date.now();
ydoc.transact(() => ytext.insert(ytext.length, `\ntyped in room ${roomMarker}`));
await sleep(800);
const onDisk = (await readFile(FILE_PATH, 'utf8')).includes(roomMarker);
console.log(`2) room -> file : ${onDisk ? 'PASS' : 'FAIL'}`);
pass = pass && onDisk;

await writeFile(FILE_PATH, original, 'utf8');
await sleep(300);

console.log(`\nRESULT: ${pass ? 'ALL PASS' : 'FAIL'}`);
provider.destroy();
process.exit(pass ? 0 : 1);
