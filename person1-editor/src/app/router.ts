// Tiny hash router for in-app view switching: #/welcome, #/dashboard, #/editor.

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
