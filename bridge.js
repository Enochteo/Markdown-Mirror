// The bridge: keeps a real spec.md file in sync with the shared Yjs room, both
// ways. Step 2 so far — just connect to the room and report status.

import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { WebSocket } from 'ws';

import { ROOM_URL, ROOM_NAME, TEXT_KEY, FILE_PATH } from './config.js';

// One in-memory copy of the shared document.
const ydoc = new Y.Doc();

// Connect to the room. `WebSocketPolyfill: WebSocket` is what lets Yjs talk
// WebSocket from Node (browsers have WebSocket built in; Node needs `ws`).
const provider = new WebsocketProvider(ROOM_URL, ROOM_NAME, ydoc, {
  WebSocketPolyfill: WebSocket,
});

// The shared markdown body. Must use the exact same key as the editor.
const content = ydoc.getText(TEXT_KEY);

console.log(`[bridge] file:  ${FILE_PATH}`);
console.log(`[bridge] room:  ${ROOM_NAME} @ ${ROOM_URL}`);
console.log(`[bridge] key:   "${TEXT_KEY}"`);
console.log('[bridge] connecting...');

provider.on('status', ({ status }) => {
  // status is 'connecting' | 'connected' | 'disconnected'
  console.log(`[bridge] room status: ${status}`);
});

provider.on('connection-close', () => console.log('[bridge] connection closed'));
provider.on('connection-error', (err) =>
  console.log('[bridge] connection error:', err?.message ?? err),
);

// Tidy shutdown on Ctrl+C.
process.on('SIGINT', () => {
  console.log('\n[bridge] shutting down...');
  provider.destroy();
  process.exit(0);
});
