// The workspace's documents. The hero document (spec.md) is the REAL file-backed
// room (spec-room) kept in lockstep with disk by the bridge. "Workspace documents"
// are real, separate CRDT rooms the user can create — each opens by reloading with
// ?room=<name>, so the collaboration engine connects to that room natively. Their
// metadata (title/emoji) is cached locally and published to the shared registry;
// the content itself lives in its Yjs room. Unlike the hero doc they are NOT
// file-backed — collaborative in the browser/room only, never written to disk.

import { ROOM_NAME, DEFAULT_ROOM_NAME, REGISTRY_ROOM_NAME, DOC_NAME } from "../config";
import { yText } from "../yjsRoom";
import { listRegistryDocs, registerDoc, hasDoc } from "./registry";

export interface DocMeta {
  title: string;
  room: string;
  emoji: string;
  fileBacked: boolean;
  createdAt: number;
}

// Product name shown in the breadcrumb and landing brand.
export const APP_NAME = "Collaborative Markdown";

const KEY = "collab.documents.v1";

export const HERO_DOC: DocMeta = {
  title: DOC_NAME,
  room: DEFAULT_ROOM_NAME,
  emoji: "📘",
  fileBacked: true,
  createdAt: 0,
};

function readStored(): DocMeta[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DocMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function listDocuments(): DocMeta[] {
  const byRoom = new Map<string, DocMeta>();
  // Local cache first (instant on load), then the shared registry (authoritative
  // and visible to everyone). Registry wins when both list the same room.
  for (const d of readStored()) byRoom.set(d.room, d);
  for (const d of listRegistryDocs()) byRoom.set(d.room, d);
  byRoom.delete(HERO_DOC.room);
  byRoom.delete(REGISTRY_ROOM_NAME);
  const extras = Array.from(byRoom.values()).sort((a, b) => a.createdAt - b.createdAt);
  return [HERO_DOC, ...extras];
}

export function getDocument(room: string): DocMeta {
  const found = listDocuments().find((d) => d.room === room);
  if (found) return found;
  if (room === HERO_DOC.room) return HERO_DOC;
  // Unknown room — e.g. a shared ?room=<name> link opened before the registry
  // has synced. Describe it from the room name so we NEVER mislabel it spec.md.
  return { title: room, room, emoji: "📄", fileBacked: false, createdAt: 0 };
}

export function currentRoom(): string {
  return ROOM_NAME;
}

export function currentDocument(): DocMeta {
  return getDocument(ROOM_NAME);
}

const SLUG_BASE = "doc";

// Create a brand-new Workspace document: a fresh CRDT room (browser/room only,
// not file-backed). Metadata is cached locally and published to the registry.
export function createDocument(title: string, emoji: string): DocMeta {
  const clean = title.trim() || "Untitled document";
  const slug =
    clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || SLUG_BASE;
  // Ensure the room name is unique and contract-safe.
  const existing = new Set(listDocuments().map((d) => d.room));
  let room = slug;
  let n = 2;
  while (existing.has(room) || room === DEFAULT_ROOM_NAME || room === REGISTRY_ROOM_NAME) {
    room = `${slug}-${n++}`;
  }
  const doc: DocMeta = {
    title: clean,
    room,
    emoji: emoji || "📄",
    fileBacked: false,
    createdAt: Date.now(),
  };
  const extras = readStored().filter((d) => d.room !== room);
  extras.push(doc);
  localStorage.setItem(KEY, JSON.stringify(extras));
  registerDoc(doc); // publish to the shared registry so teammates can discover it
  return doc;
}

// Publish any documents that exist only in this browser's local cache into the
// shared registry, so docs created before the registry existed (or while offline)
// become discoverable by teammates too. Safe to call repeatedly.
export function publishLocalDocsToRegistry(): void {
  for (const d of readStored()) {
    if (d.room !== HERO_DOC.room && !hasDoc(d.room)) registerDoc(d);
  }
}

// Word/char/heading stats for the CURRENT room's live document.
export function currentDocStats(): { words: number; chars: number; headings: number } {
  const text = yText.toString();
  const words = (text.match(/\S+/g) ?? []).length;
  const headings = (text.match(/^#{1,6}\s/gm) ?? []).length;
  return { words, chars: text.length, headings };
}

export interface OutlineItem {
  level: number;
  text: string;
  line: number;
}

// Markdown heading outline for the current document.
export function currentOutline(): OutlineItem[] {
  const lines = yText.toString().split("\n");
  const items: OutlineItem[] = [];
  let inFence = false;
  lines.forEach((raw, i) => {
    if (/^\s*```/.test(raw)) inFence = !inFence;
    if (inFence) return;
    const m = /^(#{1,6})\s+(.*\S)\s*$/.exec(raw);
    if (m) items.push({ level: m[1].length, text: m[2], line: i });
  });
  return items;
}
