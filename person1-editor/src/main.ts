// App entry point: builds the split view and shows connection status.

import "./styles.css";
import { createEditor } from "./editor";
import { createPreview } from "./preview";
import { provider } from "./yjsRoom";
import { ROOM_URL, ROOM_NAME, IS_LOCAL_DEV_FALLBACK, USER_NAME } from "./config";

const editorPane = document.querySelector<HTMLDivElement>("#editor")!;
const previewPane = document.querySelector<HTMLDivElement>("#preview")!;
const statusEl = document.querySelector<HTMLSpanElement>("#status")!;
const roomInfoEl = document.querySelector<HTMLSpanElement>("#room-info")!;

// Build the two panes.
createEditor(editorPane);
createPreview(previewPane);

// Show which room/user we are, and flag the local dev fallback clearly.
roomInfoEl.textContent =
  `room "${ROOM_NAME}" as ${USER_NAME} ` +
  (IS_LOCAL_DEV_FALLBACK ? `(LOCAL DEV: ${ROOM_URL})` : `(${ROOM_URL})`);

// Simple connection status indicator in the header.
const setStatus = (s: string) => {
  statusEl.textContent = s;
  statusEl.dataset.state = s;
};
setStatus(provider.wsconnected ? "connected" : "connecting");
provider.on("status", (event: { status: string }) => setStatus(event.status));
