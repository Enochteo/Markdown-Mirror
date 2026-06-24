// The bridge: keeps spec.md in sync with the shared Yjs room, both ways.

import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { WebSocket } from 'ws';

import { ROOM_URL, ROOM_NAME, TEXT_KEY, FILE_PATH } from './config.js';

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

process.on('SIGINT', () => {
  console.log('\n[bridge] shutting down...');
  provider.destroy();
  process.exit(0);
});
