// Left pane: a CodeMirror 6 editor bound directly to the shared Y.Text.
// y-codemirror.next (yCollab) handles two-way sync and remote cursors, so there
// is no manual "copy text into Yjs on every keystroke" loop.

import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { yCollab } from "y-codemirror.next";
import { yText, awareness } from "./yjsRoom";

export function createEditor(parent: HTMLElement): EditorView {
  const state = EditorState.create({
    // The shared Y.Text is the source of truth; seed the view with its current value.
    doc: yText.toString(),
    extensions: [
      basicSetup,
      markdown(),
      EditorView.lineWrapping,
      // Binds the editor to the shared Y.Text and renders remote cursors/selections.
      yCollab(yText, awareness),
    ],
  });

  return new EditorView({ state, parent });
}
