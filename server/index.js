import cluster from "cluster";
import os from "os";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import uazapiProxy from "./routes/uazapi-proxy.js";
import webhookReceiver from "./routes/webhook-receiver.js";
import googleCalendar, { pollAllIntegrations } from "./routes/google-calendar.js";
import apiV1 from "./routes/api-v1/index.js";
import apiKeysAdmin from "./routes/api-keys-admin.js";
import billing from "./routes/billing.js";
import aiToggle from "./routes/ai-toggle.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const WORKERS = parseInt(process.env.WEB_CONCURRENCY || String(os.cpus().length), 10);

// ─── Cluster: primary spawns workers, workers run Express ──────

if (cluster.isPrimary) {
  console.log(`[server] Primary ${process.pid} starting ${WORKERS} worker(s)`);

  for (let i = 0; i < WORKERS; i++) cluster.fork();

  cluster.on("exit", (worker, code) => {
    console.log(`[server] Worker ${worker.process.pid} exited (code ${code}), restarting...`);
    cluster.fork();
  });

  // Google Calendar polling runs ONLY in the primary process (avoids duplicates)
  const GCAL_POLL_MS = 2 * 60 * 1000;
  setTimeout(() => pollAllIntegrations(), 30_000);
  setInterval(() => pollAllIntegrations(), GCAL_POLL_MS).unref();
  console.log("[server] Google Calendar polling: every 2 min (primary only)");
} else {
  const app = express();

  // Simple in-memory rate limiter (per-worker — acceptable for basic protection)
  function rateLimit({ windowMs = 60_000, max = 60 } = {}) {
    const hits = new Map();
    setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of hits) {
        if (now - entry.start > windowMs) hits.delete(key);
      }
    }, 5 * 60_000).unref();

    return (req, res, next) => {
      const key = req.ip || req.connection.remoteAddress;
      const now = Date.now();
      let entry = hits.get(key);
      if (!entry || now - entry.start > windowMs) {
        entry = { start: now, count: 0 };
        hits.set(key, entry);
      }
      entry.count++;
      if (entry.count > max) {
        return res.status(429).json({ error: "Too many requests, please try again later" });
      }
      next();
    };
  }

  // Middleware
  app.use(cors({
    origin: process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(",")
      : ["http://localhost:8080", "http://localhost:5173", "http://localhost:3000"],
  }));
  app.use(express.json({ limit: "50mb" }));

  // Security headers (CSP in report-only mode initially)
  app.use((_req, res, next) => {
    const supabaseHost = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
    // blob: + worker-src — FFmpeg.wasm cria web worker de blob URL pra
    // rodar ffmpeg-core single-thread.
    // https://unpkg.com — origem do ffmpeg-core.js/wasm (baixa 1x e cacheia).
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' blob: https://unpkg.com`,
      `worker-src 'self' blob:`,
      `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
      `font-src 'self' https://fonts.gstatic.com`,
      `img-src 'self' data: blob: https://*.supabase.co`,
      `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://unpkg.com`,
      `media-src 'self' blob: https://*.supabase.co`,
      `frame-ancestors 'none'`,
    ].join("; ");
    res.setHeader("Content-Security-Policy-Report-Only", csp);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  // Health check — before rate limiting
  app.get("/healthz", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime(), pid: process.pid, worker: cluster.worker?.id });
  });

  // API routes with rate limiting
  app.use("/api/uazapi", rateLimit({ windowMs: 60_000, max: 60 }), uazapiProxy);
  // Webhook do WhatsApp: limite gordo (20 req/s) porque o gargalo de 120/min
  // (2/s) dropava picos legitimos de clinicas ativas, retornando 429 — uazapi
  // pode ou nao retentar, e mensagens podiam sumir. Webhook ja e protegido
  // por HMAC (WEBHOOK_SECRET) entao rate limit por IP e cinto-e-suspensorios.
  app.use("/api/whatsapp-webhook", rateLimit({ windowMs: 60_000, max: 1200 }), webhookReceiver);
  app.use("/api/gcal", rateLimit({ windowMs: 60_000, max: 60 }), googleCalendar);

  // External API v1 — CORS restrito + rate limit proprio.
  // Auth e via Bearer API key (nao cookie), entao CORS restrito nao bloqueia
  // integracoes legitimas server-to-server (elas nao passam pelo navegador).
  // CORS_ALLOWED_ORIGINS: lista separada por virgula, ex:
  //   "https://app.ventturehealth.com,https://admin.ventturehealth.com"
  const envOrigins = (process.env.CORS_ALLOWED_ORIGINS || process.env.VITE_APP_URL || "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  const allowedOrigins = envOrigins.length ? envOrigins : ["https://app.ventturehealth.com"];
  const apiV1Cors = cors({
    origin: (origin, cb) => {
      // Permitir requests sem Origin (curl, server-to-server) e origens na whitelist
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`Origin ${origin} not allowed`));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });
  app.use("/api/v1", apiV1Cors, rateLimit({ windowMs: 60_000, max: 120 }), apiV1);

  // Admin API for managing API keys (authenticated via Supabase JWT from frontend)
  app.use("/api/admin", rateLimit({ windowMs: 60_000, max: 60 }), apiKeysAdmin);

  // Billing API (Asaas integration for subscriptions)
  app.use("/api/billing", rateLimit({ windowMs: 60_000, max: 30 }), billing);

  // AI toggle (webhook dispatch when AI is toggled on/off for a lead)
  app.use("/api", rateLimit({ windowMs: 60_000, max: 60 }), aiToggle);

  // Serve static SPA from dist/
  const distPath = path.join(__dirname, "..", "dist");
  app.use(express.static(distPath));

  // SPA fallback — all non-API routes serve index.html
  app.get("/{*splat}", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });

  app.listen(PORT, () => {
    console.log(`[server] Worker ${cluster.worker?.id} (pid ${process.pid}) listening on port ${PORT}`);
    console.log(`[server] SPA: ${path.join(__dirname, "..", "dist")}`);
    console.log(`[server] API: /api/uazapi, /api/whatsapp-webhook, /api/gcal, /api/v1, /api/admin, /api/billing`);
    console.log(`[server] SUPABASE_URL: ${(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "NOT SET").substring(0, 40)}...`);
    console.log(`[server] SUPABASE_KEY: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? "SERVICE_ROLE" : (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY) ? "ANON" : "NOT SET"}`);
    console.log(`[server] WEBHOOK_BASE_URL: ${process.env.WEBHOOK_BASE_URL || process.env.VITE_WEBHOOK_BASE_URL || "NOT SET (will use request host)"}`);
  });
}
