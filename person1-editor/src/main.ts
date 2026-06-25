// App entry point. Boots the guided shell (landing → dashboard → editor) around
// the existing collaboration engine. The editor, preview, Yjs room, and config
// are untouched and imported as-is; this file only orchestrates navigation.

import "./styles.css";
import "./app.css";

import { initTheme } from "./ui/theme";
import { applyIdentityToAwareness, hasIdentity } from "./app/identity";
import { parseRoute, navigate, onRoute, type RouteName } from "./app/router";
import { renderLanding } from "./views/landing";
import { renderDashboard } from "./views/dashboard";
import { renderWorkspace } from "./views/workspace";
import { publishLocalDocsToRegistry } from "./app/documents";

const app = document.querySelector<HTMLDivElement>("#app")!;

initTheme();
// Reflect the saved identity in the real Yjs awareness so presence + live
// cursors show the right person from the very first frame.
applyIdentityToAwareness();
// Make any documents created locally before the registry existed discoverable.
publishLocalDocsToRegistry();

let cleanup: (() => void) | null = null;

// Decide which screen to show, enforcing the onboarding gate: you need an
// identity before entering the editor.
function resolveRoute(): RouteName {
  const route = parseRoute();
  if (!hasIdentity()) return "welcome";
  if (route === "welcome") return "dashboard";
  return route;
}

function mount(): void {
  const route = resolveRoute();
  // Keep the URL honest if we redirected.
  if (route !== parseRoute()) {
    navigate(route);
    return; // hashchange will re-trigger mount()
  }

  cleanup?.();
  cleanup = null;
  app.replaceChildren();

  if (route === "welcome") cleanup = renderLanding(app);
  else if (route === "dashboard") cleanup = renderDashboard(app);
  else cleanup = renderWorkspace(app);
}

onRoute(mount);

// First paint: if there's no hash yet, send the user to the right place.
if (!window.location.hash) {
  navigate(hasIdentity() ? "dashboard" : "welcome");
} else {
  mount();
}

