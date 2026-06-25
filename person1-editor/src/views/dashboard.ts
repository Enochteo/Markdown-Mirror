// Workspace Dashboard — the hub. Answers: what workspace am I in, who's here,
// what documents exist, what's happening, and what can I do next. All presence
// and activity is derived from the REAL collaboration state.

import { icon } from "../app/icons";
import {
  WORKSPACE_NAME,
  listDocuments,
  createDocument,
  currentDocStats,
  type DocMeta,
} from "../app/documents";
import { onPresenceChange, type Collaborator } from "../app/presence";
import { onActivity, relativeTime, type ActivityEvent } from "../app/activity";
import { getIdentity } from "../app/identity";
import { navigate, openRoom, openDefaultRoom } from "../app/router";
import { buildRail, buildTopbar, breadcrumbEl } from "../ui/chrome";
import { openShareDialog } from "../ui/dialogs";
import { el, avatarEl, openModal, toast } from "../ui/widgets";

const DOC_EMOJIS = ["📄", "📝", "📋", "🗒️", "📓", "🧭", "✅", "💡"];

export function renderDashboard(root: HTMLElement): () => void {
  const id = getIdentity();
  const firstName = id ? id.name.split(/\s+/)[0] : "there";

  const shell = el("div", "shell fade-in");
  const rail = buildRail("home");

  const mainCol = el("div", "main-col");
  const topbar = buildTopbar({ breadcrumb: breadcrumbEl(WORKSPACE_NAME) });

  const canvas = el("div", "canvas");
  const page = el("div", "page");
  canvas.appendChild(page);

  mainCol.append(topbar.el, canvas);
  shell.append(rail, mainCol);
  root.appendChild(shell);

  // --- Hero ----------------------------------------------------------------
  const stats = currentDocStats();
  const hero = el("div", "ws-hero");
  hero.innerHTML = `
    <span class="ws-eyebrow">${icon("layers", 14)} Workspace</span>
    <h1>Welcome back, ${escapeHtml(firstName)} 👋</h1>
    <div class="ws-sub">You're in <b>${WORKSPACE_NAME}</b> — a live collaborative
      Markdown space. The document below stays a real file on disk, so Obsidian,
      VS Code, and AI agents edit it right alongside you.</div>
    <div class="ws-hero-meta">
      <div class="ws-stat"><div class="num" id="stat-people">1</div><div class="lbl">Online now</div></div>
      <div class="ws-stat"><div class="num" id="stat-docs">1</div><div class="lbl">Documents</div></div>
      <div class="ws-stat"><div class="num">${stats.words.toLocaleString()}</div><div class="lbl">Words</div></div>
    </div>
  `;
  page.appendChild(hero);

  // --- Two-column grid -----------------------------------------------------
  const grid = el("div", "dash-grid");
  page.appendChild(grid);

  // Left: documents + quick actions
  const left = el("div");
  left.innerHTML = `<div class="section-title">${icon("docs")} Documents</div>`;
  const docGrid = el("div", "doc-grid");
  left.appendChild(docGrid);

  const quick = el("div");
  quick.style.marginTop = "28px";
  quick.innerHTML = `<div class="section-title">${icon("sparkle")} Quick actions</div>`;
  const quickRow = el("div");
  quickRow.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;";
  const openBtn = el("button", "btn btn-primary");
  openBtn.innerHTML = `${icon("edit", 16)} Open the editor`;
  openBtn.addEventListener("click", () => navigate("editor"));
  const shareBtn = el("button", "btn");
  shareBtn.innerHTML = `${icon("share", 16)} Invite teammates`;
  shareBtn.addEventListener("click", openShareDialog);
  const newBtn = el("button", "btn");
  newBtn.innerHTML = `${icon("plus", 16)} New document`;
  newBtn.addEventListener("click", () => openNewDocDialog());
  quickRow.append(openBtn, shareBtn, newBtn);
  quick.appendChild(quickRow);
  left.appendChild(quick);
  grid.appendChild(left);

  // Right: collaborators + activity
  const right = el("div");

  const peopleCard = el("div", "card side-card");
  peopleCard.innerHTML = `<div class="section-title" style="margin-bottom:10px">${icon(
    "people"
  )} Who's here</div>`;
  const peopleList = el("div", "people-list");
  peopleCard.appendChild(peopleList);
  right.appendChild(peopleCard);

  const feedCard = el("div", "card side-card");
  feedCard.innerHTML = `<div class="section-title" style="margin-bottom:10px">${icon(
    "activity"
  )} Activity</div>`;
  const feedList = el("div", "feed");
  feedCard.appendChild(feedList);
  right.appendChild(feedCard);

  grid.appendChild(right);

  // --- Render documents ----------------------------------------------------
  const renderDocs = () => {
    docGrid.replaceChildren();
    const docs = listDocuments();
    docs.forEach((doc) => docGrid.appendChild(docCard(doc, stats)));
    const add = el("button", "doc-card new-doc");
    add.innerHTML = `<span class="plus-circle">${icon(
      "plus",
      20
    )}</span><b>New document</b><span style="font-size:12px">Starts a fresh live room</span>`;
    add.addEventListener("click", () => openNewDocDialog());
    docGrid.appendChild(add);
    const statDocs = hero.querySelector<HTMLElement>("#stat-docs");
    if (statDocs) statDocs.textContent = String(docs.length);
  };
  renderDocs();

  // --- Live presence -------------------------------------------------------
  const unsubPresence = onPresenceChange((list) => {
    renderPeople(peopleList, list);
    const statPeople = hero.querySelector<HTMLElement>("#stat-people");
    if (statPeople) statPeople.textContent = String(list.length);
  });

  // --- Live activity -------------------------------------------------------
  const unsubActivity = onActivity((events) => renderFeed(feedList, events));

  return () => {
    unsubPresence();
    unsubActivity();
    topbar.destroy();
    shell.remove();
  };
}

