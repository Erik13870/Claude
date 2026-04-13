/* ElevenLabs Agent Manager — Frontend */

const state = {
  configured: false,
  agents: [],
  voices: [],
  numbers: [],
  conversations: [],
  editingAgentId: null,
  activeTab: "agents",
};

/* ---------- API helper ---------- */
async function api(path, opts = {}) {
  const r = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data?.detail || data?.error || data?.message || `Erreur ${r.status}`;
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return data;
}

/* ---------- Utils ---------- */
function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function fmtDate(ts) {
  if (!ts) return "—";
  const d = new Date(typeof ts === "number" && ts < 1e12 ? ts * 1000 : ts);
  return d.toLocaleString("fr-FR");
}
let toastTimer;
function toast(msg, isError = false) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.toggle("error", isError);
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 3200);
}
function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

/* ---------- Tabs ---------- */
function bindTabs() {
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((x) => x.classList.add("hidden"));
      t.classList.add("active");
      const name = t.dataset.tab;
      state.activeTab = name;
      document.getElementById(`tab-${name}`).classList.remove("hidden");
      loadTab(name);
    });
  });
}

async function loadTab(name) {
  if (!state.configured) return;
  try {
    if (name === "agents") await loadAgents();
    if (name === "voices") await loadVoices();
    if (name === "numbers") await loadNumbers();
    if (name === "conversations") await loadConversations();
    if (name === "calls") {
      await Promise.all([loadAgents(), loadNumbers(), loadVoices()]);
      renderCallForm();
    }
  } catch (e) { toast(e.message, true); }
}

/* ---------- Status ---------- */
async function refreshStatus() {
  try {
    const s = await api("/api/status");
    state.configured = s.configured;
    const pill = document.getElementById("status-pill");
    if (s.configured) {
      pill.textContent = `Connecté (${s.source === "env" ? "env" : "clé locale"})`;
      pill.className = "pill ok";
    } else {
      pill.textContent = "Non configuré";
      pill.className = "pill ko";
    }
    if (!s.configured) openModal("modal-settings");
    else loadTab(state.activeTab);
  } catch (e) { toast(e.message, true); }
}

/* ---------- Agents ---------- */
function extractList(data, keys = ["agents", "items", "data", "voices", "conversations", "phone_numbers"]) {
  if (Array.isArray(data)) return data;
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  return [];
}

async function loadAgents() {
  const data = await api("/api/agents");
  state.agents = extractList(data);
  renderAgents();
}

function renderAgents() {
  const q = (document.getElementById("search-agents").value || "").toLowerCase();
  const grid = document.getElementById("agents-grid");
  const empty = document.getElementById("agents-empty");
  const filtered = state.agents.filter((a) => {
    const hay = [a.name, a.agent_id, a.description].join(" ").toLowerCase();
    return !q || hay.includes(q);
  });
  if (filtered.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");
  grid.innerHTML = filtered.map(agentCard).join("");
  grid.querySelectorAll("[data-action]").forEach((b) => {
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = b.dataset.id, action = b.dataset.action;
      if (action === "edit") editAgent(id);
      if (action === "delete") deleteAgent(id);
      if (action === "copy-id") { navigator.clipboard.writeText(id); toast("ID copié"); }
    });
  });
}

function agentCard(a) {
  const id = a.agent_id || a.id;
  return `
    <article class="card">
      <div>
        <h3>${esc(a.name || "Sans nom")}</h3>
        <div class="muted" style="font-size:12px;margin-top:2px">${esc(id)}</div>
      </div>
      <div class="muted" style="font-size:13px">
        ${esc(a.description || a.conversation_config?.agent?.prompt?.prompt?.slice(0, 120) || "—")}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${a.conversation_config?.agent?.language ? `<span class="pill tag">${esc(a.conversation_config.agent.language)}</span>` : ""}
        ${a.conversation_config?.tts?.voice_id ? `<span class="pill">voix</span>` : ""}
      </div>
      <div class="card-actions">
        <button class="btn" data-action="edit" data-id="${esc(id)}">Éditer</button>
        <button class="btn" data-action="copy-id" data-id="${esc(id)}">Copier l'ID</button>
        <button class="btn btn-danger" data-action="delete" data-id="${esc(id)}" style="margin-left:auto">Supprimer</button>
      </div>
    </article>
  `;
}

function newAgent() {
  state.editingAgentId = null;
  const f = document.getElementById("agent-form");
  f.reset();
  document.getElementById("agent-modal-title").textContent = "Nouvel agent";
  populateVoiceSelect(f.voice_id);
  openModal("modal-agent");
}

