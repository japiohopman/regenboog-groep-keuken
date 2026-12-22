/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WEERLIVE_API_KEY?: string;
  readonly VITE_WEERLIVE_LOCATION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
