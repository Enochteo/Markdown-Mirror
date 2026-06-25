// Guided entry point. Asks Host or Join, then starts and supervises the right
// processes. Everything is driven through env vars (ROOM_URL / FILE_PATH), so no
// file or config is hand-edited.

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, isAbsolute, basename } from 'node:path';
import { existsSync } from 'node:fs';
import { writeFile, mkdir } from 'node:fs/promises';
import { ROOM_NAME } from '../bridge/config.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');

const SHARE_PORT = 1234;
const LOCAL_WS = `ws://localhost:${SHARE_PORT}`;
const DEFAULT_FILE = 'spec.md';

const serverScript = join(repoRoot, 'server', 'server.js');
const bridgeScript = join(repoRoot, 'bridge', 'bridge.js');
const editorDir = join(repoRoot, 'person1-editor');
const viteBin = join(editorDir, 'node_modules', 'vite', 'bin', 'vite.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- child process supervision -------------------------------------------------

const COLORS = { server: '36', bridge: '32', editor: '35', launcher: '90' };
const tag = (label) => `\x1b[${COLORS[label] ?? '37'}m[${label}]\x1b[0m`;

const children = [];
let shuttingDown = false;

const NOISE_FILTERS = {
  editor: isVerboseEditorNoise,
  server: isServerNoise,
  bridge: isBridgeNoise,
};

function pipeWithLabel(stream, label) {
  const selfPrefix = `[${label}] `;
  const hide = NOISE_FILTERS[label] ?? (() => false);
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      const clean = line.startsWith(selfPrefix) ? line.slice(selfPrefix.length) : line;
      if (hide(clean)) continue;
      console.log(`${tag(label)} ${clean}`);
    }
  });
  stream.on('end', () => {
    if (!buf) return;
    const clean = buf.startsWith(selfPrefix) ? buf.slice(selfPrefix.length) : buf;
    if (!hide(clean)) console.log(`${tag(label)} ${clean}`);
  });
}