async function editAgent(id) {
  try {
    const a = await api(`/api/agents/${encodeURIComponent(id)}`);
    state.editingAgentId = id;
    const f = document.getElementById("agent-form");
    f.reset();
    document.getElementById("agent-modal-title").textContent = "Éditer l'agent";
    f.name.value = a.name || "";
    const cfg = a.conversation_config || {};
    f.prompt.value = cfg.agent?.prompt?.prompt || "";
    f.first_message.value = cfg.agent?.first_message || "";
    f.language.value = cfg.agent?.language || "fr";
    f.llm.value = cfg.agent?.prompt?.llm || "gpt-4o-mini";
    f.temperature.value = cfg.agent?.prompt?.temperature ?? 0.5;
    await populateVoiceSelect(f.voice_id, cfg.tts?.voice_id);
    openModal("modal-agent");
  } catch (e) { toast(e.message, true); }
}

async function populateVoiceSelect(select, currentId) {
  if (state.voices.length === 0) {
    try { const d = await api("/api/voices"); state.voices = extractList(d); } catch {}
  }
  select.innerHTML = state.voices
    .map((v) => `<option value="${esc(v.voice_id)}" ${v.voice_id === currentId ? "selected" : ""}>${esc(v.name)}</option>`)
    .join("") || `<option value="">(aucune voix chargée)</option>`;
}

async function submitAgentForm(e) {
  e.preventDefault();
  const f = e.target;
  const payload = {
    name: f.name.value.trim(),
    conversation_config: {
      agent: {
        first_message: f.first_message.value,
        language: f.language.value,
        prompt: {
          prompt: f.prompt.value,
          llm: f.llm.value,
          temperature: parseFloat(f.temperature.value) || 0,
        },
      },
      tts: { voice_id: f.voice_id.value },
    },
  };
  try {
    if (state.editingAgentId) {
      await api(`/api/agents/${encodeURIComponent(state.editingAgentId)}`, { method: "PATCH", body: payload });
      toast("Agent mis à jour");
    } else {
      await api("/api/agents", { method: "POST", body: payload });
      toast("Agent créé");
    }
    closeModal("modal-agent");
    await loadAgents();
  } catch (err) { toast(err.message, true); }
}

