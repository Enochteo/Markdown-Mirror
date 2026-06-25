// The single source of truth for "how someone else collaborates on this document".
// Both the home page explainer and the Share dialog render from this model, so the
// two never drift. Everything is private until the host forwards a VS Code port,
// so each mode names exactly which port to forward and what to send.
//
// Ports are opened via the VS Code Ports view (View menu / Command Palette ->
// "Ports: Focus on Ports View", or the Ports tab next to the Terminal): no
// keyboard shortcuts.

export interface CollabMode {
  id: "edit-browser" | "read-only" | "local-file";
  icon: string;
  title: string;
  summary: string;
  steps: string[];
}

export const EDITOR_PORT = 5173;
export const ROOM_PORT = 1234;

// Ordered editable-first: sharing the live editable document is the headline.
export const COLLAB_MODES: CollabMode[] = [
  {
    id: "edit-browser",
    icon: "edit",
    title: "Edit together in the browser",
    summary: "They open the full editor in their browser and type with you live.",
    steps: [
      `Open the <b>Ports</b> view in VS Code (View menu, or the Command Palette &rarr; "Ports: Focus on Ports View").`,
      `Add port <b>${EDITOR_PORT}</b> and port <b>${ROOM_PORT}</b>.`,
      "Right-click each &rarr; <b>Port Visibility &rarr; Public</b>.",
      `Copy your forwarded <b>${EDITOR_PORT}</b> link and send it. Their editor connects back to your room automatically.`,
    ],
  },
  {
    id: "read-only",
    icon: "eye",
    title: "Send a read-only view",
    summary: "Anyone can read the live document in a browser, no install.",
    steps: [
      `Open the <b>Ports</b> view in VS Code (View menu, or the Command Palette &rarr; "Ports: Focus on Ports View").`,
      `Add port <b>${ROOM_PORT}</b> and set <b>Port Visibility &rarr; Public</b>.`,
      "Send your forwarded link with <b>/read</b> on the end.",
    ],
  },
  {
    id: "local-file",
    icon: "disk",
    title: "Sync it to their disk",
    summary: "It becomes a live .md file on their machine for Obsidian, VS Code, or an AI agent.",
    steps: [
      "They clone this repo and run <b>npm install</b>.",
      "They run <b>npm start</b> and choose <b>join</b>.",
      `They paste your forwarded <b>${ROOM_PORT}</b> link as the host URL, then pick a local file.`,
      "That file mirrors this document both ways.",
    ],
  },
];
