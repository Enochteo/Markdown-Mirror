// The ONLY coordination point with teammates. Keep these in sync with Person 1
// (editor) and Person 3 (server). Changing them means telling the team.

// Room server URL.
//   Local dev:  ws://localhost:1234  (run `npm run server` in another terminal)
//   Shared:     Person 3's public wss://... URL  (swap via the ROOM_URL env var)
export const ROOM_URL = process.env.ROOM_URL || 'ws://localhost:1234';

// Room name — must match the editor exactly.
export const ROOM_NAME = process.env.ROOM_NAME || 'spec-room';

// Yjs text key for the markdown body — must match the editor exactly.
export const TEXT_KEY = 'content';

// The real file on disk that this bridge keeps in sync with the room.
export const FILE_PATH = process.env.FILE_PATH || 'spec.md';
