// Shared app chrome: the left activity rail and the top bar (breadcrumb,
// live presence avatars, connection status, share, theme). Used by both the
// dashboard and the editor frame so navigation feels consistent.

import { icon } from "../app/icons";
import { navigate } from "../app/router";
import { onPresenceChange } from "../app/presence";
import { getIdentity } from "../app/identity";
import { toggleTheme, getTheme } from "./theme";
import { el, presenceStack, connectionPill, avatarEl } from "./widgets";
import { openShareDialog, openHelpDialog } from "./dialogs";

export type RailKey = "home" | "docs" | "activity" | "people" | "help";

interface RailItem {
  key: RailKey;
  ic: string;
  tip: string;
  action: () => void;
}

export function buildRail(active: RailKey): HTMLElement {
  const rail = el("aside", "rail");

  const logo = el("button", "rail-logo");
  logo.innerHTML = icon("logo", 22);
  logo.title = "Workspace home";
  logo.addEventListener("click", () => navigate("dashboard"));
  rail.appendChild(logo);

  const items: RailItem[] = [
    { key: "home", ic: "home", tip: "Home", action: () => navigate("dashboard") },
    { key: "docs", ic: "docs", tip: "Documents", action: () => navigate("editor") },
    {
      key: "activity",
      ic: "activity",
      tip: "Activity",
      action: () => navigate("dashboard"),
    },
    { key: "people", ic: "people", tip: "Collaborators", action: () => navigate("dashboard") },
  ];

  items.forEach((it) => {
    const b = el("button", "rail-btn" + (active === it.key ? " active" : ""));
    b.innerHTML = icon(it.ic, 21);
    b.dataset.tip = it.tip;
    b.addEventListener("click", it.action);
    rail.appendChild(b);
  });

  rail.appendChild(el("div", "rail-spacer"));

  const help = el("button", "rail-btn" + (active === "help" ? " active" : ""));
  help.innerHTML = icon("help", 21);
  help.dataset.tip = "How it works";
  help.addEventListener("click", openHelpDialog);
  rail.appendChild(help);

  const themeBtn = el("button", "rail-btn");
  const renderThemeIcon = () =>
    (themeBtn.innerHTML = icon(getTheme() === "dark" ? "sun" : "moon", 21));
  renderThemeIcon();
  themeBtn.dataset.tip = "Toggle theme";
  themeBtn.addEventListener("click", () => {
    toggleTheme();
    renderThemeIcon();
  });
  rail.appendChild(themeBtn);

  // Self avatar at the bottom.
  const id = getIdentity();
  if (id) {
    const me = avatarEl(
      { clientId: -1, name: id.name, color: id.color, emoji: id.emoji, isSelf: true },
      36
    );
    me.style.marginTop = "8px";
    me.style.cursor = "default";
    rail.appendChild(me);
  }

  return rail;
}

interface TopbarOptions {
  breadcrumb: HTMLElement;
  trailing?: HTMLElement[];
}

export interface ChromeTopbar {
  el: HTMLElement;
  destroy: () => void;
}

export function buildTopbar(opts: TopbarOptions): ChromeTopbar {
  const bar = el("header", "topbar");
  bar.appendChild(opts.breadcrumb);
  bar.appendChild(el("div", "topbar-spacer"));

  const actions = el("div", "topbar-actions");

  // Live presence avatars (auto-updating from real awareness).
  const presenceMount = el("div");
  const unsub = onPresenceChange((list) => {
    presenceMount.replaceChildren(presenceStack(list, 5));
  });
  actions.appendChild(presenceMount);

  actions.appendChild(connectionPill());

  (opts.trailing ?? []).forEach((node) => actions.appendChild(node));

  const share = el("button", "btn btn-primary");
  share.innerHTML = `${icon("share", 16)} Share`;
  share.addEventListener("click", openShareDialog);
  actions.appendChild(share);

  bar.appendChild(actions);

  return { el: bar, destroy: () => unsub() };
}

/** Build a breadcrumb element: Workspace / [doc]. */
export function breadcrumbEl(
  workspace: string,
  doc?: { title: string; emoji: string }
): HTMLElement {
  const bc = el("div", "breadcrumb");
  bc.innerHTML = `<span class="crumb-muted">${workspace}</span>`;
  if (doc) {
    bc.innerHTML += `<span class="crumb-sep">${icon("chevron", 14)}</span>
      <span class="crumb-doc">${doc.emoji} ${doc.title}</span>`;
  }
  return bc;
}
