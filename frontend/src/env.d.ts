// Global typing for Vite-style environment variables used in services

interface ImportMetaEnv {
  readonly VITE_PROXY_URL?: string;
  readonly VITE_CHUNK_SIZE_BYTES?: string;
  readonly VITE_CONTRACT_ADDRESS?: string;
  readonly VITE_NFT_STORAGE_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}


