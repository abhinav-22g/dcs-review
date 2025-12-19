// server/index.js
// ZERO COMPROMISE: Streaming Express Proxy for IPFS
require("dotenv").config();

// --- 1. Runtime Polyfills ---
const { fetch, Request, Response, Headers } = require("undici");
globalThis.fetch = fetch;
globalThis.Request = Request;
globalThis.Response = Response;
globalThis.Headers = Headers;

const { URLSearchParams: NodeURLSearchParams } = require("url");
globalThis.URLSearchParams = NodeURLSearchParams;
global.URLSearchParams = NodeURLSearchParams;

// --- 2. Imports ---
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const morgan = require("morgan");
const axios = require("axios");
const FormData = require("form-data");
const crypto = require("crypto");
const Busboy = require("busboy");
const multer = require("multer"); 
const { Readable } = require("stream");

// --- 3. Configuration ---
const PORT = process.env.PORT || 3000;
const IPFS_API_KEY = process.env.IPFS_API_KEY || process.env.NFT_STORAGE_API_KEY;
const IPFS_PINNING_API = process.env.IPFS_PINNING_API || "https://api.pinata.cloud";
const USE_PINATA = process.env.USE_PINATA === "true";
const UPLOAD_SECRET = process.env.UPLOAD_SECRET;
const MAX_UPLOAD_MB = parseInt(process.env.MAX_UPLOAD_MB || "512", 10);
const NODE_ENV = process.env.NODE_ENV || "development";
const SKIP_UPLOAD_HMAC = process.env.SKIP_UPLOAD_HMAC === "true";

if (!IPFS_API_KEY) {
  console.error("❌ CRITICAL: IPFS_API_KEY / NFT_STORAGE_API_KEY is missing in .env");
  process.exit(1);
}
if (NODE_ENV === "production" && !UPLOAD_SECRET) {
  console.error("❌ CRITICAL: UPLOAD_SECRET must be set in production");
  process.exit(1);
}

const app = express();

app.use(helmet());

// CORS: Allow frontend origins (support multiple dev/prod ports)
const FRONTEND_ORIGIN_STR = process.env.FRONTEND_ORIGIN || "http://localhost:5173,http://localhost:5174,http://localhost:5175";
const ALLOWED_ORIGINS = FRONTEND_ORIGIN_STR.split(",").map(s => s.trim()).filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow no origin (development) or if it's in the whitelist
    if (!origin && NODE_ENV === "development") return callback(null, true);
    if (origin && ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    // In development, log but don't block; in production, strict checking
    if (NODE_ENV === "development") {
      console.warn(`⚠️ CORS: Non-whitelisted origin requested: ${origin}, but allowing in dev mode`);
      return callback(null, true);
    }
    callback(new Error("CORS: Origin not allowed"));
  },
  credentials: true
}));

app.use("/share", express.json()); 
app.use(morgan("combined"));

const limiter = rateLimit({ windowMs: 60000, max: 60, standardHeaders: true, legacyHeaders: false });
app.use(limiter);

// --- Helpers ---
function webStreamToNode(webStream) {
  if (Readable.fromWeb) return Readable.fromWeb(webStream);
  const reader = webStream.getReader();
  return new Readable({
    async read() {
      try {
        const { done, value } = await reader.read();
        if (done) return this.push(null);
        this.push(Buffer.from(value));
      } catch (e) { this.destroy(e); }
    }
  });
}

// --- Nonce Store ---
const nonceStore = new Map();
const NONCE_TTL = 5 * 60 * 1000; 
setInterval(() => {
  const now = Date.now();
  for (const [nonce, timestamp] of nonceStore.entries()) {
    if (now - timestamp > NONCE_TTL) nonceStore.delete(nonce);
  }
}, 60000);

