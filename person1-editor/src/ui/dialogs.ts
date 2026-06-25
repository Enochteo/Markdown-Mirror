// Share + Help dialogs. The share dialog surfaces the REAL read-only link served
// by the room server at /read, the exact command a teammate runs to join, and a
// guided "edit together in the browser" flow that walks the host through VS Code
// port forwarding so a teammate can open the full UI on another computer.

import { ROOM_URL, ROOM_NAME, DEFAULT_ROOM_NAME } from "../config";
import { icon } from "../app/icons";
import { el, openModal, toast } from "./widgets";

function httpBase(): string {
  // The room relay and the /read page share one origin. Convert ws(s) -> http(s).
  return ROOM_URL.replace(/^ws/, "http").replace(/\/$/, "");
}

function readLink(): string {
  const base = httpBase();
  const suffix = ROOM_NAME === DEFAULT_ROOM_NAME ? "" : `?room=${ROOM_NAME}`;
  return `${base}/read${suffix}`;
}

// True when the page is open on this machine (localhost), so the host still needs
// to forward ports before the link is shareable.
function isLocalPage(): boolean {
  if (typeof window === "undefined") return true;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
}

// Build the link a teammate opens to edit in their browser. When the page is
// already on a forwarded/LAN address we can hand back the exact URL; on localhost
// we show a placeholder the host replaces with their forwarded 5173 link.
function teammateEditorLink(forwarded?: string): string {
  const room = ROOM_NAME === DEFAULT_ROOM_NAME ? "" : `?room=${ROOM_NAME}`;
  const base =
    forwarded && forwarded.trim()
      ? forwarded.trim().replace(/\/+$/, "")
      : !isLocalPage()
      ? window.location.origin
      : "https://<your-forwarded-5173-link>";
  return `${base}/${room}`;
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
      await navigator.clipboard.writeText(value);
      toast(`${label} copied`);
    } catch {
      toast("Copy failed — select and copy manually", "x");
    }
  });
  box.append(code, btn);
  row.appendChild(box);
  return row;
}

// A numbered step with a title and rich body.
function step(n: number, title: string, body: string): HTMLElement {
  const wrap = el("div", "");
  wrap.style.cssText = "display:flex;gap:12px;align-items:flex-start;margin:0 0 14px;";
  const num = el("div", "");
  num.textContent = String(n);
  num.style.cssText =
    "flex:none;width:24px;height:24px;border-radius:7px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:800;font-size:12.5px;margin-top:1px;";
  const txt = el("div", "");
  txt.innerHTML = `<b style="font-size:13.5px">${title}</b><div style="margin-top:2px;color:var(--muted);font-size:13px;line-height:1.5">${body}</div>`;
  wrap.append(num, txt);
  return wrap;
}

export function openShareDialog(): void {
  const content = el("div");
  content.innerHTML = `
    <h3>Invite a teammate</h3>
    <p class="modal-sub">Collaborate live across two computers — in the browser, or
    from Obsidian / VS Code / an AI agent. Everyone edits the same document in real time.</p>
  `;

  // --- Option A: edit together in the browser (the headline flow) ----------
  const aHead = el("div", "");
  aHead.style.cssText =
    "display:flex;align-items:center;gap:8px;font-weight:700;font-size:13.5px;margin:6px 0 12px;";
  aHead.innerHTML = `${icon("globe", 17)}<span>Edit together in the browser</span>
    <span class="pill" style="margin-left:auto">Recommended</span>`;
  content.appendChild(aHead);

  content.appendChild(
    step(
      1,
      "Open the Ports panel",
      'Press <b>Ctrl + \`</b> to open the terminal, then click the <b>Ports</b> tab (or <i>View → Terminal → Ports</i>).'
    )
  );
  content.appendChild(
    step(
      2,
      "Forward both ports",
      'Click <b>Forward a Port</b> and add <b>1234</b>. Do it again for <b>5173</b>.'
    )
  );
  content.appendChild(
    step(
      3,
      "Make them public",
      'Right-click each row → <b>Port Visibility → Public</b> (otherwise teammates hit a login wall).'
    )
  );

  // Step 4 — paste forwarded link, generate teammate URL.
  const s4 = el("div", "");
  s4.style.cssText = "display:flex;gap:12px;align-items:flex-start;margin:0 0 6px;";
  const s4num = el("div", "");
  s4num.textContent = "4";
  s4num.style.cssText =
    "flex:none;width:24px;height:24px;border-radius:7px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:800;font-size:12.5px;margin-top:1px;";
  const s4txt = el("div", "");
  s4txt.style.flex = "1";
  s4txt.innerHTML = `<b style="font-size:13.5px">Paste your forwarded 5173 link</b>
    <div style="margin-top:2px;color:var(--muted);font-size:13px;line-height:1.5">
    Copy it from the Ports row (hover → copy icon), paste below, and send the generated link.</div>`;
  s4.append(s4num, s4txt);
  content.appendChild(s4);

  const input = el("input", "text-input") as HTMLInputElement;
  input.placeholder = "https://<id>-5173.<region>.devtunnels.ms";
  input.style.marginBottom = "10px";
  content.appendChild(input);

  const linkRow = copyRow("Teammate link (send this)", teammateEditorLink());
  content.appendChild(linkRow);
  const linkCode = linkRow.querySelector("code")!;
  input.addEventListener("input", () => {
    linkCode.textContent = teammateEditorLink(input.value);
  });

  const note = el("div", "");
  note.style.cssText =
    "display:flex;gap:10px;padding:12px;border-radius:12px;background:var(--accent-soft);color:var(--accent);font-size:12.5px;line-height:1.5;margin:6px 0 18px;";
  note.innerHTML = `${icon(
    "sparkle",
    18
  )}<span>When they open it, the editor auto-connects back to <b>your</b> room — no setup on their side. Keep this window (the host) running.</span>`;
  content.appendChild(note);

  // --- Divider --------------------------------------------------------------
  const div = el("div", "");
  div.style.cssText =
    "border-top:1px solid var(--border);margin:4px 0 16px;padding-top:16px;font-weight:700;font-size:13px;color:var(--muted);";
  div.textContent = "Other ways to share";
  content.appendChild(div);

  // --- Option B: read-only link --------------------------------------------
  content.appendChild(copyRow("Read-only viewer link", readLink()));
  // --- Option C: join with a local file ------------------------------------
  content.appendChild(
    copyRow("Edit from Obsidian / VS Code / agent", "npm start  →  join")
  );
  const cNote = el("div", "");
  cNote.style.cssText =
    "color:var(--muted);font-size:12.5px;line-height:1.5;margin-top:4px;";
  cNote.innerHTML =
    "The join flow turns the shared doc into a live local <b>.md</b> file that syncs both ways. Paste your forwarded <b>1234</b> link when it asks for the host URL.";
  content.appendChild(cNote);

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
    <h3>How this workspace works</h3>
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
