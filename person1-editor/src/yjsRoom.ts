// The one shared Yjs document and the websocket connection for the room.
// All collaborative state flows through here.

import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { ROOM_URL, ROOM_NAME, Y_TEXT_KEY, USER_NAME, USER_COLOR } from "./config";

// One Y.Doc for the whole app. Do not create a second one for the editor.
export const ydoc = new Y.Doc();

// The shared Markdown body. CONTRACT: lives under Y_TEXT_KEY ("content").
// Comments are a separate concern (ydoc.getArray("comments")) owned by Person 3,
// so this app never writes them and never mixes them into this text.
export const yText = ydoc.getText(Y_TEXT_KEY);

// Connect to the room. WebsocketProvider keeps `ydoc` in sync with everyone else
// connected to the same ROOM_NAME on the same ROOM_URL.
export const provider = new WebsocketProvider(ROOM_URL, ROOM_NAME, ydoc);

// Awareness carries presence + cursor info (who is here and where their cursor is).
export const awareness = provider.awareness;

// Announce who we are. y-codemirror.next reads user.name and user.color to draw cursors.
awareness.setLocalStateField("user", {
  name: USER_NAME,
  color: USER_COLOR,
  colorLight: USER_COLOR + "33",
});