// Vite's startup banner (version, "ready in", Local/Network URLs, help hint) is
// noise next to the launcher's own summary, so it's hidden. Errors still show.
function isVerboseEditorNoise(line) {
  const t = line.replace(/\x1b\[[0-9;]*m/g, '').trim();
  if (t === '') return true;
  if (/^VITE v/i.test(t)) return true;
  if (/\bready in\b/i.test(t)) return true;
  if (t.startsWith('➜')) return true;
  if (/press h \+ enter/i.test(t)) return true;
  return false;
}

// The server's startup banner just restates URLs the summary already shows. Hide
// it in the guided launcher (errors still pass through). Standalone "npm run
// server" stays fully verbose.
function isServerNoise(line) {
  const t = line.trim();
  return (
    /^room relay \+ share page on port/.test(t) ||
    /^websocket\s*:/.test(t) ||
    /^share page\s*:/.test(t) ||
    /^health\s*:/.test(t)
  );
}

// The bridge's startup field lines and per-edit "room -> file" / "file -> room"
// chatter are noise here. Keep one-time confirmations (connected, seeded) and all
// errors. Standalone "npm run bridge" stays fully verbose.
function isBridgeNoise(line) {
  const t = line.trim();
  return (
    /^file:\s/.test(t) ||
    /^room:\s/.test(t) ||
    /^key:\s/.test(t) ||
    t === 'connecting...' ||
    t === 'room -> file' ||
    t === 'file -> room'
  );
}

function startNode(label, scriptPath, extraEnv = {}, cwd = repoRoot, args = []) {
  const child = spawn(process.execPath, [scriptPath, ...args], {
    cwd,
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  pipeWithLabel(child.stdout, label);
  pipeWithLabel(child.stderr, label);
  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.log(`${tag('launcher')} ${label} exited (${code ?? signal}).`);
    }
  });
  children.push(child);
  return child;
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${tag('launcher')} shutting down...`);
  for (const child of children) {
    try {
      child.kill();
    } catch {}
  }
  setTimeout(() => process.exit(0), 400);
}
process.on('SIGINT', shutdown);

// --- prompts -------------------------------------------------------------------
// A small line reader that buffers stdin and hands out lines in order. Robust to
// both interactive typing and bulk-piped input; resolves to '' on EOF (defaults).

function createPrompter() {
  const queue = [];
  const waiters = [];
  let buf = '';
  let ended = false;

  const deliver = (line) => {
    const w = waiters.shift();
    if (w) w(line);
    else queue.push(line);
  };

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      deliver(buf.slice(0, i).replace(/\r$/, ''));
      buf = buf.slice(i + 1);
    }
  });
  process.stdin.on('end', () => {
    ended = true;
    if (buf.length) deliver(buf.replace(/\r$/, ''));
    while (waiters.length) waiters.shift()('');
  });

  return {
    async question(prompt) {
      process.stdout.write(prompt);
      if (queue.length) return queue.shift();
      if (ended) return '';
      return new Promise((res) => waiters.push(res));
    },
    close() {
      try {
        process.stdin.pause();
        process.stdin.unref();
      } catch {}
    },
  };
}

// --- input helpers -------------------------------------------------------------

// Strip surrounding quotes (Windows "Copy as path" wraps the path in quotes).
function unquote(s) {
  let v = s.trim();
  if (v.length >= 2 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

// --- url + health helpers ------------------------------------------------------

function normalizeRoomUrl(input) {
  let u = input.trim().replace(/\/+$/, '');
  if (u.startsWith('https://')) return 'wss://' + u.slice(8);
  if (u.startsWith('http://')) return 'ws://' + u.slice(7);
  return u;
}

function toHttpUrl(wsUrl) {
  if (wsUrl.startsWith('wss://')) return 'https://' + wsUrl.slice(6);
  if (wsUrl.startsWith('ws://')) return 'http://' + wsUrl.slice(5);
  return wsUrl;
}

async function checkHealth(httpUrl, timeoutMs) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(httpUrl, { signal: ctrl.signal });
    clearTimeout(t);
    return res.ok && (await res.text()).trim() === 'ok';
  } catch {
    return false;
  }
}

async function waitForHealth(httpUrl, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await checkHealth(httpUrl, 1000)) return true;
    await sleep(250);
  }
  return false;
}

// --- summaries -----------------------------------------------------------------

const rule = '─'.repeat(64);

function printHostSummary(file, editorStarted) {
  console.log(`\n${rule}`);
  console.log(`  Hosting ${basename(file)}`);
  console.log(rule);
  if (editorStarted) {
    console.log('  Open the editor:  \x1b[1mhttp://localhost:5173\x1b[0m');
  } else {
    console.log('  Editor not started (run "npm install" in person1-editor).');
  }
  console.log('  Invite others from the editor\'s "Share your file" button.');
  console.log('  Your file stays in sync while this runs. Ctrl+C to stop.');
  console.log(`${rule}\n`);
}

function printJoinSummary(roomUrl, file, absFile) {
  console.log(`\n${rule}`);
  console.log(`  Mirroring ${basename(file)} from the host`);
  console.log(rule);
  console.log(`  Your file:  ${absFile}`);
  console.log('  Edits sync both ways — open it in Obsidian or VS Code.');
  console.log('  Ctrl+C to stop.');
  console.log(`${rule}\n`);
}

// --- flows ---------------------------------------------------------------------

async function runHost(io) {
  const file = unquote(await io.question(`File to share (default ${DEFAULT_FILE}): `)) || DEFAULT_FILE;
  const abs = isAbsolute(file) ? file : join(repoRoot, file);
  if (!existsSync(abs)) {
    const make = (await io.question(`"${file}" doesn't exist. Create it? [Y/n]: `)).trim().toLowerCase();
    if (make.startsWith('n')) {
      console.log('Aborted.');
      return false;
    }
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, '# Spec\n\nStart typing…\n', 'utf8');
    console.log(`${tag('launcher')} created ${file}`);
  }
  io.close();

  startNode('server', serverScript, { PORT: String(SHARE_PORT) });
  process.stdout.write(`${tag('launcher')} starting room server… `);
  console.log((await waitForHealth(`http://localhost:${SHARE_PORT}/health`, 8000)) ? 'ok' : 'continuing');

  startNode('bridge', bridgeScript, { ROOM_URL: LOCAL_WS, FILE_PATH: file });

  let editorStarted = false;
  if (existsSync(viteBin)) {
    startNode(
      'editor',
      viteBin,
      { VITE_ROOM_URL: LOCAL_WS, VITE_DOC_NAME: basename(file) },
      editorDir,
      ['--logLevel', 'warn'],
    );
    editorStarted = true;
  } else {
    console.log(`${tag('launcher')} editor deps missing — run "npm install" in person1-editor.`);
  }

  printHostSummary(file, editorStarted);
  return true;
}

async function runJoin(io) {
  const url = unquote(await io.question('Paste the host URL (https://… or wss://…): '));
  if (!url) {
    console.log('No URL given. Aborted.');
    return false;
  }
  const roomUrl = normalizeRoomUrl(url);
  const healthUrl = toHttpUrl(roomUrl) + '/health';
  process.stdout.write(`Checking ${healthUrl} ... `);
  console.log((await checkHealth(healthUrl, 6000)) ? 'reachable' : 'no response (will still try to connect)');

  const file = unquote(await io.question(`Local file to mirror (default ${DEFAULT_FILE}): `)) || DEFAULT_FILE;
  const abs = isAbsolute(file) ? file : join(repoRoot, file);
  io.close();

  startNode('bridge', bridgeScript, { ROOM_URL: roomUrl, FILE_PATH: file });
  printJoinSummary(roomUrl, file, abs);
  return true;
}

// --- main ----------------------------------------------------------------------

async function main() {
  console.log(`${rule}`);
  console.log('  collaborative-md-file');
  console.log(rule);
  console.log('  Host — share a file from your machine');
  console.log('  Join — mirror a shared file onto your disk\n');

  const io = createPrompter();

  const answer = (await io.question('Host or Join? [host/join] (host): ')).trim().toLowerCase();
  const intent = answer.startsWith('j') || answer === '2' ? 'join' : 'host';

  const ok = intent === 'join' ? await runJoin(io) : await runHost(io);
  if (!ok) {
    try {
      io.close();
    } catch {}
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`${tag('launcher')} ${err?.stack ?? err}`);
  process.exit(1);
});
