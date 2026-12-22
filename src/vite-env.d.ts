/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** Dev-only: show local sample replies when the backend is unreachable in `vite dev`. */
  readonly VITE_USE_LOCAL_MOCK?: string;
  readonly VITE_REVENUECAT_IOS_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
