// The single source of truth for "how someone else collaborates on this document".
// Both the home page explainer and the Share dialog render from this model, so the
// two never drift. Everything is private until the host forwards a VS Code port,
// so each mode names exactly which port to forward and what to send.
//
// Ports are opened via the VS Code Ports view (View menu / Command Palette ->
// "Ports: Focus on Ports View", or the Ports tab next to the Terminal): no
// keyboard shortcuts.

import { DOC_NAME } from "../config";

export const EDITOR_PORT = 5173;
export const ROOM_PORT = 1234;

// Shown at the top of the Share dialog: sharing is real access, not a preview.
export const SHARE_WARNING =
  `Be careful who you share with. While you host, anyone with an editable or read-only link can open ${DOC_NAME}.`;

// The one-time instruction the two link modes share (the disk-sync mode is done
// entirely on the joiner's machine, so it doesn't need this).
export const OPEN_PORTS_STEP =
  'Open the <b>Ports</b> view in VS Code (View menu, or the Command Palette &rarr; "Ports: Focus on Ports View").';

export interface CollabMode {
  id: "edit-browser" | "read-only" | "local-file";
  icon: string;
  title: string;
  summary: string;
  // An example of the link to send / paste, with <> placeholders.
  example: string;
  steps: string[];
}

// Ordered editable-first: sharing the live editable document is the headline.
export const COLLAB_MODES: CollabMode[] = [
  {
    id: "edit-browser",
    icon: "edit",
    title: `Editable link (port ${EDITOR_PORT})`,
    summary: "They open the full editor in their browser and type with you live.",
    example: `https://<id>-${EDITOR_PORT}.<region>.devtunnels.ms`,
    steps: [
      `Forward ports <b>${EDITOR_PORT}</b> and <b>${ROOM_PORT}</b>, then right-click each &rarr; <b>Port Visibility &rarr; Public</b>.`,
      `Send your forwarded <b>${EDITOR_PORT}</b> link. Their editor connects back to your room automatically.`,
    ],
  },
  {
    id: "read-only",
    icon: "eye",
    title: `Read-only link (port ${ROOM_PORT})`,
    summary: "Anyone can read the live document in a browser, no install.",
    example: `https://<id>-${ROOM_PORT}.<region>.devtunnels.ms/read`,
    steps: [
      `Forward port <b>${ROOM_PORT}</b>, then right-click &rarr; <b>Port Visibility &rarr; Public</b>.`,
      `Send your forwarded <b>${ROOM_PORT}</b> link with <b>/read</b> on the end.`,
    ],
  },
  {
    id: "local-file",
    icon: "disk",
    title: `Sync to their disk (port ${ROOM_PORT})`,
    summary: "It becomes a live .md file on their machine for Obsidian, VS Code, or an AI agent.",
    example: `https://<id>-${ROOM_PORT}.<region>.devtunnels.ms`,
    steps: [
      "They clone this repo and run <b>npm install</b>.",
      "They run <b>npm start</b> and choose <b>join</b>.",
      `They paste your forwarded <b>${ROOM_PORT}</b> link as the host URL, then pick a local file.`,
      "That file mirrors this document both ways.",
    ],
  },
];

// --- Build the real links to send from a pasted forwarded URL --------------
//
// VS Code dev tunnels expose one hostname per forwarded port, in the shape
// `https://<id>-<port>.<region>.devtunnels.ms`. The <id> and <region> are the
// same for every port of a given tunnel — only the port segment changes — so
// from any one forwarded link we can rebuild the links for the other ports.

export interface ShareLinks {
  editable: string;
  readOnly: string;
  sync: string;
}

/**
 * Parse a pasted forwarded URL and rebuild the editable / read-only / sync
 * links from it. Returns null if the URL isn't a recognisable tunnel host.
 */
export function deriveShareLinks(pasted: string): ShareLinks | null {
  const trimmed = pasted.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  // Hostname looks like `<id>-<port>.<region>.devtunnels.ms`.
  const match = url.hostname.match(/^(.*)-(\d+)\.(.+)$/);
  if (!match) return null;

  const [, id, , rest] = match;
  const at = (port: number) => `${url.protocol}//${id}-${port}.${rest}`;

  return {
    editable: at(EDITOR_PORT),
    readOnly: `${at(ROOM_PORT)}/read`,
    sync: at(ROOM_PORT),
  };
}

/** The specific link a given mode tells the host to send. */
export function linkForMode(
  mode: CollabMode["id"],
  links: ShareLinks
): string {
  if (mode === "edit-browser") return links.editable;
  if (mode === "read-only") return links.readOnly;
  return links.sync;
}