async function deleteAgent(id) {
  if (!confirm("Supprimer cet agent définitivement ?")) return;
  try {
    await api(`/api/agents/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast("Agent supprimé");
    await loadAgents();
  } catch (e) { toast(e.message, true); }
}

/* ---------- Voix ---------- */
async function loadVoices() {
  const d = await api("/api/voices");
  state.voices = extractList(d);
  renderVoices();
}
function renderVoices() {
  const q = (document.getElementById("search-voices").value || "").toLowerCase();
  const grid = document.getElementById("voices-grid");
  const filtered = state.voices.filter((v) =>
    !q || [v.name, v.voice_id, v.category, v.description].join(" ").toLowerCase().includes(q)
  );
  grid.innerHTML = filtered.map((v) => `
    <article class="card">
      <h3>${esc(v.name)}</h3>
      <div class="muted" style="font-size:12px">${esc(v.voice_id)}</div>
      <div class="muted">${esc(v.category || "")}  ${esc(v.labels?.language || v.labels?.accent || "")}</div>
      ${v.preview_url ? `<audio controls preload="none" src="${esc(v.preview_url)}" style="width:100%"></audio>` : ""}
      <div class="card-actions">
        <button class="btn" onclick="navigator.clipboard.writeText('${esc(v.voice_id)}');window.toast&&toast('ID voix copié')">Copier l'ID</button>
      </div>
    </article>
  `).join("") || `<div class="empty"><h2>Aucune voix</h2></div>`;
}

/* ---------- Numéros ---------- */
async function loadNumbers() {
  const d = await api("/api/phone-numbers");
  state.numbers = extractList(d);
  renderNumbers();
}
function renderNumbers() {
  const root = document.getElementById("numbers-list");
  if (state.numbers.length === 0) {
    root.innerHTML = `<div class="empty"><h2>Aucun numéro</h2><p>Importez un numéro Twilio depuis votre dashboard ElevenLabs.</p></div>`;
    return;
  }
  root.innerHTML = state.numbers.map((n) => `
    <div class="list-item">
      <div>
        <div><strong>${esc(n.phone_number || n.number || "—")}</strong></div>
        <div class="meta">${esc(n.label || "")} · ${esc(n.provider || "twilio")} · ID ${esc(n.phone_number_id || n.id || "")}</div>
      </div>
      <div>
        ${n.assigned_agent ? `<span class="pill ok">Assigné : ${esc(n.assigned_agent.agent_name || n.assigned_agent.agent_id)}</span>` : `<span class="pill">Non assigné</span>`}
      </div>
    </div>
  `).join("");
}

/* ---------- Appels sortants ---------- */
function renderCallForm() {
  const f = document.getElementById("call-form");
  f.agent_id.innerHTML = state.agents.map((a) => {
    const id = a.agent_id || a.id;
    return `<option value="${esc(id)}">${esc(a.name || id)}</option>`;
  }).join("") || `<option value="">(aucun agent)</option>`;
  f.agent_phone_number_id.innerHTML = state.numbers.map((n) => {
    const id = n.phone_number_id || n.id;
    return `<option value="${esc(id)}">${esc(n.phone_number || n.number)} — ${esc(n.label || "")}</option>`;
  }).join("") || `<option value="">(aucun numéro)</option>`;
}

async function submitCallForm(e) {
  e.preventDefault();
  const f = e.target;
  const out = document.getElementById("call-result");
  out.classList.add("hidden");
  try {
    const data = await api("/api/calls/outbound", {
      method: "POST",
      body: {
        agent_id: f.agent_id.value,
        agent_phone_number_id: f.agent_phone_number_id.value,
        to_number: f.to_number.value,
      },
    });
    out.textContent = JSON.stringify(data, null, 2);
    out.classList.remove("hidden");
    toast("Appel déclenché");
  } catch (err) {
    out.textContent = "Erreur : " + err.message;
    out.classList.remove("hidden");
    toast(err.message, true);
  }
}

/* ---------- Conversations ---------- */
async function loadConversations() {
  const d = await api("/api/conversations?page_size=30");
  state.conversations = extractList(d);
  renderConversations();
}
function renderConversations() {
  const root = document.getElementById("convs-list");
  if (state.conversations.length === 0) {
    root.innerHTML = `<div class="empty"><h2>Aucune conversation</h2></div>`;
    return;
  }
  root.innerHTML = state.conversations.map((c) => `
    <div class="list-item" data-conv="${esc(c.conversation_id)}">
      <div>
        <div><strong>${esc(c.agent_name || c.agent_id || "Agent")}</strong></div>
        <div class="meta">
          ${esc(c.conversation_id)} · ${fmtDate(c.start_time_unix_secs || c.created_at)}
          · ${esc(c.call_duration_secs ? c.call_duration_secs + "s" : "")}
          · <span class="pill ${c.status === "done" ? "ok" : ""}">${esc(c.status || c.call_successful || "")}</span>
        </div>
      </div>
      <button class="btn">Voir</button>
    </div>
  `).join("");
  root.querySelectorAll("[data-conv]").forEach((el) => {
    el.addEventListener("click", () => showConversation(el.dataset.conv));
  });
}

async function showConversation(id) {
  try {
    const c = await api(`/api/conversations/${encodeURIComponent(id)}`);
    const root = document.getElementById("conv-detail");
    const transcript = Array.isArray(c.transcript) ? c.transcript : [];
    root.innerHTML = `
      <div class="muted" style="margin-bottom:14px">
        ID ${esc(c.conversation_id)} · Agent ${esc(c.agent_id)} ·
        Durée ${esc(c.metadata?.call_duration_secs || "")}s ·
        Début ${fmtDate(c.metadata?.start_time_unix_secs)}
      </div>
      ${transcript.length === 0 ? `<div class="muted">Pas de transcript disponible.</div>` : ""}
      ${transcript.map((m) => `
        <div class="msg ${m.role === "user" ? "user" : "agent"}">
          <strong>${esc(m.role || "")}</strong><br>${esc(m.message || m.text || "")}
        </div>
      `).join("")}
    `;
    openModal("modal-conv");
  } catch (e) { toast(e.message, true); }
}

/* ---------- Settings ---------- */
async function submitSettings(e) {
  e.preventDefault();
  const apiKey = e.target.apiKey.value.trim();
  try {
    await api("/api/settings", { method: "POST", body: { apiKey } });
    toast("Clé enregistrée");
    closeModal("modal-settings");
    e.target.reset();
    await refreshStatus();
  } catch (err) { toast(err.message, true); }
}
async function clearApiKey() {
  if (!confirm("Supprimer la clé API locale ?")) return;
  await api("/api/settings", { method: "DELETE" });
  toast("Clé supprimée");
  await refreshStatus();
}

/* ---------- Init ---------- */
function bind() {
  bindTabs();
  document.getElementById("btn-settings").addEventListener("click", () => openModal("modal-settings"));
  document.getElementById("btn-refresh").addEventListener("click", () => loadTab(state.activeTab));
  document.getElementById("btn-new-agent").addEventListener("click", newAgent);
  document.getElementById("agent-form").addEventListener("submit", submitAgentForm);
  document.getElementById("settings-form").addEventListener("submit", submitSettings);
  document.getElementById("btn-clear-key").addEventListener("click", clearApiKey);
  document.getElementById("call-form").addEventListener("submit", submitCallForm);
  document.getElementById("search-agents").addEventListener("input", renderAgents);
  document.getElementById("search-voices").addEventListener("input", renderVoices);
  document.getElementById("btn-reload-convs").addEventListener("click", loadConversations);

  document.querySelectorAll("[data-close]").forEach((b) => {
    b.addEventListener("click", () => b.closest(".modal").classList.add("hidden"));
  });
  document.querySelectorAll(".modal").forEach((m) => {
    m.addEventListener("click", (e) => { if (e.target === m) m.classList.add("hidden"); });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll(".modal").forEach((m) => m.classList.add("hidden"));
  });
}

window.toast = toast;
bind();
refreshStatus();
