// Landing + onboarding. Answers "What is this?" and "How do I start?" and
// captures the collaborator's identity (name + avatar) which feeds the real
// Yjs awareness used for live cursors.

import { icon } from "../app/icons";
import { DOC_NAME } from "../config";
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  type Identity,
  getIdentity,
  saveIdentity,
  initials,
} from "../app/identity";
import { navigate } from "../app/router";
import { getTheme, toggleTheme } from "../ui/theme";
import { el } from "../ui/widgets";

export function renderLanding(root: HTMLElement): () => void {
  const existing = getIdentity();
  const draft: Identity = existing ?? {
    name: "",
    color: AVATAR_COLORS[0],
    emoji: AVATAR_EMOJIS[0],
  };

  const screen = el("section", "landing fade-in");
  screen.innerHTML = `
    <div class="landing-inner">
      <div class="landing-left">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div class="landing-brand">
            <span class="lb-logo">${icon("logo", 21)}</span>
            <span>Collaborative Markdown</span>
          </div>
          <button class="btn-icon" id="land-theme" title="Toggle theme" aria-label="Toggle light or dark theme">${icon(
            getTheme() === "dark" ? "sun" : "moon",
            20
          )}</button>
        </div>

        <h1 class="hero-h1">One Markdown file,<br/><span class="grad">alive everywhere.</span></h1>
        <p class="hero-lead">
          Write together in real time — in this editor, in VS Code or Obsidian, or
          with an AI agent. Every keystroke stays in sync, and the document is always
          a real <b>.md</b> file on disk.
        </p>

        <div class="how-strip">
          <div class="how-step">
            <span class="hs-num">1</span>
            <div class="hs-txt"><b>Pick your identity</b>
              <p>Choose a name and avatar — that's how teammates see your live cursor.</p></div>
          </div>
          <div class="how-step">
            <span class="hs-num">2</span>
            <div class="hs-txt"><b>Open the document</b>
              <p>Jump straight into <i>${DOC_NAME}</i>, the live shared document.</p></div>
          </div>
          <div class="how-step">
            <span class="hs-num">3</span>
            <div class="hs-txt"><b>Invite & collaborate</b>
              <p>Share a read-only link or have teammates join with their own file.</p></div>
          </div>
        </div>
      </div>

      <div class="join-card">
        <h2>Start collaborating</h2>
        <p class="jc-sub">No account needed. Just tell us who you are.</p>

        <div class="form-block">
          <label class="field-label" for="name-input">Display name</label>
          <input id="name-input" class="text-input" maxlength="32"
            placeholder="e.g. Maya Chen" autocomplete="off" />
        </div>

        <div class="form-block">
          <span class="field-label">Avatar colour</span>
          <div class="swatches" id="swatches"></div>
        </div>

        <div class="form-block">
          <span class="field-label">Pick an emoji</span>
          <div class="emoji-row" id="emojis"></div>
        </div>

        <div class="preview-row">
          <span class="avatar" id="prev-avatar" style="--size:42px"></span>
          <div>
            <div class="pr-label">You'll appear as</div>
            <div class="pr-name" id="prev-name">Your name</div>
          </div>
        </div>

        <button class="btn btn-primary" id="enter-btn" style="width:100%;justify-content:center;padding:13px;">
          ${icon("rocket", 18)} Open the document
        </button>
      </div>
    </div>
  `;
  root.appendChild(screen);

  const nameInput = screen.querySelector<HTMLInputElement>("#name-input")!;
  const swatches = screen.querySelector<HTMLDivElement>("#swatches")!;
  const emojis = screen.querySelector<HTMLDivElement>("#emojis")!;
  const prevAvatar = screen.querySelector<HTMLSpanElement>("#prev-avatar")!;
  const prevName = screen.querySelector<HTMLDivElement>("#prev-name")!;
  const enterBtn = screen.querySelector<HTMLButtonElement>("#enter-btn")!;

  nameInput.value = draft.name;

  const refreshPreview = () => {
    const name = draft.name.trim() || "Your name";
    prevName.textContent = name;
    prevAvatar.style.background = draft.color;
    prevAvatar.textContent = draft.name.trim() ? initials(draft.name) : "?";
  };

  AVATAR_COLORS.forEach((color) => {
    const s = el("button", "swatch");
    s.style.background = color;
    if (color === draft.color) s.classList.add("sel");
    s.addEventListener("click", () => {
      draft.color = color;
      swatches.querySelectorAll(".swatch").forEach((n) => n.classList.remove("sel"));
      s.classList.add("sel");
      refreshPreview();
    });
    swatches.appendChild(s);
  });

  AVATAR_EMOJIS.forEach((emoji) => {
    const e = el("button", "emoji-pick", emoji);
    if (emoji === draft.emoji) e.classList.add("sel");
    e.addEventListener("click", () => {
      draft.emoji = emoji;
      emojis.querySelectorAll(".emoji-pick").forEach((n) => n.classList.remove("sel"));
      e.classList.add("sel");
    });
    emojis.appendChild(e);
  });

  nameInput.addEventListener("input", () => {
    draft.name = nameInput.value;
    refreshPreview();
  });

  const enter = () => {
    if (!draft.name.trim()) {
      nameInput.focus();
      nameInput.style.borderColor = "var(--danger)";
      return;
    }
    saveIdentity({ name: draft.name.trim(), color: draft.color, emoji: draft.emoji });
    navigate("dashboard");
  };
  enterBtn.addEventListener("click", enter);
  nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") enter();
  });

  const themeBtn = screen.querySelector<HTMLButtonElement>("#land-theme")!;
  themeBtn.addEventListener("click", () => {
    toggleTheme();
    themeBtn.innerHTML = icon(getTheme() === "dark" ? "sun" : "moon", 20);
  });

  refreshPreview();
  setTimeout(() => nameInput.focus(), 60);

  return () => screen.remove();
}
