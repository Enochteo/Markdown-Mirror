// Right pane: a read-only Markdown preview rendered with `marked`.
// It re-renders whenever the shared Y.Text changes (local OR remote edits).

import { marked } from "marked";
import { yText } from "./yjsRoom";

export function createPreview(target: HTMLElement): void {
  const render = () => {
    // marked.parse turns the current Markdown body into HTML.
    // NOTE: output is injected as HTML and is not sanitized (demo scope).
    // See README "Security note" before using with untrusted input.
    target.innerHTML = marked.parse(yText.toString(), { breaks: true }) as string;
  };

  // Render once now, then again on every change to the shared text.
  render();
  yText.observe(render);
}
