// Share + Help dialogs. The Share dialog renders the three real collaboration
// modes (defined once in app/collaborate.ts) so the home explainer and this
// dialog never drift: an editable link, a read-only link, or syncing the file to
// someone else's disk. Each mode names the port to forward and shows an example
// of the link to send, so there is nothing to paste-then-copy.

import { icon } from "../app/icons";
import { DOC_NAME } from "../config";
import {
  COLLAB_MODES,
  OPEN_PORTS_STEP,
  SHARE_WARNING,
  type CollabMode,
} from "../app/collaborate";
import { el, openModal } from "./widgets";

// One example of the link to send / paste, shown with <> placeholders.
function exampleRow(example: string): HTMLElement {
  const row = el("div", "collab-example");
  row.innerHTML = `<span class="ce-label">Example</span>`;
  const code = el("code", "", example);
  row.appendChild(code);
  return row;
}

// Render one collaboration mode as a flat section: header (icon + title +
// summary), numbered steps, and an example link.
function modeSection(mode: CollabMode): HTMLElement {
  const sec = el("div", "collab-section");

  const head = el("div", "collab-head");
  head.innerHTML = `
    <span class="cm-ic">${icon(mode.icon, 18)}</span>
    <span class="cm-text">
      <span class="cm-title">${mode.title}</span>
      <span class="cm-sub">${mode.summary}</span>
    </span>
  `;
  sec.appendChild(head);

  const ol = el("ol", "collab-steps");
  mode.steps.forEach((s) => {
    const li = el("li");
    li.innerHTML = s;
    ol.appendChild(li);
  });
  sec.appendChild(ol);

  sec.appendChild(exampleRow(mode.example));
  return sec;
}

export function openShareDialog(focus?: CollabMode["id"]): void {
  const focusId = typeof focus === "string" ? focus : undefined;

  const content = el("div", "share-dialog");
  content.innerHTML = `
    <h3>Share your file</h3>
    <p class="modal-sub">Pick how someone else opens <b>${DOC_NAME}</b> while you host it.</p>
  `;

  const warn = el("div", "share-warning");
  warn.innerHTML = `${icon("bell", 16)}<span>${SHARE_WARNING}</span>`;
  content.appendChild(warn);

  // The two browser-link modes share one "open the Ports view" instruction.
  const linkModes = COLLAB_MODES.filter((m) => m.id !== "local-file");
  const diskMode = COLLAB_MODES.find((m) => m.id === "local-file");

  const linkGroup = el("div", "collab-group");
  const ports = el("div", "collab-ports");
  ports.innerHTML = OPEN_PORTS_STEP;
  linkGroup.appendChild(ports);
  linkModes.forEach((m) => linkGroup.appendChild(modeSection(m)));
  content.appendChild(linkGroup);

  if (diskMode) {
    const diskGroup = el("div", "collab-group");
    diskGroup.appendChild(modeSection(diskMode));
    content.appendChild(diskGroup);
  }

  const actions = el("div", "modal-actions");
  const done = el("button", "btn btn-primary", "Done");
  actions.appendChild(done);
  content.appendChild(actions);

  const close = openModal(content, { wide: true });
  done.addEventListener("click", close);

  // If opened from a specific home mode, scroll it into view and highlight it.
  if (focusId) {
    const idx = COLLAB_MODES.findIndex((m) => m.id === focusId);
    const target = content.querySelectorAll<HTMLElement>(".collab-section")[
      focusId === "local-file" ? linkModes.length : Math.min(idx, linkModes.length - 1)
    ];
    if (target) {
      target.classList.add("is-focus");
      target.scrollIntoView({ block: "nearest" });
    }
  }
}

export function openHelpDialog(): void {
  const content = el("div");
  content.innerHTML = `
    <h3>How this works</h3>
    <p class="modal-sub">One Markdown document, alive in three places at once —
    always in sync.</p>
    <div style="display:flex;flex-direction:column;gap:14px;margin:6px 0 4px;">
      <div style="display:flex;gap:12px;align-items:flex-start;">
        <span style="color:var(--accent)">${icon("disk", 20)}</span>
        <div><b style="font-size:13.5px">A real file on disk</b>
        <p style="margin:2px 0 0;color:var(--muted);font-size:13px;line-height:1.5">
        Edit it in VS Code or Obsidian — changes flow into the room.</p></div>
      </div>
      <div style="display:flex;gap:12px;align-items:flex-start;">
        <span style="color:var(--accent)">${icon("globe", 20)}</span>
        <div><b style="font-size:13.5px">This browser editor</b>
        <p style="margin:2px 0 0;color:var(--muted);font-size:13px;line-height:1.5">
        Type here and everyone sees your cursor live. Preview renders as you go.</p></div>
      </div>
      <div style="display:flex;gap:12px;align-items:flex-start;">
        <span style="color:var(--accent)">${icon("bot", 20)}</span>
        <div><b style="font-size:13.5px">AI agents</b>
        <p style="margin:2px 0 0;color:var(--muted);font-size:13px;line-height:1.5">
        Point an agent at the file and it collaborates like any other teammate.</p></div>
      </div>
    </div>
  `;
  const actions = el("div", "modal-actions");
  const ok = el("button", "btn btn-primary", "Got it");
  actions.appendChild(ok);
  content.appendChild(actions);
  const close = openModal(content);
  ok.addEventListener("click", close);
}
