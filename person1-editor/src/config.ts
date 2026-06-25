// Central room configuration shared with Person 2 (file bridge) and Person 3 (server).
// These constants are part of the cross-team contract, so they live here and not
// buried inside UI code.

// The Markdown body is stored in the shared Yjs document under this key.
// CONTRACT: must stay "content". The bridge and the server read the same key.
export const Y_TEXT_KEY = "content";

// The default collaboration room everyone joins. CONTRACT: must stay "spec-room".
// This is the file-backed room the bridge syncs with disk.
export const DEFAULT_ROOM_NAME = "spec-room";

// A well-known room holding the SHARED "Workspace documents" registry: a Yjs map
// of every extra document anyone created, keyed by room name. Clients connect to
// it (besides their own document room) so a teammate can discover docs others
// made. It is a SEPARATE room from any document and from the file-backed spec
// room, so the bridge and /read never touch it.
export const REGISTRY_ROOM_NAME = "spec-workspace-registry";

// The active room. Defaults to DEFAULT_ROOM_NAME so existing behavior is
// unchanged: opening the app with no params connects to "spec-room" exactly as
// before. The UI may open additional real CRDT rooms via ?room=<name>; only a
// safe, bounded character set is honored, otherwise we fall back to the default.
function resolveRoomName(): string {
  if (typeof window !== "undefined") {
    const param = new URLSearchParams(window.location.search).get("room");
    if (param && /^[A-Za-z0-9_-]{1,64}$/.test(param)) return param;
  }
  return DEFAULT_ROOM_NAME;
}

export const ROOM_NAME = resolveRoomName();

// LOCAL/DEV ONLY fallback websocket URL. This is NOT Person 3's production server.
// Run "npm run dev:ws" to start a matching local server on this port.
const LOCAL_DEV_ROOM_URL = "ws://localhost:1234";

// The ports the two surfaces run on. The room server (Person 3) listens on
// ROOM_PORT; the browser editor (Vite) is served on EDITOR_PORT. These match the
// existing backend exactly — nothing here changes how the server, bridge, or
// sync contract behave. This block only decides which address THIS browser dials.
const ROOM_PORT = "1234";
const EDITOR_PORT = "5173";

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

// Normalize any user/host-supplied address to a ws(s):// URL.
function toWsUrl(input: string): string {
  const u = input.trim().replace(/\/+$/, "");
  if (u.startsWith("https://")) return "wss://" + u.slice("https://".length);
  if (u.startsWith("http://")) return "ws://" + u.slice("http://".length);
  if (u.startsWith("wss://") || u.startsWith("ws://")) return u;
  return "wss://" + u; // bare host like "abc-1234.devtunnels.ms"
}

// Resolve which room server this browser should dial. Purely a CLIENT connection
// setting — the server/bridge/contract are unchanged. Priority:
//   1. ?server=<url>  — explicit override for any topology (escape hatch).
//   2. Remote page    — when a teammate opens a FORWARDED link (VS Code dev
//      tunnel) or a LAN address, dial the SAME machine's room server by swapping
//      the known editor port (5173) for the room port (1234). This is what makes
//      one shared link work across two computers with no extra setup.
//   3. Local dev / host flow — unchanged: VITE_ROOM_URL or ws://localhost:1234.
function resolveRoomUrl(): string {
  if (typeof window !== "undefined") {
    const override = new URLSearchParams(window.location.search).get("server");
    if (override) return toWsUrl(override);

    const { hostname, host, protocol } = window.location;
    if (!isLocalHost(hostname)) {
      const wsProto = protocol === "https:" ? "wss://" : "ws://";
      let roomHost: string;
      if (host.includes(`-${EDITOR_PORT}.`)) {
        // VS Code dev tunnel: "<id>-5173.<region>.devtunnels.ms"
        roomHost = host.replace(`-${EDITOR_PORT}.`, `-${ROOM_PORT}.`);
      } else if (host.includes(`:${EDITOR_PORT}`)) {
        // LAN / explicit port: "192.168.1.50:5173"
        roomHost = host.replace(`:${EDITOR_PORT}`, `:${ROOM_PORT}`);
      } else {
        // No recognizable editor port in the host — assume the room port.
        roomHost = `${hostname}:${ROOM_PORT}`;
      }
      return `${wsProto}${roomHost}`;
    }
  }
  return import.meta.env.VITE_ROOM_URL ?? LOCAL_DEV_ROOM_URL;
}

// WebSocket server URL for the room. Configurable via VITE_ROOM_URL (see .env.example).
// For team integration, set VITE_ROOM_URL to Person 3's server URL and rebuild.
export const ROOM_URL = resolveRoomUrl();

// True when no VITE_ROOM_URL was provided and we fell back to the local dev server.
export const IS_LOCAL_DEV_FALLBACK = !import.meta.env.VITE_ROOM_URL;

// Display name used for presence/cursors. Configurable via VITE_USER_NAME.
export const USER_NAME =
  import.meta.env.VITE_USER_NAME ?? `User-${Math.floor(Math.random() * 1000)}`;

// The on-disk file name the host is sharing. The bridge owns the real file; the
// launcher passes its base name here (VITE_DOC_NAME) so the UI shows the actual
// document instead of a hardcoded "spec.md". Defaults to the sample file name.
export const DOC_NAME = import.meta.env.VITE_DOC_NAME ?? "spec.md";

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
