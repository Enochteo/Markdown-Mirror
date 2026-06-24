// Central room configuration shared with Person 2 (file bridge) and Person 3 (server).
// These constants are part of the cross-team contract, so they live here and not
// buried inside UI code.

// The Markdown body is stored in the shared Yjs document under this key.
// CONTRACT: must stay "content". The bridge and the server read the same key.
export const Y_TEXT_KEY = "content";

// The collaboration room everyone joins. CONTRACT: must stay "spec-room".
export const ROOM_NAME = "spec-room";

// LOCAL/DEV ONLY fallback websocket URL. This is NOT Person 3's production server.
// Run "npm run dev:ws" to start a matching local server on this port.
const LOCAL_DEV_ROOM_URL = "ws://localhost:1234";

// WebSocket server URL for the room. Configurable via VITE_ROOM_URL (see .env.example).
// For team integration, set VITE_ROOM_URL to Person 3's server URL and rebuild.
export const ROOM_URL = import.meta.env.VITE_ROOM_URL ?? LOCAL_DEV_ROOM_URL;

// True when no VITE_ROOM_URL was provided and we fell back to the local dev server.
export const IS_LOCAL_DEV_FALLBACK = !import.meta.env.VITE_ROOM_URL;

// Display name used for presence/cursors. Configurable via VITE_USER_NAME.
export const USER_NAME =
  import.meta.env.VITE_USER_NAME ?? `User-${Math.floor(Math.random() * 1000)}`;

// A stable cursor color derived from the user name.
export const USER_COLOR = pickColor(USER_NAME);

function pickColor(seed: string): string {
  const colors = [
    "#30bced",
    "#6eeb83",
    "#ffbc42",
    "#ecd444",
    "#ee6352",
    "#9ac2c9",
    "#8acb88",
    "#1be7ff",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}
