// Local dev room server on yjs@13, matching the bridge and editor clients.
// (Person 3 owns the production server; this is just for solo testing.)

import http from 'node:http';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';

const PORT = Number(process.env.PORT) || 1234;
const messageSync = 0;
const messageAwareness = 1;

const docs = new Map();

function getDoc(name) {
  let doc = docs.get(name);
  if (doc) return doc;

  doc = new Y.Doc();
  doc.conns = new Map();
  doc.awareness = new awarenessProtocol.Awareness(doc);
  doc.awareness.setLocalState(null);

  doc.awareness.on('update', ({ added, updated, removed }) => {
    const changed = added.concat(updated, removed);
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageAwareness);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(doc.awareness, changed),
    );
    const msg = encoding.toUint8Array(encoder);
    doc.conns.forEach((_, conn) => send(doc, conn, msg));
  });

  doc.on('update', (update) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageSync);
    syncProtocol.writeUpdate(encoder, update);
    const msg = encoding.toUint8Array(encoder);
    doc.conns.forEach((_, conn) => send(doc, conn, msg));
  });

  docs.set(name, doc);
  return doc;
}

function send(doc, conn, msg) {
  if (conn.readyState !== conn.OPEN) return closeConn(doc, conn);
  try {
    conn.send(msg, (err) => err && closeConn(doc, conn));
  } catch {
    closeConn(doc, conn);
  }
}

function closeConn(doc, conn) {
  if (doc.conns.has(conn)) {
    const controlledIds = doc.conns.get(conn);
    doc.conns.delete(conn);
    awarenessProtocol.removeAwarenessStates(
      doc.awareness,
      Array.from(controlledIds),
      null,
    );
  }
  conn.close();
}

function onMessage(conn, doc, message) {
  const decoder = decoding.createDecoder(message);
  const encoder = encoding.createEncoder();
  const messageType = decoding.readVarUint(decoder);
  if (messageType === messageSync) {
    encoding.writeVarUint(encoder, messageSync);
    syncProtocol.readSyncMessage(decoder, encoder, doc, conn);
    if (encoding.length(encoder) > 1) send(doc, conn, encoding.toUint8Array(encoder));
  } else if (messageType === messageAwareness) {
    awarenessProtocol.applyAwarenessUpdate(
      doc.awareness,
      decoding.readVarUint8Array(decoder),
      conn,
    );
  }
}

const wss = new WebSocketServer({ noServer: true });
const server = http.createServer((_, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('ok');
});

wss.on('connection', (conn, req) => {
  conn.binaryType = 'arraybuffer';
  const roomName = (req.url || '/').slice(1).split('?')[0];
  const doc = getDoc(roomName);
  doc.conns.set(conn, new Set());

  conn.on('message', (data) => onMessage(conn, doc, new Uint8Array(data)));
  conn.on('close', () => closeConn(doc, conn));

  const syncEncoder = encoding.createEncoder();
  encoding.writeVarUint(syncEncoder, messageSync);
  syncProtocol.writeSyncStep1(syncEncoder, doc);
  send(doc, conn, encoding.toUint8Array(syncEncoder));

  const states = doc.awareness.getStates();
  if (states.size > 0) {
    const awarenessEncoder = encoding.createEncoder();
    encoding.writeVarUint(awarenessEncoder, messageAwareness);
    encoding.writeVarUint8Array(
      awarenessEncoder,
      awarenessProtocol.encodeAwarenessUpdate(doc.awareness, Array.from(states.keys())),
    );
    send(doc, conn, encoding.toUint8Array(awarenessEncoder));
  }
});

server.on('upgrade', (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

server.listen(PORT, () => {
  console.log(`[dev-server] room server on ws://localhost:${PORT}`);
});
