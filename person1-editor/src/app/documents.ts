// The shared document. The host's real file is the file-backed room (spec-room)
// kept in lockstep with disk by the bridge. There is exactly one document: the
// product is one Markdown file that is live in the browser, on disk, and to AI
// agents at once. Its on-disk name comes from the launcher (DOC_NAME).

import { ROOM_NAME, DEFAULT_ROOM_NAME, DOC_NAME } from "../config";
import { yText } from "../yjsRoom";

export interface DocMeta {
  title: string;
  room: string;
  emoji: string;
  fileBacked: boolean;
  createdAt: number;
}

// Product name shown in the breadcrumb and landing brand.
export const APP_NAME = "Collaborative Markdown";

export const HERO_DOC: DocMeta = {
  title: DOC_NAME,
  room: DEFAULT_ROOM_NAME,
  emoji: "📘",
  fileBacked: true,
  createdAt: 0,
};

export function listDocuments(): DocMeta[] {
  return [HERO_DOC];
}

export function getDocument(_room: string): DocMeta {
  return HERO_DOC;
}

export function currentRoom(): string {
  return ROOM_NAME;
}

export function currentDocument(): DocMeta {
  return HERO_DOC;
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
