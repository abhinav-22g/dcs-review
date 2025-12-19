// src/services/chunkedUpload.ts
// Frontend chunked uploader (resumable)
// - deterministic sessionKey by default (owner+file fingerprint) - can be overridden with persistKey
// - default chunk size = 5 MiB (matches server)
// - proxy-first upload, with fallback option to direct nft.storage (if token provided)
// - never persists raw AES; stores encryptedAesForOwner JSON string only
// - returns { metadataCid, metadata, sessionKey, txReceipt? }

import { generateExtractableAESKey, exportKeyToBase64, importKeyFromBase64, encryptChunk } from "./cryptoService";
// import { fetchFromGatewayWithFallback } from "./gatewayservices"; // Unused in upload currently
import { get as idbGet, set as idbSet } from "idb-keyval";
import { Contract } from "ethers";
import CONTRACT_ABI from "../contracts/TimeBoundFileRegistry.abi.json";
import { requestEncryptionKeypair } from "../utils/keyDerivation"; // ensures signature-derived publicKey
import { encryptForRecipient } from "../utils/encryption"; // pure browser X25519 encryption

export const DEFAULT_CHUNK_SIZE = Number(import.meta.env.VITE_CHUNK_SIZE_BYTES || 5 * 1024 * 1024); // 5MB

