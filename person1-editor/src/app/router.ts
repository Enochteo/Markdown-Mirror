// Tiny hash router for in-room view switching: #/welcome, #/dashboard, #/editor.
// Opening a DIFFERENT document is a full navigation (?room=…) handled elsewhere,
// so the collaboration engine connects to the right room natively.

export type RouteName = "welcome" | "dashboard" | "editor";

export function parseRoute(): RouteName {
  const hash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  if (hash === "dashboard") return "dashboard";
  if (hash === "editor") return "editor";
  return "welcome";
}

export function navigate(name: RouteName): void {
  if (parseRoute() === name) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  window.location.hash = `/${name}`;
}

export function onRoute(cb: (name: RouteName) => void): void {
  window.addEventListener("hashchange", () => cb(parseRoute()));
}

// Full navigation that switches the active CRDT room (reloads the engine).
export function openRoom(room: string, view: RouteName = "editor"): void {
  const url = new URL(window.location.href);
  url.searchParams.set("room", room);
  url.hash = `/${view}`;
  window.location.assign(url.toString());
}

// Navigation that returns to the default file-backed room.
export function openDefaultRoom(view: RouteName = "editor"): void {
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  url.hash = `/${view}`;
  window.location.assign(url.toString());
}
