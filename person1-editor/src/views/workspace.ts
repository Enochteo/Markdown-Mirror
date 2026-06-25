// Document workspace (editor frame). Wraps the REAL collaborative editor in a
// guided shell: left rail, contextual sidebar (files / outline / people /
// activity), a live toolbar, and first-run coach-marks. The editor and preview
// are bound to the same shared Y.Text the whole app uses — nothing is mocked.

import { EditorView } from "@codemirror/view";
import { marked } from "marked";

import { createEditor } from "../editor";
import { yText } from "../yjsRoom";
import { icon } from "../app/icons";
import {
  WORKSPACE_NAME,
  listDocuments,
  currentDocument,
  currentDocStats,
  currentOutline,
  type DocMeta,
} from "../app/documents";
import { onPresenceChange, type Collaborator } from "../app/presence";
import { onActivity, relativeTime, type ActivityEvent } from "../app/activity";
import { navigate, openRoom, openDefaultRoom } from "../app/router";
import { buildRail, buildTopbar, breadcrumbEl } from "../ui/chrome";
import { el, avatarEl } from "../ui/widgets";

type SidebarTab = "files" | "outline" | "people" | "activity";
const COACH_KEY = "collab.coach.editor.v1";

export function renderWorkspace(root: HTMLElement): () => void {
  const doc = currentDocument();
  const cleanups: Array<() => void> = [];

  const shell = el("div", "shell fade-in");
  const rail = buildRail("docs");

  const mainCol = el("div", "main-col");
  const topbar = buildTopbar({
    breadcrumb: breadcrumbEl(WORKSPACE_NAME, { title: doc.title, emoji: doc.emoji }),
  });
  cleanups.push(() => topbar.destroy());

  const editorShell = el("div", "editor-shell");

  // --- Sidebar -------------------------------------------------------------
  const sidebar = el("aside", "sidebar");
  const tabs = el("div", "sidebar-tabs");
  const sidebarBody = el("div", "sidebar-body");

  const tabDefs: Array<{ key: SidebarTab; ic: string; tip: string }> = [
    { key: "files", ic: "folder", tip: "Documents" },
    { key: "outline", ic: "hash", tip: "Outline" },
    { key: "people", ic: "people", tip: "Collaborators" },
    { key: "activity", ic: "activity", tip: "Activity" },
  ];

  let activeTab: SidebarTab = "files";
  let tabCleanups: Array<() => void> = [];

  const clearTab = () => {
    tabCleanups.forEach((fn) => fn());
    tabCleanups = [];
    sidebarBody.replaceChildren();
  };

  const mountTab = (tab: SidebarTab) => {
    activeTab = tab;
    tabs.querySelectorAll(".sidebar-tab").forEach((n) => n.classList.remove("active"));
    tabs.querySelector(`[data-tab="${tab}"]`)?.classList.add("active");
    clearTab();
    if (tab === "files") mountFiles(sidebarBody, doc);
    else if (tab === "outline") tabCleanups.push(mountOutline(sidebarBody, () => view));
    else if (tab === "people") tabCleanups.push(mountPeople(sidebarBody));
    else tabCleanups.push(mountActivity(sidebarBody));
  };

  tabDefs.forEach((t) => {
    const b = el("button", "sidebar-tab", icon(t.ic, 18));
    b.dataset.tab = t.key;
    b.title = t.tip;
    b.addEventListener("click", () => mountTab(t.key));
    tabs.appendChild(b);
  });

  sidebar.append(tabs, sidebarBody);

  // --- Editor main ---------------------------------------------------------
  const editorMain = el("div", "editor-main");

  const toolbar = el("div", "editor-toolbar");
  const fileTag = doc.fileBacked
    ? `<span class="badge-file">${icon("disk", 12)} synced to disk</span>`
    : `<span class="chip">${icon("globe", 12)} live room</span>`;
  toolbar.innerHTML = `
    <span class="seg" style="font-weight:600;color:var(--text)">${doc.emoji} ${escapeHtml(
    doc.title
  )}</span>
    ${fileTag}
    <span class="seg" id="tb-stats" style="margin-left:auto"></span>
  `;

  const split = el("div", "editor-split");
  const leftPane = el("section", "pane2");
  leftPane.innerHTML = `<div class="pane2-title">${icon("edit", 13)} Markdown</div>`;
  const editorHost = el("div", "editor");
  leftPane.appendChild(editorHost);

  const rightPane = el("section", "pane2");
  rightPane.innerHTML = `<div class="pane2-title">${icon("eye", 13)} Preview</div>`;
  const previewHost = el("div", "preview");
  rightPane.appendChild(previewHost);

  split.append(leftPane, rightPane);
  editorMain.append(toolbar, split);

  editorShell.append(sidebar, editorMain);
  mainCol.append(topbar.el, editorShell);
  shell.append(rail, mainCol);
  root.appendChild(shell);

  // --- Bind the REAL editor + live preview ---------------------------------
  const view = createEditor(editorHost);
  cleanups.push(() => view.destroy());

  const renderPreview = () => {
    previewHost.innerHTML = marked.parse(yText.toString(), { breaks: true }) as string;
  };
  renderPreview();

  const statsEl = toolbar.querySelector<HTMLElement>("#tb-stats")!;
  const renderStats = () => {
    const s = currentDocStats();
    statsEl.innerHTML = `${s.words.toLocaleString()} words · ${s.headings} headings`;
  };
  renderStats();

  const onTextChange = () => {
    renderPreview();
    renderStats();
    if (activeTab === "outline") mountTab("outline");
  };
  yText.observe(onTextChange);
  cleanups.push(() => yText.unobserve(onTextChange));

  mountTab("files");

  // --- First-run coach-marks ----------------------------------------------
  if (!localStorage.getItem(COACH_KEY)) {
    const stopCoach = runCoachMarks([
      {
        anchor: editorHost,
        side: "right",
        step: "Step 1 of 3",
        title: "Type here, together",
        text: "This pane is the live document. Your cursor is visible to everyone in the room as you type.",
      },
      {
        anchor: topbar.el.querySelector(".avatar-stack") ?? topbar.el,
        side: "bottom",
        step: "Step 2 of 3",
        title: "See who's here",
        text: "Live collaborator avatars appear up here. Watch them light up as teammates join.",
      },
      {
        anchor: topbar.el.querySelector(".btn-primary") ?? topbar.el,
        side: "bottom",
        step: "Step 3 of 3",
        title: "Invite your team",
        text: "Share a read-only link, or have teammates join with their own local file.",
      },
    ]);
    cleanups.push(stopCoach);
  }

  return () => {
    clearTab();
    cleanups.forEach((fn) => fn());
    shell.remove();
  };
}