function fileFingerprint(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function deterministicSessionKey(ownerAddr: string, file: File, override?: string) {
  if (override && typeof override === "string" && override.length) return override;
  return `${ownerAddr}:${fileFingerprint(file)}`;
}

async function postMetadataToProxy(proxyUrl: string, metadata: any, uploadSecret?: string) {
  const blob = new Blob([JSON.stringify(metadata)], { type: "application/json" });
  const form = new FormData();
  form.append("file", blob, "metadata.json");
  const headers = {}; 
  const res = await fetch(`${proxyUrl.replace(/\/$/, "")}/metadata`, { method: "POST", body: form, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Metadata upload failed: ${res.status} ${text}`);
  }
  const j = await res.json();
  if (!j.cid) throw new Error("Metadata upload response missing cid");
  return j.cid;
}

interface UploadOpts {
  ownerAddr?: string;
  persistKey?: string; // override session key
  signer?: any; // ethers.Signer
  contractAddress?: string;
  chunkSize?: number;
  concurrency?: number;
  proxyUrl?: string | null;
  token?: string | null; // nft.storage token if proxy not present
  onProgress?: (percent: number, uploadedBytes: number, totalBytes: number) => void;
  autoRegister?: boolean;
  maxRetries?: number;
  
  // NEW: Test hooks for deterministic concurrency testing
  testHooks?: {
    onBeforeChunkUpload?: (chunkIndex: number) => Promise<void>;
  };
}

export async function chunkedUploadFile(file: File, opts: UploadOpts) {
  const {
    ownerAddr: providedOwner,
    persistKey,
    signer = null,
    contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS || "",
    chunkSize = DEFAULT_CHUNK_SIZE,
    concurrency = 3,
    proxyUrl = import.meta.env.VITE_PROXY_URL || null,
    token = import.meta.env.VITE_NFT_STORAGE_TOKEN || null,
    onProgress = null,
    autoRegister = false,
    maxRetries = 3,
    testHooks // Destructure hooks
  } = opts;

  // resolve owner address
  let ownerAddr = providedOwner || "";
  if (!ownerAddr && signer) {
    ownerAddr = await signer.getAddress();
  }
  if (!ownerAddr) throw new Error("ownerAddr required (either pass in opts or ensure signer is provided)");

  if (autoRegister && (!signer || !contractAddress)) {
    throw new Error("autoRegister requires signer and contractAddress");
  }

  const sessionKey = deterministicSessionKey(ownerAddr, file, persistKey);
  const totalSize = file.size;
  const totalChunks = Math.ceil(totalSize / chunkSize);

  // load session
  let state: any = (await idbGet(sessionKey)) || {
    uploadId: sessionKey,
    filename: file.name,
    mimeType: file.type || "application/octet-stream",
    fileSize: totalSize,
    chunkSize,
    totalChunks,
    uploaded: {}, // map index -> { cid, size }
    encryptedAesForOwner: null,
    metadataCid: null
  };

  // AES key (in-memory only)
  let aesCryptoKey: CryptoKey | null = null;
  let aesKeyBase64: string | null = null;

  // Resume: if there's an encryptedAesForOwner stored, decrypt using signature-based method
  if (state.encryptedAesForOwner) {
    if (!signer) throw new Error("Signer required to decrypt AES key for resuming upload");
    try {
      // Use signature-based decryption instead of deprecated eth_decrypt
      const { requestDecryptionFromMetaMask } = await import("../utils/decryption");
      const encryptedObj = typeof state.encryptedAesForOwner === 'string' 
        ? JSON.parse(state.encryptedAesForOwner) 
        : state.encryptedAesForOwner;
      aesKeyBase64 = await requestDecryptionFromMetaMask(encryptedObj, signer, ownerAddr);
      aesCryptoKey = await importKeyFromBase64(aesKeyBase64);
    } catch (err) {
      throw new Error(`Failed to decrypt AES key for resume: ${(err as Error).message}`);
    }
  } else {
    // Fresh session - generate extractable AES key so we can export and encrypt for owner
    const genKey = await generateExtractableAESKey();
    aesCryptoKey = genKey;
    aesKeyBase64 = await exportKeyToBase64(genKey);

    // Derive recipient public key via signature (signature-based derivation)
    if (signer) {
      const { publicKeyBase64 } = await requestEncryptionKeypair(signer, ownerAddr);
      const encObj = encryptForRecipient(publicKeyBase64, aesKeyBase64);
      if (!encObj || typeof encObj !== "object") {
        console.error("encryptForRecipient returned invalid value", encObj);
        throw new Error("Failed to encrypt AES key for owner");
      }
      const encStr = JSON.stringify(encObj);
      if (!encStr || !encStr.length) throw new Error("Encrypted AES key serialization failed");
      state.encryptedAesForOwner = encStr;
      await idbSet(sessionKey, state);
    } else {
      console.warn("No signer available: resumability across sessions disabled");
      await idbSet(sessionKey, state);
    }
  }

  // worker pool
  let nextIndex = 0;
  let uploadedBytes = Object.values(state.uploaded).reduce((s: number, t: any) => s + (t.size || 0), 0);
  const results: Record<number, string> = {};
  for (const k of Object.keys(state.uploaded)) results[Number(k)] = state.uploaded[Number(k)].cid;

  async function processChunk(i: number) {
    if (state.uploaded[i]) return;

    // TEST HOOK: Pause for deterministic concurrency testing
    if (testHooks?.onBeforeChunkUpload) {
      await testHooks.onBeforeChunkUpload(i);
    }

    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, totalSize);
    const slice = file.slice(start, end);
    const arr = await slice.arrayBuffer();

    if (!aesCryptoKey) throw new Error("AES key missing in-memory");
    const { packed } = await encryptChunk(aesCryptoKey, arr, i);

    // upload chunk blob to proxy
    const cid = await uploadChunkWithRetriesClient(packed, { proxyUrl, token, maxRetries });
    
    // refresh current state then set (atomic-ish)
    const curr = (await idbGet(sessionKey)) || state;
    if (curr.uploaded && curr.uploaded[i]) {
      results[i] = curr.uploaded[i].cid;
      return;
    }

    state.uploaded[i] = { cid, size: end - start };
    uploadedBytes += (end - start);
    await idbSet(sessionKey, state);
    results[i] = cid;

    if (onProgress) onProgress(Math.round((uploadedBytes / totalSize) * 100), uploadedBytes, totalSize);
  }

  async function worker() {
    while (true) {
      let i: number | null = null;
      // synchronous section to avoid race
      if (nextIndex >= totalChunks) return;
      i = nextIndex++;
      if (i >= totalChunks) return;
      if (state.uploaded[i]) continue;
      await processChunk(i);
    }
  }

  // start workers
  await Promise.all(new Array(concurrency).fill(0).map(() => worker()));

  // build metadata
  const chunks = [];
  for (let i = 0; i < totalChunks; i++) {
    chunks.push({ index: i, cid: results[i], size: state.uploaded[i].size });
  }
  const metadata = {
    type: "dcs-chunked-file",
    filename: state.filename,
    mimeType: state.mimeType,
    fileSize: state.fileSize,
    chunkSize: state.chunkSize,
    totalChunks,
    chunks,
    uploader: ownerAddr,
    uploadedAt: Math.floor(Date.now() / 1000)
  };

  // upload metadata
  let metadataCid: string;
  if (proxyUrl) {
    metadataCid = await postMetadataToProxy(proxyUrl, metadata);
  } else {
    // fallback: upload to nft.storage via token if provided
    if (!token) throw new Error("No proxyUrl or nft.storage token supplied for metadata upload");
    const blob = new Blob([JSON.stringify(metadata)], { type: "application/json" });
    const res = await fetch("https://api.nft.storage/upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: blob
    });
    if (!res.ok) throw new Error("Metadata upload to nft.storage failed");
    const j = await res.json();
    metadataCid = j.value && j.value.cid ? j.value.cid : j.cid;
  }

  state.metadataCid = metadataCid;
  await idbSet(sessionKey, state);

  // auto-register on-chain if requested
  let txReceipt: any = null;
  if (autoRegister) {
    if (!signer || !contractAddress) throw new Error("autoRegister requires signer+contractAddress");
    if (!state.encryptedAesForOwner) throw new Error("encryptedAesForOwner missing; cannot register on-chain");
    const encStr = state.encryptedAesForOwner;
    const encBytes = new TextEncoder().encode(encStr);
    const contract = new Contract(contractAddress, CONTRACT_ABI, signer);
    const tx = await contract.uploadFile(metadataCid, encBytes);
    txReceipt = await tx.wait(1);
    state.onChainTx = txReceipt.transactionHash;
    state.registeredAt = Math.floor(Date.now() / 1000);
    await idbSet(sessionKey, state);
  }

  // clear in-memory AES
  aesCryptoKey = null;
  aesKeyBase64 = null;

  return { 
    metadataCid, 
    metadata, 
    sessionKey, 
    txReceipt,
    encryptedAesForOwner: state.encryptedAesForOwner // Return encrypted key for immediate use
  };
}

/**
 * Helper: upload chunk blob to proxy or nft.storage token
 */
async function uploadChunkWithRetriesClient(packedBlob: Blob, opts: { proxyUrl?: string | null; token?: string | null; maxRetries?: number }) {
  const { proxyUrl = null, token = null, maxRetries = 3 } = opts;
  if (!proxyUrl && !token) throw new Error("Either proxyUrl or nft.storage token required to upload chunks");

  let lastErr: any = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      if (proxyUrl) {
        const form = new FormData();
        form.append("file", packedBlob, "chunk.bin");
        const res = await fetch(`${proxyUrl.replace(/\/$/, "")}/upload`, { method: "POST", body: form });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(`Proxy upload failed: ${res.status} ${txt}`);
        }
        const j = await res.json();
        if (!j.cid) throw new Error("Proxy response missing cid");
        return j.cid;
      } else {
        // direct to nft.storage (developer mode)
        const res = await fetch("https://api.nft.storage/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: packedBlob
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(`nft.storage upload failed: ${res.status} ${txt}`);
        }
        const j = await res.json();
        const cid = j.value?.cid || j.cid;
        if (!cid) throw new Error("nft.storage response missing cid");
        return cid;
      }
    } catch (err: any) {
      lastErr = err;
      
      // Check for connection refused (server not running)
      if (err?.message?.includes('Failed to fetch') || err?.message?.includes('ERR_CONNECTION_REFUSED') || err?.name === 'TypeError') {
        throw new Error(
          `Cannot connect to server at ${proxyUrl || 'http://localhost:3000'}. ` +
          'Please ensure your Node.js server is running. Start it with: `node server/index.js`'
        )
      }
      
      const shouldRetry = !(err as Error).message.match(/(Unauthorized|401|400|File too large|missing cid)/i);
      if (!shouldRetry) throw err;
      const backoff = 500 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, backoff));
      continue;
    }
  }
  throw lastErr || new Error("Upload failed after retries");
}