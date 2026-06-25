// Share + Help dialogs. The Share dialog renders the three real collaboration
// modes (defined once in app/collaborate.ts) so the home explainer and this
// dialog never drift: edit in the browser, send a read-only view, or sync to
// disk. It also builds the exact links to send for the first two modes.

import { ROOM_URL, ROOM_NAME, DEFAULT_ROOM_NAME } from "../config";
import { icon } from "../app/icons";
import { COLLAB_MODES, type CollabMode } from "../app/collaborate";
import { el, openModal, toast } from "./widgets";

function httpBase(): string {
  // The room relay and the /read page share one origin. Convert ws(s) -> http(s).
  return ROOM_URL.replace(/^ws/, "http").replace(/\/$/, "");
}

// True when the page is open on this machine (localhost), so the host still needs
// to forward ports before any link is shareable.
function isLocalPage(): boolean {
  if (typeof window === "undefined") return true;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
}

function roomSuffix(): string {
  return ROOM_NAME === DEFAULT_ROOM_NAME ? "" : `?room=${ROOM_NAME}`;
}

// The read-only link. On localhost we can't know the forwarded host, so we show a
// placeholder the host replaces with their forwarded 1234 link.
function readLink(): string {
  if (!isLocalPage()) return `${httpBase()}/read${roomSuffix()}`;
  return `https://<your-forwarded-1234-link>/read${roomSuffix()}`;
}

// The link a teammate opens to edit in their browser. When already on a forwarded
// or LAN address we can hand back the exact URL; on localhost we show a
// placeholder the host replaces with their forwarded 5173 link.
function teammateEditorLink(forwarded?: string): string {
  const suffix = roomSuffix();
  const base =
    forwarded && forwarded.trim()
      ? forwarded.trim().replace(/\/+$/, "")
      : !isLocalPage()
      ? window.location.origin
      : "https://<your-forwarded-5173-link>";
  return `${base}/${suffix}`;
}

function copyRow(label: string, value: string): HTMLElement {
  const row = el("div", "form-block");
  row.innerHTML = `<span class="field-label">${label}</span>`;
  const box = el("div", "preview-row");
  box.style.justifyContent = "space-between";
  const code = el("code", "", value);
  code.style.fontSize = "12.5px";
  code.style.wordBreak = "break-all";
  const btn = el("button", "btn btn-ghost");
  btn.innerHTML = `${icon("copy", 16)} Copy`;
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent ?? value);
      toast(`${label} copied`);
    } catch {
      toast("Copy failed — select and copy manually", "x");
    }
  });
  box.append(code, btn);
  row.appendChild(box);
  return row;
}

// Render one collaboration mode as a collapsible section: header (icon + title +
// summary), numbered steps, and any link-building extras for that mode.
function modeSection(mode: CollabMode, open: boolean): HTMLElement {
  const sec = el("details", "collab-section");
  if (open) sec.setAttribute("open", "");

  const sum = el("summary", "collab-summary");
  sum.innerHTML = `
    <span class="cm-ic">${icon(mode.icon, 18)}</span>
    <span class="cm-text">
      <span class="cm-title">${mode.title}</span>
      <span class="cm-sub">${mode.summary}</span>
    </span>
    <span class="cm-chev">${icon("chevron", 16)}</span>
  `;
  sec.appendChild(sum);

  const body = el("div", "collab-body");
  const ol = el("ol", "collab-steps");
  mode.steps.forEach((s) => {
    const li = el("li");
    li.innerHTML = s;
    ol.appendChild(li);
  });
  body.appendChild(ol);

  if (mode.id === "edit-browser") {
    const input = el("input", "text-input") as HTMLInputElement;
    input.placeholder = "Paste your forwarded 5173 link";
    input.style.margin = "4px 0 10px";
    body.appendChild(input);
    const linkRow = copyRow("Send this link", teammateEditorLink());
    body.appendChild(linkRow);
    const linkCode = linkRow.querySelector("code")!;
    input.addEventListener("input", () => {
      linkCode.textContent = teammateEditorLink(input.value);
    });
  } else if (mode.id === "read-only") {
    body.appendChild(copyRow("Read-only link", readLink()));
  }

  sec.appendChild(body);
  return sec;
}

export function openShareDialog(focus?: CollabMode["id"]): void {
  const focusId = typeof focus === "string" ? focus : undefined;

  const content = el("div");
  content.innerHTML = `
    <h3>Collaborate on spec.md</h3>
    <p class="modal-sub">Everything is private on your machine until you forward a
    port in VS Code. Pick how someone else joins.</p>
  `;

  const wrap = el("div", "collab-list");
  // Editable-first; if a mode was requested, open just that one, else open the first.
  COLLAB_MODES.forEach((m, i) => {
    const open = focusId ? m.id === focusId : i === 0;
    wrap.appendChild(modeSection(m, open));
  });
  content.appendChild(wrap);

  const actions = el("div", "modal-actions");
  const done = el("button", "btn btn-primary", "Done");
  actions.appendChild(done);
  content.appendChild(actions);

  const close = openModal(content);
  done.addEventListener("click", close);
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
