// Live collaborator presence, derived from the REAL Yjs awareness that powers
// the editor's cursors. No mock data: this is exactly who is connected to the
// current room right now. Clients with no chosen identity (the file bridge, or
// someone still on the welcome screen) are connected but not "in the document",
// so they are filtered out and never counted as collaborators.

import { awareness } from "../yjsRoom";

export interface Collaborator {
  clientId: number;
  name: string;
  color: string;
  emoji: string;
  isSelf: boolean;
}

export function getCollaborators(): Collaborator[] {
  const self = awareness.clientID;
  const states = awareness.getStates() as Map<number, Record<string, unknown>>;
  const list: Collaborator[] = [];
  states.forEach((state, clientId) => {
    const user = (state?.user ?? {}) as Record<string, unknown>;
    const name = typeof user.name === "string" ? user.name.trim() : "";
    if (!name) return; // no identity yet -> not a real collaborator
    list.push({
      clientId,
      name,
      color: typeof user.color === "string" ? user.color : "#8a88a0",
      emoji: typeof user.emoji === "string" ? user.emoji : "👤",
      isSelf: clientId === self,
    });
  });
  // Self first, then everyone else by name for a stable order.
  list.sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return list;
}

// Subscribe to presence changes. Returns an unsubscribe function so views can
// clean up when they unmount (prevents listener leaks across navigation).
export function onPresenceChange(cb: (list: Collaborator[]) => void): () => void {
  const handler = () => cb(getCollaborators());
  awareness.on("change", handler);
  // Emit once immediately so the UI is correct on mount.
  cb(getCollaborators());
  return () => awareness.off("change", handler);
}
