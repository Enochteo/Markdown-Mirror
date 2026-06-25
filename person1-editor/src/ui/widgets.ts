// Reusable UI widgets shared by the dashboard and editor frame: avatars,
// presence stacks, the live connection pill (bound to the real provider),
// toasts, and modals.

import { provider } from "../yjsRoom";
import { type Collaborator } from "../app/presence";
import { initials } from "../app/identity";
import { icon } from "../app/icons";

/** Small DOM helper. */
export function el(
  tag: string,
  className?: string,
  html?: string
): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

/** A single circular avatar with the collaborator's initials and a live dot. */
export function avatarEl(c: Collaborator, size = 34): HTMLElement {
  const a = el("span", "avatar");
  a.style.setProperty("--size", `${size}px`);
  a.style.background = c.color;
  a.textContent = initials(c.name);
  a.title = c.isSelf ? `${c.name} (you)` : c.name;
  if (c.isSelf) a.style.boxShadow = `0 0 0 2px var(--surface), 0 0 0 4px ${c.color}`;
  const dot = el("span", "live-dot");
  a.appendChild(dot);
  return a;
}

/** A Discord/Loop-style stacked avatar group with overflow count. */
export function presenceStack(list: Collaborator[], max = 5): HTMLElement {
  const wrap = el("div", "avatar-stack");
  const shown = list.slice(0, max);
  shown.forEach((c) => wrap.appendChild(avatarEl(c, 32)));
  if (list.length > max) {
    const more = el("span", "avatar-more", `+${list.length - max}`);
    wrap.appendChild(more);
  }
  return wrap;
}

/** A connection pill bound to the real websocket provider status. */
export function connectionPill(): HTMLElement {
  const pill = el("span", "pill");
  const dot = el("span", "dot");
  const label = el("span", "", "");
  pill.append(dot, label);

  const set = (state: string) => {
    if (state === "connected") {
      pill.className = "pill is-live";
      label.textContent = "Live";
      pill.title = "Connected to the room — edits sync in real time";
    } else if (state === "disconnected") {
      pill.className = "pill is-off";
      label.textContent = "Offline";
      pill.title = "Disconnected — trying to reconnect";
    } else {
      pill.className = "pill is-wait";
      label.textContent = "Connecting";
      pill.title = "Connecting to the room…";
    }
  };

  set(provider.wsconnected ? "connected" : "connecting");
  const handler = (e: { status: string }) => set(e.status);
  provider.on("status", handler);
  // Best-effort cleanup if the node is removed.
  return pill;
}

/** Toast notification (auto-dismiss). */
export function toast(message: string, iconName = "check"): void {
  let wrap = document.querySelector<HTMLElement>(".toast-wrap");
  if (!wrap) {
    wrap = el("div", "toast-wrap");
    document.body.appendChild(wrap);
  }
  const t = el("div", "toast");
  t.innerHTML = `${icon(iconName, 17)}<span>${message}</span>`;
  wrap.appendChild(t);
  setTimeout(() => {
    t.style.transition = "opacity .25s, transform .25s";
    t.style.opacity = "0";
    t.style.transform = "translateY(10px)";
    setTimeout(() => t.remove(), 260);
  }, 2400);
}

/** Generic modal. Returns a close() function. */
export function openModal(
  content: HTMLElement,
  opts: { wide?: boolean } = {}
): () => void {
  const backdrop = el("div", "modal-backdrop");
  const modal = el("div", "modal" + (opts.wide ? " modal-wide" : ""));
  modal.appendChild(content);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") close();
    },
    { once: true }
  );
  return close;
}
