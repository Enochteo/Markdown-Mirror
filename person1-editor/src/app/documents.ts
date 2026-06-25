// The workspace's documents. The hero document (spec.md) is the REAL file-backed
// room (spec-room) kept in lockstep with disk by the bridge. Additional documents
// are real, separate CRDT rooms the user can create — each opens by reloading
// with ?room=<name>, so the collaboration engine connects to that room natively.
// Metadata (title/emoji) is stored locally; the document content itself lives in
// its Yjs room exactly like the hero doc.

import { ROOM_NAME, DEFAULT_ROOM_NAME } from "../config";
import { yText } from "../yjsRoom";

export interface DocMeta {
  title: string;
  room: string;
  emoji: string;
  fileBacked: boolean;
  createdAt: number;
}

const KEY = "collab.documents.v1";

export const WORKSPACE_NAME = "Spec Workspace";

export const HERO_DOC: DocMeta = {
  title: "spec.md",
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
  const extras = readStored().filter((d) => d.room !== HERO_DOC.room);
  return [HERO_DOC, ...extras];
}

export function getDocument(room: string): DocMeta {
  return listDocuments().find((d) => d.room === room) ?? HERO_DOC;
}

export function currentRoom(): string {
  return ROOM_NAME;
}

export function currentDocument(): DocMeta {
  return getDocument(ROOM_NAME);
}

const SLUG_BASE = "doc";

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
  while (existing.has(room) || room === DEFAULT_ROOM_NAME) {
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
  return doc;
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
