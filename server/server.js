// server.js — the room server (Person 3's lane).
//
// Two jobs on ONE port:
//   1. Yjs v13 WebSocket relay — holds each room's shared doc and fans edits out
//      to every connected client (browsers, the bridge, the editor).
//   2. Static HTTP — serves the read-only share page at /read so a teammate can
//      open a link with no install. Same port means one ngrok tunnel covers both.
//
// Supersedes dev-server.js (same relay; adds the HTTP share page + health check).
// Pinned to yjs v13 on purpose — a v14 server cannot decode v13 clients. See
// DECISIONS.md.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';

const PORT = Number(process.env.PORT) || 1234;
const messageSync = 0;
const messageAwareness = 1;

const here = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Yjs room relay (v13) — one shared doc per room name, in memory.
// (The real source of truth is each person's spec.md, so no persistence here.)
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Static share page — whitelist only. No arbitrary filesystem paths, so there
// is no path-traversal surface.
// ---------------------------------------------------------------------------

const STATIC_ROUTES = {
  '/read': { file: 'read.html', type: 'text/html; charset=utf-8' },
  '/read.html': { file: 'read.html', type: 'text/html; charset=utf-8' },
};

async function serveStatic(route, res) {
  const entry = STATIC_ROUTES[route];
  if (!entry) return false;
  try {
    const body = await readFile(path.join(here, entry.file));
    res.writeHead(200, { 'Content-Type': entry.type });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
  }
  return true;
}

// ---------------------------------------------------------------------------
// HTTP + WebSocket on one server/port.
// ---------------------------------------------------------------------------

const wss = new WebSocketServer({ noServer: true });

const server = http.createServer(async (req, res) => {
  const route = (req.url || '/').split('?')[0];

  if (route === '/') {
    res.writeHead(302, { Location: '/read' });
    res.end();
    return;
  }
  if (route === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }
  if (route === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (await serveStatic(route, res)) return;

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('not found');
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
  console.log(`[server] room relay + share page on port ${PORT}`);
  console.log(`[server]   websocket : ws://localhost:${PORT}`);
  console.log(`[server]   share page: http://localhost:${PORT}/read`);
  console.log(`[server]   health    : http://localhost:${PORT}/health`);
});