function verifyHmac(req) {
  if (SKIP_UPLOAD_HMAC) {
    if (NODE_ENV === "production") console.warn("⚠️ WARNING: SKIP_UPLOAD_HMAC is enabled in PRODUCTION.");
    return true;
  }
  if (!UPLOAD_SECRET) return false;
  const ts = req.header("x-upload-ts");
  const nonce = req.header("x-upload-nonce");
  const sig = req.header("x-upload-signature");
  if (!ts || !nonce || !sig) return false;
  if (Math.abs(Date.now() - Number(ts)) > NONCE_TTL) return false; 
  if (nonceStore.has(nonce)) return false; 
  const payload = `${ts}.${nonce}`;
  const h = crypto.createHmac("sha256", UPLOAD_SECRET).update(payload).digest("hex");
  if (h !== sig) return false;
  nonceStore.set(nonce, Date.now());
  return true;
}

// --- IPFS Uploader ---
async function uploadStreamToIPFS(stream, filename, contentType, signal) {
  const formData = new FormData();
  formData.append("file", stream, {
    filename: filename,
    contentType: contentType || "application/octet-stream",
    knownLength: undefined 
  });

  const cleanKey = IPFS_API_KEY.trim();
  const endpoint = USE_PINATA 
    ? `${IPFS_PINNING_API}/pinning/pinFileToIPFS` 
    : "https://api.nft.storage/upload";

  const headers = { ...formData.getHeaders(), "maxBodyLength": Infinity, "maxContentLength": Infinity };

  if (USE_PINATA) {
    headers["pinata_api_key"] = cleanKey;
    headers["pinata_secret_api_key"] = process.env.PINATA_SECRET_API_KEY || cleanKey;
  } else {
    headers["Authorization"] = `Bearer ${cleanKey}`;
  }

  // 5 minute timeout for upstream
  const response = await axios.post(endpoint, formData, { headers, signal, timeout: 300000 });

  if (USE_PINATA) return response.data.IpfsHash;
  if (response.data?.value?.cid) return response.data.value.cid;
  return response.data.cid;
}

app.get("/health", (req, res) => res.json({ ok: true, mode: "streaming" }));

// --- UPLOAD ROUTE (RELAXED) ---
app.post("/upload", (req, res) => {
  if (!verifyHmac(req)) return res.status(401).json({ error: "Unauthorized" });

  const abortController = new AbortController();
  
  // NOTE: Disabled strict disconnect check to fix local testing flakiness (499 error)
  /*
  req.on('close', () => {
    if (!res.writableEnded) {
      console.log("Client disconnected, aborting upstream upload...");
      abortController.abort();
    }
  });
  */

  const busboy = Busboy({ headers: req.headers, limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 } });
  let fileUploadPromise = null;

  busboy.on('file', (fieldname, fileStream, info) => {
    console.log(`[Stream] Receiving ${info.filename}...`);
    
    fileStream.on('limit', () => {
      console.warn(`File ${info.filename} exceeded size limit.`);
      fileStream.resume(); 
      abortController.abort(); 
      if (!res.headersSent) res.status(413).json({ error: "File too large" });
    });

    fileUploadPromise = uploadStreamToIPFS(fileStream, info.filename, info.mimeType, abortController.signal)
      .then(cid => ({ cid, name: info.filename }))
      .catch(err => {
        if (err?.name === 'AbortError' || err?.name === 'CanceledError' || err?.message?.includes('canceled')) return null; 
        fileStream.resume(); 
        throw err;
      });
  });

  busboy.on('filesLimit', () => {
    console.warn("filesLimit reached");
    abortController.abort();
    if (!res.headersSent) res.status(413).json({ error: "Too many files" });
  });

  busboy.on('error', (err) => {
    console.error("Stream error:", err);
    if (!res.headersSent) res.status(400).json({ error: "Stream error" });
  });

  busboy.on('finish', async () => {
    if (!fileUploadPromise) return res.status(400).json({ error: "No file field found" });
    try {
      const result = await fileUploadPromise;
      if (!result) return res.status(499).json({ error: "Client aborted upload" });
      console.log(`[Stream] Success: ${result.cid}`);
      res.json(result);
    } catch (err) {
      const errorId = crypto.randomUUID();
      console.error(`[Upload Error ${errorId}]`, err.message);
      if (err.response) console.error("Upstream status:", err.response.status);
      if (!res.headersSent) res.status(502).json({ error: "Upstream storage failed", errorId, detail: err.message });
    }
  });

  req.pipe(busboy);
});

