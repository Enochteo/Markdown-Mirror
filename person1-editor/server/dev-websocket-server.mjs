// LOCAL DEV ONLY - minimal Yjs websocket server for two-tab testing.
//
// This mirrors the y-websocket wire protocol (sync + awareness) so the browser
// app's WebsocketProvider can connect at ws://localhost:1234 while developing.
//
// !! This is NOT Person 3's production server. !!
// For team integration, point VITE_ROOM_URL at Person 3's server instead and you
// do not need this file at all.
//
// Logic mirrors the canonical y-websocket bin/utils server, kept compact.

import http from "http";
import { WebSocketServer } from "ws";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";

const PORT = Number(process.env.PORT || 1234);
const HOST = process.env.HOST || "0.0.0.0";

const messageSync = 0;
const messageAwareness = 1;

const wsReadyStateConnecting = 0;
const wsReadyStateOpen = 1;

// One shared doc (+ awareness) per room name.
const docs = new Map();

class WSSharedDoc extends Y.Doc {
  constructor(name) {
    super();
    this.name = name;
    this.conns = new Map(); // ws -> Set<awareness clientID>
    this.awareness = new awarenessProtocol.Awareness(this);
    this.awareness.setLocalState(null);

    this.awareness.on("update", ({ added, updated, removed }, origin) => {
      const changedClients = added.concat(updated, removed);
      // Track which awareness clients belong to which connection.
      if (origin !== null && this.conns.has(origin)) {
        const ids = this.conns.get(origin);
        added.forEach((id) => ids.add(id));
        removed.forEach((id) => ids.delete(id));
      }
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, messageAwareness);
      encoding.writeVarUint8Array(
        enc,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
      );
      const buff = encoding.toUint8Array(enc);
      this.conns.forEach((_, conn) => send(this, conn, buff));
    });

    this.on("update", (update) => {
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, messageSync);
      syncProtocol.writeUpdate(enc, update);
      const buff = encoding.toUint8Array(enc);
      this.conns.forEach((_, conn) => send(this, conn, buff));
    });
  }
}

function getYDoc(name) {
  let doc = docs.get(name);
  if (!doc) {
    doc = new WSSharedDoc(name);
    docs.set(name, doc);
  }
  return doc;
}

function send(doc, conn, message) {
  if (
    conn.readyState !== wsReadyStateConnecting &&
    conn.readyState !== wsReadyStateOpen
  ) {
    closeConn(doc, conn);
    return;
  }
  try {
    conn.send(message, (err) => err && closeConn(doc, conn));
  } catch (_e) {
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
      null
    );
  }
  conn.close();
}

function messageListener(conn, doc, message) {
  const enc = encoding.createEncoder();
  const dec = decoding.createDecoder(message);
  const messageType = decoding.readVarUint(dec);
  switch (messageType) {
    case messageSync:
      encoding.writeVarUint(enc, messageSync);
      syncProtocol.readSyncMessage(dec, enc, doc, conn);
      // Reply only if the sync protocol produced something beyond the type byte.
      if (encoding.length(enc) > 1) {
        send(doc, conn, encoding.toUint8Array(enc));
      }
      break;
    case messageAwareness:
      awarenessProtocol.applyAwarenessUpdate(
        doc.awareness,
        decoding.readVarUint8Array(dec),
        conn
      );
      break;
  }
}

const server = http.createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("ok");
});

const wss = new WebSocketServer({ noServer: true });

wss.on("connection", (conn, req) => {
  conn.binaryType = "arraybuffer";
  const docName = (req.url || "/").slice(1).split("?")[0] || "default";
  const doc = getYDoc(docName);
  doc.conns.set(conn, new Set());

  conn.on("message", (message) =>
    messageListener(conn, doc, new Uint8Array(message))
  );
  conn.on("close", () => closeConn(doc, conn));

  // 1) Send sync step 1 so the new client can catch up.
  {
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, messageSync);
    syncProtocol.writeSyncStep1(enc, doc);
    send(doc, conn, encoding.toUint8Array(enc));
  }

  // 2) Send current awareness (who else is here) to the new client.
  const states = doc.awareness.getStates();
  if (states.size > 0) {
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, messageAwareness);
    encoding.writeVarUint8Array(
      enc,
      awarenessProtocol.encodeAwarenessUpdate(
        doc.awareness,
        Array.from(states.keys())
      )
    );
    send(doc, conn, encoding.toUint8Array(enc));
  }
});

server.on("upgrade", (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, (ws) =>
    wss.emit("connection", ws, req)
  );
});

server.listen(PORT, HOST, () => {
  console.log(`[dev-only] Yjs websocket server listening on ws://localhost:${PORT}`);
  console.log(`[dev-only] This is NOT Person 3's server. Local testing only.`);
});
