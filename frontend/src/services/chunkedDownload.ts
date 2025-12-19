// src/services/chunkedDownload.ts
// Uses gatewayService for robust fetches, decrypts chunk-by-chunk and streams to File System API if available.

import { importKeyFromBase64, decryptChunk } from "./cryptoService";
import { fetchFromGatewayWithFallback } from "./gatewayservices";

export interface DownloadOpts {
  onProgress?: (percent: number, downloadedBytes?: number, totalBytes?: number) => void;
  proxyUrl?: string | null;
  timeoutMs?: number;
  maxRetries?: number;
  concurrency?: number;
}

export async function chunkedDownloadFile(metadataCid: string, aesKeyBase64: string, opts: DownloadOpts = {}) {
  const {
    onProgress,
    proxyUrl = import.meta.env.VITE_PROXY_URL || null,
    timeoutMs = 120_000,
    concurrency = 4
  } = opts;

  if (!metadataCid) throw new Error("metadataCid required");
  if (!aesKeyBase64) throw new Error("AES key base64 required (from eth_decrypt)");

  // 1) fetch metadata (small JSON)
  const metaRes = await fetchFromGatewayWithFallback(metadataCid, {
    proxyUrl,
    timeoutMs,
    maxRetries: 3,
    acceptJson: true
  });

  let metaText: string | undefined;
  if (metaRes.text != null) {
    metaText = metaRes.text;
  } else if (metaRes.blob) {
    metaText = await metaRes.blob.text();
  } else if (metaRes.arrayBuffer) {
    try {
      metaText = new TextDecoder().decode(metaRes.arrayBuffer);
    } catch {
      metaText = undefined;
    }
  }

  if (!metaText) throw new Error("Failed to fetch metadata");

  let metadata: any;
  try {
    metadata = JSON.parse(metaText);
  } catch {
    throw new Error("Invalid metadata JSON");
  }
  if (metadata.type !== "dcs-chunked-file") throw new Error("Not a chunked file metadata");

  const { filename, mimeType, fileSize, chunks } = metadata;
  if (!Array.isArray(chunks) || chunks.length === 0) throw new Error("No chunks in metadata");

  const aesKey = await importKeyFromBase64(aesKeyBase64);

  // If FS API available, write to file directly
  let useFs = false;
  let writable: any = null;
  if ("showSaveFilePicker" in window) {
    try {
      const fileHandle = await (window as any).showSaveFilePicker({
        suggestedName: filename || `file_${metadataCid}`,
        types: [
          {
            description: mimeType || "File",
            accept: { [mimeType || "application/octet-stream"]: [".bin"] }
          }
        ]
      });
      writable = await fileHandle.createWritable();
      useFs = true;
    } catch {
      useFs = false;
    }
  }

  const totalChunks: number = chunks.length;
  let downloadedBytes = 0;
  const parts: Blob[] = [];

  // buffer for out-of-order downloaded chunks
  const chunkBuffers: Array<ArrayBuffer | null> = new Array(totalChunks).fill(null);
  let nextChunkToWrite = 0;
  let flushing = false;

  async function flushReadyChunks() {
    if (flushing) return;
    flushing = true;
    try {
      while (nextChunkToWrite < totalChunks && chunkBuffers[nextChunkToWrite]) {
        const buf = chunkBuffers[nextChunkToWrite] as ArrayBuffer;
        chunkBuffers[nextChunkToWrite] = null;

        if (useFs && writable) {
          await writable.write(new Uint8Array(buf));
        } else {
          parts.push(new Blob([buf], { type: mimeType || "application/octet-stream" }));
        }

        nextChunkToWrite++;
      }
    } finally {
      flushing = false;
    }
  }

  async function processChunk(index: number) {
    const cid = chunks[index].cid;
    const res = await fetchFromGatewayWithFallback(cid, { proxyUrl, timeoutMs, maxRetries: 3 });

    let arr: ArrayBuffer | undefined;
    if (res.arrayBuffer) {
      arr = res.arrayBuffer;
    } else if (res.blob) {
      arr = await res.blob.arrayBuffer();
    } else {
      throw new Error(`Failed to fetch chunk ${index} from gateway`);
    }

    let plain: ArrayBuffer;
    try {
      plain = await decryptChunk(aesKey, arr, index);
    } catch (err) {
      throw new Error(`Decryption failed for chunk ${index}: ${(err as Error).message}`);
    }

    downloadedBytes += plain.byteLength;
    if (onProgress && fileSize) {
      onProgress(Math.round((downloadedBytes / fileSize) * 100), downloadedBytes, fileSize);
    }

    chunkBuffers[index] = plain;
    await flushReadyChunks();
  }

  let nextIndex = 0;

  async function worker() {
    while (true) {
      const current = nextIndex++;
      if (current >= totalChunks) return;
      await processChunk(current);
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, totalChunks));
  await Promise.all(new Array(workerCount).fill(0).map(() => worker()));

  if (useFs && writable) {
    await writable.close();
    return { success: true, filename: filename || `file_${metadataCid}` };
  } else {
    const finalBlob = new Blob(parts, { type: mimeType || "application/octet-stream" });
    const url = URL.createObjectURL(finalBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `file_${metadataCid}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return { success: true, filename: filename || `file_${metadataCid}` };
  }
}