// --- Sidebar tab renderers ---------------------------------------------------

function mountFiles(container: HTMLElement, current: DocMeta): void {
  container.appendChild(el("div", "sidebar-head", "Documents"));
  listDocuments().forEach((d) => {
    const item = el(
      "button",
      "doc-item" + (d.room === current.room ? " active" : "")
    );
    item.innerHTML = `<span class="di-emoji">${d.emoji}</span><span>${escapeHtml(
      d.title
    )}</span>`;
    item.addEventListener("click", () => {
      if (d.room === current.room) return;
      if (d.fileBacked) openDefaultRoom("editor");
      else openRoom(d.room, "editor");
    });
    container.appendChild(item);
  });

  const back = el("button", "doc-item");
  back.style.marginTop = "10px";
  back.style.color = "var(--accent)";
  back.innerHTML = `${icon("home", 16)}<span>Back to dashboard</span>`;
  back.addEventListener("click", () => navigate("dashboard"));
  container.appendChild(back);
}

function mountOutline(container: HTMLElement, getView: () => EditorView): () => void {
  container.appendChild(el("div", "sidebar-head", "Outline"));
  const items = currentOutline();
  if (items.length === 0) {
    const empty = el("div", "empty");
    empty.style.padding = "20px 8px";
    empty.innerHTML = `<div class="empty-ic">${icon(
      "hash",
      24
    )}</div><h4>No headings yet</h4><p>Add a <b># Heading</b> in the document and it'll show up here.</p>`;
    container.appendChild(empty);
    return () => {};
  }
  items.forEach((it) => {
    const link = el("button", `outline-link lvl-${Math.min(it.level, 3)}`, escapeHtml(it.text));
    link.addEventListener("click", () => scrollToLine(getView(), it.line));
    container.appendChild(link);
  });
  return () => {};
}

