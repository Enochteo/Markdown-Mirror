// Local identity for presence. Persists the user's chosen name + avatar so a
// returning collaborator skips onboarding. The chosen identity is pushed into
// the REAL Yjs awareness (the same channel the editor uses for live cursors),
// so "who you are" on the dashboard and "your cursor" in the editor match.

import { awareness } from "../yjsRoom";

export interface Identity {
  name: string;
  color: string;
  emoji: string;
}

const KEY = "collab.identity.v1";

export const AVATAR_COLORS = [
  "#6e56cf",
  "#3b82f6",
  "#0ea5a3",
  "#16a34a",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
];

export const AVATAR_EMOJIS = ["🦊", "🐼", "🦉", "🐙", "🦄", "🐝", "🐬", "🦁"];

export function getIdentity(): Identity | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Identity>;
    if (!parsed.name || !parsed.color) return null;
    return {
      name: parsed.name,
      color: parsed.color,
      emoji: parsed.emoji ?? AVATAR_EMOJIS[0],
    };
  } catch {
    return null;
  }
}

export function saveIdentity(identity: Identity): void {
  localStorage.setItem(KEY, JSON.stringify(identity));
  applyIdentityToAwareness();
}

export function hasIdentity(): boolean {
  return getIdentity() !== null;
}

// Push the chosen identity into Yjs awareness. y-codemirror.next reads
// user.name / user.color to draw remote cursors, so this is additive and
// matches the contract used by the editor.
export function applyIdentityToAwareness(): void {
  const id = getIdentity();
  if (!id) return;
  awareness.setLocalStateField("user", {
    name: id.name,
    color: id.color,
    colorLight: id.color + "33",
    emoji: id.emoji,
  });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
