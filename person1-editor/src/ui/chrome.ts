// Shared top bar: brand/home, breadcrumb, live presence avatars, connection pill,
// help, theme, and Share. There is no separate left rail: a single-document app
// needs no section navigation, so these controls live in one bar used by both the
// home page and the editor frame.

import { icon } from "../app/icons";
import { navigate } from "../app/router";
import { onPresenceChange } from "../app/presence";
import { toggleTheme, getTheme } from "./theme";
import { el, presenceStack, connectionPill } from "./widgets";
import { openShareDialog, openHelpDialog } from "./dialogs";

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

  // Brand doubles as the "home" affordance (replaces the old left-rail logo).
  const brand = el("button", "topbar-brand");
  brand.innerHTML = icon("logo", 20);
  brand.title = "Home";
  brand.addEventListener("click", () => navigate("dashboard"));
  bar.appendChild(brand);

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

  const help = el("button", "btn btn-icon");
  help.innerHTML = icon("help", 18);
  help.title = "How it works";
  help.addEventListener("click", openHelpDialog);
  actions.appendChild(help);

  const themeBtn = el("button", "btn btn-icon");
  const renderThemeIcon = () =>
    (themeBtn.innerHTML = icon(getTheme() === "dark" ? "sun" : "moon", 18));
  renderThemeIcon();
  themeBtn.title = "Toggle theme";
  themeBtn.addEventListener("click", () => {
    toggleTheme();
    renderThemeIcon();
  });
  actions.appendChild(themeBtn);

  const share = el("button", "btn btn-primary");
  share.innerHTML = `${icon("share", 16)} Share your file`;
  share.addEventListener("click", () => openShareDialog());
  actions.appendChild(share);

  bar.appendChild(actions);

  return { el: bar, destroy: () => unsub() };
}

/** Build a breadcrumb element: app name / [doc]. The app name links home. */
export function breadcrumbEl(
  appName: string,
  doc?: { title: string; emoji: string }
): HTMLElement {
  const bc = el("div", "breadcrumb");
  const home = el("button", "crumb-link", appName);
  home.addEventListener("click", () => navigate("dashboard"));
  bc.appendChild(home);
  if (doc) {
    const rest = el("span", "crumb-rest");
    rest.innerHTML = `<span class="crumb-sep">${icon("chevron", 14)}</span>
      <span class="crumb-doc">${doc.emoji} ${doc.title}</span>`;
    bc.appendChild(rest);
  }
  return bc;
}