function mountPeople(container: HTMLElement): () => void {
  container.appendChild(el("div", "sidebar-head", "In this document"));
  const list = el("div", "people-list");
  container.appendChild(list);
  return onPresenceChange((people: Collaborator[]) => {
    list.replaceChildren();
    people.forEach((c) => {
      const row = el("div", "person-row");
      row.appendChild(avatarEl(c, 30));
      const who = el("div", "who");
      who.innerHTML = `<span class="nm">${escapeHtml(c.name)}</span><span class="st">● Active</span>`;
      row.appendChild(who);
      if (c.isSelf) row.appendChild(el("span", "you-tag", "You"));
      list.appendChild(row);
    });
  });
}

function mountActivity(container: HTMLElement): () => void {
  container.appendChild(el("div", "sidebar-head", "Recent activity"));
  const feed = el("div", "feed");
  container.appendChild(feed);
  const iconFor: Record<string, string> = {
    edit: "edit",
    join: "people",
    leave: "people",
    sync: "sync",
  };
  return onActivity((events: ActivityEvent[]) => {
    feed.replaceChildren();
    if (events.length === 0) {
      const empty = el("div", "empty");
      empty.style.padding = "18px 8px";
      empty.innerHTML = `<div class="empty-ic">${icon(
        "activity",
        24
      )}</div><h4>Quiet for now</h4><p>Edits and joins will stream in here.</p>`;
      feed.appendChild(empty);
      return;
    }
    events.slice(0, 14).forEach((ev) => {
      const item = el("div", `feed-item ev-${ev.kind}`);
      const body = ev.text.includes("<b>")
        ? ev.text
        : `<b>${escapeHtml(ev.actor)}</b> ${escapeHtml(ev.text.replace(ev.actor + " ", ""))}`;
      item.innerHTML = `<span class="feed-ic">${icon(
        iconFor[ev.kind] ?? "activity",
        14
      )}</span><div class="feed-body"><div class="ftext">${body}</div><div class="ftime">${relativeTime(
        ev.at
      )}</div></div>`;
      feed.appendChild(item);
    });
  });
}

function scrollToLine(view: EditorView, line: number): void {
  const target = Math.min(line + 1, view.state.doc.lines);
  const pos = view.state.doc.line(target).from;
  view.dispatch({
    selection: { anchor: pos },
    effects: EditorView.scrollIntoView(pos, { y: "start" }),
  });
  view.focus();
}

// --- Coach-marks -------------------------------------------------------------

interface CoachStep {
  anchor: Element;
  side: "right" | "bottom" | "left";
  step: string;
  title: string;
  text: string;
}

function runCoachMarks(steps: CoachStep[]): () => void {
  let i = 0;
  let node: HTMLElement | null = null;

  const clear = () => {
    node?.remove();
    node = null;
  };

  const finish = () => {
    clear();
    localStorage.setItem(COACH_KEY, "1");
  };

  const show = () => {
    clear();
    const s = steps[i];
    const rect = s.anchor.getBoundingClientRect();
    const c = el("div", "coach");
    c.dataset.arrow = s.side === "right" ? "left" : s.side === "bottom" ? "top" : "right";
    const dots = steps
      .map((_, idx) => `<i class="${idx === i ? "on" : ""}"></i>`)
      .join("");
    c.innerHTML = `
      <div class="coach-step">${s.step}</div>
      <h4>${s.title}</h4>
      <p>${s.text}</p>
      <div class="coach-actions">
        <button class="coach-skip">Skip tour</button>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="coach-dots">${dots}</div>
          <button class="coach-next">${i === steps.length - 1 ? "Done" : "Next"}</button>
        </div>
      </div>`;
    document.body.appendChild(c);
    node = c;

    // Position relative to the anchor.
    const cr = c.getBoundingClientRect();
    let top = rect.top;
    let left = rect.left;
    if (s.side === "right") {
      left = rect.right + 14;
      top = rect.top + 16;
    } else if (s.side === "bottom") {
      top = rect.bottom + 14;
      left = Math.max(12, rect.right - cr.width);
    } else {
      left = rect.left - cr.width - 14;
      top = rect.top + 16;
    }
    left = Math.min(left, window.innerWidth - cr.width - 12);
    top = Math.min(top, window.innerHeight - cr.height - 12);
    c.style.left = `${Math.max(12, left)}px`;
    c.style.top = `${Math.max(12, top)}px`;

    c.querySelector<HTMLButtonElement>(".coach-skip")!.addEventListener("click", finish);
    c.querySelector<HTMLButtonElement>(".coach-next")!.addEventListener("click", () => {
      i += 1;
      if (i >= steps.length) finish();
      else show();
    });
  };

  setTimeout(show, 650);
  return finish;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}
