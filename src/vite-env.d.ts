/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BASE?: string;
  readonly VITE_TRUST_ANCHORS_URL?: string;
  readonly VITE_TRUST_ALLOWED_LIST_URL?: string;
  readonly VITE_TRUST_CONFIG_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
