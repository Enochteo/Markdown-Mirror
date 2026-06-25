/// <reference types="vite/client" />

// Environment variables exposed to the browser app (must start with VITE_).
interface ImportMetaEnv {
  readonly VITE_ROOM_URL?: string;
  readonly VITE_USER_NAME?: string;
  readonly VITE_DOC_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// y-codemirror.next ships JS + JSDoc but no bundled .d.ts, so declare it here.
declare module "y-codemirror.next";
