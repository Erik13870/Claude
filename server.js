/**
 * ElevenLabs Agent Manager — serveur Express
 *
 * Rôle : proxy sécurisé vers l'API ElevenLabs Conversational AI.
 * La clé xi-api-key n'est jamais exposée au frontend.
 *
 * Config :
 *   - via variable d'environnement ELEVENLABS_API_KEY
 *   - ou via l'UI (enregistrée localement dans ./.data/config.json)
 */

import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, ".data");
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
const ELEVENLABS_BASE = "https://api.elevenlabs.io";

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

/* ---------- Config persistée ---------- */
function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}
function writeConfig(cfg) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}
function getApiKey() {
  return process.env.ELEVENLABS_API_KEY || readConfig().apiKey || null;
}

/* ---------- Helper fetch ElevenLabs ---------- */
async function callEleven(req, res, urlPath, { method = "GET", body } = {}) {
  const key = getApiKey();
  if (!key) {
    return res.status(400).json({
      error: "Clé API ElevenLabs non configurée. Renseignez-la dans les réglages.",
    });
  }
  try {
    const r = await fetch(`${ELEVENLABS_BASE}${urlPath}`, {
      method,
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    const data = text ? safeJson(text) : null;
    res.status(r.status).json(data ?? { raw: text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
function safeJson(s) {
  try { return JSON.parse(s); } catch { return { raw: s }; }
}

/* ---------- Routes Config ---------- */
app.get("/api/status", (req, res) => {
  res.json({
    configured: !!getApiKey(),
    source: process.env.ELEVENLABS_API_KEY ? "env" : readConfig().apiKey ? "file" : null,
  });
});

app.post("/api/settings", (req, res) => {
  const { apiKey } = req.body || {};
  if (!apiKey || typeof apiKey !== "string") {
    return res.status(400).json({ error: "apiKey requis" });
  }
  const cfg = readConfig();
  cfg.apiKey = apiKey.trim();
  writeConfig(cfg);
  res.json({ ok: true });
});

app.delete("/api/settings", (req, res) => {
  const cfg = readConfig();
  delete cfg.apiKey;
  writeConfig(cfg);
  res.json({ ok: true });
});

/* ---------- Routes Agents ---------- */
app.get("/api/agents", (req, res) =>
  callEleven(req, res, "/v1/convai/agents")
);
app.post("/api/agents", (req, res) =>
  callEleven(req, res, "/v1/convai/agents/create", { method: "POST", body: req.body })
);
app.get("/api/agents/:id", (req, res) =>
  callEleven(req, res, `/v1/convai/agents/${encodeURIComponent(req.params.id)}`)
);
app.patch("/api/agents/:id", (req, res) =>
  callEleven(req, res, `/v1/convai/agents/${encodeURIComponent(req.params.id)}`, {
    method: "PATCH",
    body: req.body,
  })
);
app.delete("/api/agents/:id", (req, res) =>
  callEleven(req, res, `/v1/convai/agents/${encodeURIComponent(req.params.id)}`, {
    method: "DELETE",
  })
);

/* ---------- Routes Voix ---------- */
app.get("/api/voices", (req, res) =>
  callEleven(req, res, "/v1/voices")
);

/* ---------- Routes Numéros de téléphone ---------- */
app.get("/api/phone-numbers", (req, res) =>
  callEleven(req, res, "/v1/convai/phone-numbers")
);

/* ---------- Appels sortants Twilio ---------- */
app.post("/api/calls/outbound", (req, res) => {
  const { agent_id, agent_phone_number_id, to_number } = req.body || {};
  if (!agent_id || !agent_phone_number_id || !to_number) {
    return res.status(400).json({
      error: "agent_id, agent_phone_number_id et to_number sont requis",
    });
  }
  callEleven(req, res, "/v1/convai/twilio/outbound-call", {
    method: "POST",
    body: { agent_id, agent_phone_number_id, to_number },
  });
});

/* ---------- Conversations (historique des appels) ---------- */
app.get("/api/conversations", (req, res) => {
  const qs = new URLSearchParams(req.query).toString();
  callEleven(req, res, `/v1/convai/conversations${qs ? "?" + qs : ""}`);
});
app.get("/api/conversations/:id", (req, res) =>
  callEleven(req, res, `/v1/convai/conversations/${encodeURIComponent(req.params.id)}`)
);

/* ---------- Proxy générique (échappatoire) ---------- */
app.all("/api/proxy/*", (req, res) => {
  const tail = req.params[0];
  callEleven(req, res, `/${tail}`, {
    method: req.method,
    body: ["GET", "HEAD"].includes(req.method) ? undefined : req.body,
  });
});

/* ---------- Fallback SPA ---------- */
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ElevenLabs Agent Manager lancé sur http://localhost:${PORT}`);
  if (!getApiKey()) {
    console.log("⚠️  Clé API non configurée. Ouvrez l'UI → Réglages.");
  }
});
