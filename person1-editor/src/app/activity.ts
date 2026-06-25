// Activity feed, derived from REAL collaboration events — not mock data.
// Sources:
//   • yText changes  -> "edited the document" (local vs remote via txn.local)
//   • awareness join/leave -> "joined" / "left"
//   • provider sync/status -> "synced" / connection changes
// A single shared store starts listening on import and keeps a capped, ordered
// log. Views subscribe and unsubscribe cleanly.

import { yText, awareness, provider } from "../yjsRoom";
import { getCollaborators } from "./presence";

export type ActivityKind = "edit" | "join" | "leave" | "sync";

export interface ActivityEvent {
  id: number;
  kind: ActivityKind;
  actor: string;
  text: string;
  at: number;
}

const MAX = 40;
const events: ActivityEvent[] = [];
const subscribers = new Set<(events: ActivityEvent[]) => void>();
let seq = 0;
let lastEditAt = 0;

function emit(): void {
  const snapshot = events.slice();
  subscribers.forEach((cb) => cb(snapshot));
}

function push(kind: ActivityKind, actor: string, text: string): void {
  events.unshift({ id: ++seq, kind, actor, text, at: Date.now() });
  if (events.length > MAX) events.length = MAX;
  emit();
}

function aRemoteName(): string {
  const remote = getCollaborators().find((c) => !c.isSelf);
  return remote ? remote.name : "A collaborator";
}

// --- wire up the real listeners once ---------------------------------------
yText.observe((_event, txn) => {
  const now = Date.now();
  // Debounce bursts of keystrokes into a single feed entry.
  if (now - lastEditAt < 2500) return;
  lastEditAt = now;
  if (txn.local) {
    push("edit", "You", "You edited the document");
  } else {
    const name = aRemoteName();
    push("edit", name, `<b>${escapeHtml(name)}</b> edited the document`);
  }
});

// Track only clients that have chosen an identity, so the file bridge (which
// never sets a user) and welcome-screen visitors are never reported as phantom
// joins or leaves.
function namedClients(): Map<number, string> {
  const self = awareness.clientID;
  const map = new Map<number, string>();
  (awareness.getStates() as Map<number, { user?: { name?: string } }>).forEach(
    (state, id) => {
      if (id === self) return;
      const name = state?.user?.name?.trim();
      if (name) map.set(id, name);
    }
  );
  return map;
}

let knownClients = namedClients();
awareness.on("change", () => {
  const current = namedClients();
  current.forEach((name, id) => {
    if (!knownClients.has(id)) {
      push("join", name, `<b>${escapeHtml(name)}</b> joined`);
    }
  });
  knownClients.forEach((name, id) => {
    if (!current.has(id)) {
      push("leave", name, `<b>${escapeHtml(name)}</b> left`);
    }
  });
  knownClients = current;
});

provider.on("sync", (isSynced: boolean) => {
  if (isSynced) push("sync", "system", "Document synced with the room");
});

export function getActivity(): ActivityEvent[] {
  return events.slice();
}

export function onActivity(cb: (events: ActivityEvent[]) => void): () => void {
  subscribers.add(cb);
  cb(events.slice());
  return () => subscribers.delete(cb);
}

export function relativeTime(at: number): string {
  const s = Math.floor((Date.now() - at) / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}