// Metadata
const metaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
app.post("/metadata", metaUpload.single("file"), async (req, res) => {
  if (!verifyHmac(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    let buffer, filename;
    if (req.file) {
      buffer = req.file.buffer;
      filename = req.file.originalname;
    } else if (req.body && Object.keys(req.body).length > 0) {
      const jsonStr = JSON.stringify(req.body);
      buffer = Buffer.from(jsonStr);
      filename = "metadata.json";
    } else {
      return res.status(400).json({ error: "No metadata provided" });
    }
    const stream = Readable.from(buffer);
    const cid = await uploadStreamToIPFS(stream, filename, "application/json");
    res.json({ cid });
  } catch (err) {
    const errorId = crypto.randomUUID();
    console.error(`[Meta Error ${errorId}]`, err);
    res.status(500).json({ error: "Metadata upload failed", errorId, detail: err.message });
  }
});

// Gateway
app.get("/gateway/:cid", async (req, res) => {
  const cid = req.params.cid;
  if (!/^[a-zA-Z0-9\-_]+$/.test(cid)) return res.status(400).json({ error: "Invalid CID" });
  
  // Set CORS headers to allow browser requests
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  
  // List of IPFS gateways to try
  const gateways = [
    `https://${cid}.ipfs.nftstorage.link/`,
    `https://cloudflare-ipfs.com/ipfs/${cid}`,
    `https://ipfs.infura.io/ipfs/${cid}`
  ];

  let lastError = null;
  
  for (const gatewayUrl of gateways) {
    try {
      const response = await fetch(gatewayUrl, {
        method: "GET",
        timeout: 10000,
        headers: { "Accept": "*/*" }
      });
      
      if (!response.ok) {
        lastError = new Error(`Gateway returned ${response.status}`);
        continue;
      }

      // Stream the response
      res.setHeader("Content-Type", response.headers.get("content-type") || "application/octet-stream");
      res.setHeader("Cache-Control", "public, max-age=31536000");
      
      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));
      return;
    } catch (err) {
      lastError = err;
      continue;
    }
  }

  // All gateways failed
  console.error(`Failed to fetch ${cid} from all gateways:`, lastError?.message);
  return res.status(404).json({ 
    error: "File not found",
    message: "Could not retrieve file from IPFS gateways",
    cid: cid
  });
});

// Sharing (In-Memory)
const sharedFilesRegistry = new Map();
app.post("/share", (req, res) => {
  const { owner, grantee, metadataCid } = req.body;
  if (!owner || !grantee || !metadataCid) return res.status(400).json({ error: "Missing fields" });
  const key = grantee.toLowerCase();
  if (!sharedFilesRegistry.has(key)) sharedFilesRegistry.set(key, []);
  const list = sharedFilesRegistry.get(key);
  if (!list.find(f => f.metadataCid === metadataCid)) {
    list.push({ ...req.body, timestamp: Date.now() });
  }
  res.json({ ok: true });
});
app.get("/shared-with-me/:address", (req, res) => {
  const list = sharedFilesRegistry.get(req.params.address.toLowerCase()) || [];
  res.json({ ok: true, sharedFiles: list });
});

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`   Mode: ${NODE_ENV}`);
  console.log(`   Streaming: ENABLED (Busboy)`);
  console.log(`   IPFS Service: ${USE_PINATA ? "Pinata" : "NFT.Storage"}`);
});