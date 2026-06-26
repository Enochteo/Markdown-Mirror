// Dashboard — the hub. Answers: what is this document, who's here, what's
// happening, and what can I do next. All presence and activity is derived from
// the REAL collaboration state.

import { icon } from "../app/icons";
import {
  APP_NAME,
  listDocuments,
  createDocument,
  currentDocStats,
  type DocMeta,
} from "../app/documents";
import { DOC_NAME } from "../config";
import { COLLAB_MODES } from "../app/collaborate";
import { onPresenceChange, type Collaborator } from "../app/presence";
import { onActivity, relativeTime, type ActivityEvent } from "../app/activity";
import { getIdentity } from "../app/identity";
import { navigate, openRoom, openDefaultRoom } from "../app/router";
import { onRegistryChange } from "../app/registry";
import { buildTopbar, breadcrumbEl, buildNavRail } from "../ui/chrome";
import { openShareDialog } from "../ui/dialogs";
import { el, avatarEl, openModal, toast } from "../ui/widgets";

export function renderDashboard(root: HTMLElement): () => void {
  const id = getIdentity();
  const firstName = id ? id.name.split(/\s+/)[0] : "there";

  const shell = el("div", "shell fade-in");

  const rail = buildNavRail("dashboard");

  const mainCol = el("div", "main-col");
  const topbar = buildTopbar({ breadcrumb: breadcrumbEl(APP_NAME) });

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
    <span class="ws-eyebrow">${icon("disk", 14)} Live document</span>
    <h1>Welcome back, ${escapeHtml(firstName)}</h1>
    <div class="ws-sub">This is <b>${escapeHtml(DOC_NAME)}</b>, a live collaborative Markdown
      document. It stays a real file on disk, so Obsidian, VS Code, and AI agents
      edit it right alongside you.</div>
    <div class="ws-hero-meta">
      <div class="ws-stat"><div class="num" id="stat-people">1</div><div class="lbl">Online now</div></div>
      <div class="ws-stat"><div class="num">${stats.words.toLocaleString()}</div><div class="lbl">Words</div></div>
      <div class="ws-stat"><div class="num">${stats.headings}</div><div class="lbl">Headings</div></div>
    </div>
  `;
  const heroCta = el("button", "btn btn-hero");
  heroCta.innerHTML = `${icon("edit", 17)} Open the document`;
  heroCta.addEventListener("click", () => navigate("editor"));
  hero.appendChild(heroCta);
  page.appendChild(hero);

  // --- Two-column grid -----------------------------------------------------
  const grid = el("div", "dash-grid");
  page.appendChild(grid);

  // Left: the document + how to get others collaborating
  const left = el("div");
  left.innerHTML = `<div class="section-title">${icon("docs")} Document</div>`;
  const docGrid = el("div", "doc-grid");
  left.appendChild(docGrid);

  // Workspace documents: extra collaborative rooms (browser/room only, not on disk).
  const wsDocs = el("div");
  wsDocs.style.marginTop = "28px";
  wsDocs.innerHTML = `<div class="section-title">${icon("layers")} Workspace documents</div>`;
  const wsIntro = el("div", "collab-intro");
  wsIntro.innerHTML = `Spin up extra collaborative docs for scratch notes and side
    specs. They sync live with anyone you invite, but unlike <b>${escapeHtml(
      DOC_NAME
    )}</b> they live in the room and your browser — they're not saved to disk.`;
  wsDocs.appendChild(wsIntro);
  const wsGrid = el("div", "doc-grid");
  wsDocs.appendChild(wsGrid);
  left.appendChild(wsDocs);

  const collab = el("div");
  collab.style.marginTop = "28px";
  collab.innerHTML = `<div class="section-title">${icon("share")} Get others collaborating</div>`;
  const collabIntro = el("div", "collab-intro");
  collabIntro.innerHTML = `Everything is private on your machine until you forward a
    port in VS Code. Pick how someone else joins <b>${escapeHtml(DOC_NAME)}</b>:`;
  collab.appendChild(collabIntro);

  const modeList = el("div", "collab-modes");
  COLLAB_MODES.forEach((m) => {
    const row = el("button", "collab-mode");
    row.innerHTML = `
      <span class="cm-ic">${icon(m.icon, 18)}</span>
      <span class="cm-text">
        <span class="cm-title">${m.title}</span>
        <span class="cm-sub">${m.summary}</span>
      </span>
      <span class="cm-go">${icon("arrowRight", 16)}</span>
    `;
    row.addEventListener("click", () => openShareDialog(m.id));
    modeList.appendChild(row);
  });
  collab.appendChild(modeList);
  left.appendChild(collab);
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

  // Show shimmer placeholders until the first live snapshot replaces them.
  skeletonRows(peopleList, 3);
  skeletonRows(feedList, 4);

  grid.appendChild(right);

  // --- Render the spec.md document card ------------------------------------
  docGrid.replaceChildren();
  listDocuments()
    .filter((d) => d.fileBacked)
    .forEach((doc) => docGrid.appendChild(docCard(doc, stats)));

  // --- Render the Workspace documents grid (live with the shared registry) --
  const renderWorkspaceDocs = () => {
    wsGrid.replaceChildren();
    listDocuments()
      .filter((d) => !d.fileBacked)
      .forEach((doc) => wsGrid.appendChild(docCard(doc, stats)));
    const add = el("button", "doc-card new-doc");
    add.innerHTML = `<span class="plus-circle">${icon(
      "plus",
      20
    )}</span><b>New document</b><span style="font-size:12px">Starts a fresh live room</span>`;
    add.addEventListener("click", () => openNewDocDialog());
    wsGrid.appendChild(add);
  };
  renderWorkspaceDocs();
  // Re-render when the shared registry syncs, so docs others created appear.
  const unsubRegistry = onRegistryChange(() => renderWorkspaceDocs());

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
    unsubRegistry();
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
    : "Live room · not on disk";
  card.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
      <span class="doc-emoji">${icon("docs", 20)}</span>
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
      .addEventListener("click", () => openShareDialog());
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

function skeletonRows(container: HTMLElement, count: number): void {
  for (let i = 0; i < count; i++) {
    const row = el("div", "skeleton-row");
    row.setAttribute("aria-hidden", "true");
    row.innerHTML = `
      <span class="skeleton skeleton-avatar"></span>
      <span class="skeleton-lines">
        <span class="skeleton skeleton-line"></span>
        <span class="skeleton skeleton-line short"></span>
      </span>
    `;
    container.appendChild(row);
  }
}

function openNewDocDialog(): void {
  const content = el("div");
  content.innerHTML = `
    <h3>New workspace document</h3>
    <p class="modal-sub">Creates a brand-new live collaboration room. Anyone you
    invite to it edits together in real time. It lives in the room and your
    browser — it isn't saved to disk like spec.md.</p>
    <div class="form-block">
      <label class="field-label" for="doc-title">Title</label>
      <input id="doc-title" class="text-input" maxlength="48" placeholder="e.g. Launch plan" autocomplete="off" />
    </div>
  `;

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
    const doc = createDocument(title);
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
