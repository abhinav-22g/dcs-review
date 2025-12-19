// src/services/gatewayService.ts
// Robust gateway/proxy fetcher used by upload/download code.
// Behavior: try proxy first (if set), then nft.storage gateway, cloudflare, infura.
// Supports timeout, retries, exponential backoff, and optional acceptJson flag.

export interface GatewayFetchResult {
  blob?: Blob;
  arrayBuffer?: ArrayBuffer;
  text?: string;
  url: string;
}

const DEFAULT_TIMEOUT = 90_000; // 90s per attempt
const DEFAULT_RETRIES = 3;

const PUBLIC_GATEWAYS = [
  (cid: string) => `https://${cid}.ipfs.nftstorage.link/`,
  (cid: string) => `https://cloudflare-ipfs.com/ipfs/${cid}`,
  (cid: string) => `https://ipfs.infura.io/ipfs/${cid}`
];

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Fetch a CID using proxy-first + public gateway fallback.
 * Options:
 *  - proxyUrl: string | null
 *  - timeoutMs: number
 *  - maxRetries: number
 *  - acceptJson: boolean
 */
export async function fetchFromGatewayWithFallback(
  cid: string,
  opts?: {
    proxyUrl?: string | null;
    timeoutMs?: number;
    maxRetries?: number;
    acceptJson?: boolean;
  }
): Promise<GatewayFetchResult> {
  if (!cid || typeof cid !== "string") throw new Error("Invalid CID");
  const proxyUrl = opts?.proxyUrl ?? (import.meta.env.VITE_PROXY_URL || null);
  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT;
  const maxRetries = opts?.maxRetries ?? DEFAULT_RETRIES;
  const acceptJson = opts?.acceptJson ?? false;

  const gateways: ((c: string) => string)[] = [];

  if (proxyUrl) {
    gateways.push((c) => `${proxyUrl.replace(/\/$/, "")}/gateway/${c}`);
  }
  gateways.push(...PUBLIC_GATEWAYS);

  let lastErr: any = null;

  for (const makeUrl of gateways) {
    const url = makeUrl(cid);
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: "GET",
          mode: "cors",
          cache: "no-store",
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) {
          lastErr = new Error(`Gateway ${url} returned ${res.status}`);
          // break retry loop for 4xx (except 429)
          if (res.status >= 400 && res.status < 500 && res.status !== 429) break;
          await sleep(500 * Math.pow(2, attempt));
          continue;
        }

        if (acceptJson) {
          const txt = await res.text();
          return { text: txt, url };
        }
        const blob = await res.blob();
        const arr = await blob.arrayBuffer();
        return { blob, arrayBuffer: arr, url };
      } catch (err) {
        lastErr = err;
        await sleep(500 * Math.pow(2, attempt));
        continue;
      } finally {
        clearTimeout(timer);
      }
    }
    // try next gateway
  }

  throw lastErr || new Error(`All gateways failed for CID ${cid}`);
}
