// Dashboard — the hub. Answers: what is this document, who's here, what's
// happening, and what can I do next. All presence and activity is derived from
// the REAL collaboration state.

import { icon } from "../app/icons";
import {
  APP_NAME,
  listDocuments,
  currentDocStats,
  type DocMeta,
} from "../app/documents";
import { DOC_NAME } from "../config";
import { COLLAB_MODES } from "../app/collaborate";
import { onPresenceChange, type Collaborator } from "../app/presence";
import { onActivity, relativeTime, type ActivityEvent } from "../app/activity";
import { getIdentity } from "../app/identity";
import { navigate } from "../app/router";
import { buildTopbar, breadcrumbEl } from "../ui/chrome";
import { openShareDialog } from "../ui/dialogs";
import { el, avatarEl } from "../ui/widgets";

export function renderDashboard(root: HTMLElement): () => void {
  const id = getIdentity();
  const firstName = id ? id.name.split(/\s+/)[0] : "there";

  const shell = el("div", "shell fade-in");

  const mainCol = el("div", "main-col");
  const topbar = buildTopbar({ breadcrumb: breadcrumbEl(APP_NAME) });

  const canvas = el("div", "canvas");
  const page = el("div", "page");
  canvas.appendChild(page);

  mainCol.append(topbar.el, canvas);
  shell.append(mainCol);
  root.appendChild(shell);

  // --- Hero ----------------------------------------------------------------
  const stats = currentDocStats();
  const hero = el("div", "ws-hero");
  hero.innerHTML = `
    <span class="ws-eyebrow">${icon("disk", 14)} Live document</span>
    <h1>Welcome back, ${escapeHtml(firstName)} 👋</h1>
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

  grid.appendChild(right);

  // --- Render the document card --------------------------------------------
  const renderDocs = () => {
    docGrid.replaceChildren();
    listDocuments().forEach((doc) => docGrid.appendChild(docCard(doc, stats)));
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
  card.addEventListener("click", () => navigate("editor"));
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

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}
