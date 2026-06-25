// The shared "Workspace documents" registry: one Yjs map, replicated through a
// well-known room, listing every extra document anyone created (keyed by room
// name). The hero doc (spec.md) is implicit and never stored here. This lets a
// teammate discover documents others created instead of only seeing spec.md.
//
// It is a SEPARATE Yjs doc + room from any document room, so it never touches the
// markdown body, the bridge, or the /read page.

import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { ROOM_URL, REGISTRY_ROOM_NAME } from "../config";
import type { DocMeta } from "./documents";

const registryDoc = new Y.Doc();
const provider = new WebsocketProvider(ROOM_URL, REGISTRY_ROOM_NAME, registryDoc);

// room name -> DocMeta (flat, JSON-safe objects).
const docs = registryDoc.getMap<DocMeta>("documents");

export function listRegistryDocs(): DocMeta[] {
  return Array.from(docs.values()).filter(
    (d): d is DocMeta => !!d && typeof d.room === "string"
  );
}

export function registerDoc(meta: DocMeta): void {
  docs.set(meta.room, meta);
}

export function hasDoc(room: string): boolean {
  return docs.has(room);
}

// Subscribe to registry changes and the initial server sync. Returns an
// unsubscribe fn. Fires once immediately so callers render current state.
export function onRegistryChange(cb: () => void): () => void {
  const handler = () => cb();
  docs.observe(handler);
  provider.on("sync", handler);
  cb();
  return () => {
    docs.unobserve(handler);
    provider.off("sync", handler);
  };
}