function docCard(
  doc: DocMeta,
  stats: { words: number }
): HTMLElement {
  const card = el("button", "doc-card");
  const fileBadge = doc.fileBacked
    ? `<span class="badge-file">${icon("disk", 12)} on disk</span>`
    : `<span class="chip">${icon("globe", 12)} live room</span>`;
  const meta = doc.fileBacked
    ? `${stats.words.toLocaleString()} words · synced`
    : "New collaborative room";
  card.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
      <span class="doc-emoji">${doc.emoji}</span>
      ${fileBadge}
    </div>
    <div class="doc-title">${escapeHtml(doc.title)}</div>
    <div class="doc-meta">${meta}</div>
  `;
  card.addEventListener("click", () => {
    if (doc.fileBacked) openDefaultRoom("editor");
    else openRoom(doc.room, "editor");
  });
  return card;
}

function renderPeople(container: HTMLElement, list: Collaborator[]): void {
  container.replaceChildren();
  list.forEach((c) => {
    const row = el("div", "person-row");
    row.appendChild(avatarEl(c, 34));
    const who = el("div", "who");
    who.innerHTML = `<span class="nm">${escapeHtml(c.name)}</span><span class="st">● Active now</span>`;
    row.appendChild(who);
    if (c.isSelf) row.appendChild(el("span", "you-tag", "You"));
    container.appendChild(row);
  });

  if (list.length <= 1) {
    const empty = el("div", "empty");
    empty.innerHTML = `
      <div class="empty-ic">${icon("people", 26)}</div>
      <h4>You're first in</h4>
      <p>Share an invite and watch teammates appear here live, with their cursors in the doc.</p>
      <button class="btn btn-primary" id="empty-invite">${icon("share", 16)} Invite teammates</button>
    `;
    container.appendChild(empty);
    empty
      .querySelector<HTMLButtonElement>("#empty-invite")!
      .addEventListener("click", openShareDialog);
  }
}

function renderFeed(container: HTMLElement, events: ActivityEvent[]): void {
  container.replaceChildren();
  if (events.length === 0) {
    const empty = el("div", "empty");
    empty.innerHTML = `
      <div class="empty-ic">${icon("activity", 26)}</div>
      <h4>Nothing yet — make the first move</h4>
      <p>Open the editor and start typing. Every edit, join, and sync shows up here in real time.</p>
    `;
    container.appendChild(empty);
    return;
  }
  const iconFor: Record<string, string> = {
    edit: "edit",
    join: "people",
    leave: "people",
    sync: "sync",
  };
  events.slice(0, 12).forEach((ev) => {
    const item = el("div", `feed-item ev-${ev.kind}`);
    const body = ev.text.includes("<b>")
      ? ev.text
      : `<b>${escapeHtml(ev.actor)}</b> ${escapeHtml(stripActor(ev.text, ev.actor))}`;
    item.innerHTML = `
      <span class="feed-ic">${icon(iconFor[ev.kind] ?? "activity", 15)}</span>
      <div class="feed-body">
        <div class="ftext">${body}</div>
        <div class="ftime">${relativeTime(ev.at)}</div>
      </div>
    `;
    container.appendChild(item);
  });
}

function stripActor(text: string, actor: string): string {
  return text.startsWith(actor + " ") ? text.slice(actor.length + 1) : text;
}

function openNewDocDialog(): void {
  let chosenEmoji = DOC_EMOJIS[0];
  const content = el("div");
  content.innerHTML = `
    <h3>New document</h3>
    <p class="modal-sub">Creates a brand-new live collaboration room. Anyone you
    invite to it edits together in real time.</p>
    <div class="form-block">
      <label class="field-label" for="doc-title">Title</label>
      <input id="doc-title" class="text-input" maxlength="48" placeholder="e.g. Launch plan" autocomplete="off" />
    </div>
    <div class="form-block">
      <span class="field-label">Icon</span>
      <div class="emoji-row" id="doc-emojis"></div>
    </div>
  `;
  const emojiRow = content.querySelector<HTMLDivElement>("#doc-emojis")!;
  DOC_EMOJIS.forEach((emoji, i) => {
    const e = el("button", "emoji-pick" + (i === 0 ? " sel" : ""), emoji);
    e.addEventListener("click", () => {
      chosenEmoji = emoji;
      emojiRow.querySelectorAll(".emoji-pick").forEach((n) => n.classList.remove("sel"));
      e.classList.add("sel");
    });
    emojiRow.appendChild(e);
  });

  const actions = el("div", "modal-actions");
  const cancel = el("button", "btn", "Cancel");
  const create = el("button", "btn btn-primary");
  create.innerHTML = `${icon("plus", 16)} Create & open`;
  actions.append(cancel, create);
  content.appendChild(actions);

  const close = openModal(content);
  cancel.addEventListener("click", close);

  const input = content.querySelector<HTMLInputElement>("#doc-title")!;
  setTimeout(() => input.focus(), 50);
  const submit = () => {
    const title = input.value.trim();
    if (!title) {
      input.focus();
      input.style.borderColor = "var(--danger)";
      return;
    }
    const doc = createDocument(title, chosenEmoji);
    toast("Document created — opening…");
    close();
    openRoom(doc.room, "editor");
  };
  create.addEventListener("click", submit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submit();
  });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}
