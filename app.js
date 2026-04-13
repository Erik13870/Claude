/* Gestionnaire d'Agents IA - Application locale (localStorage) */

const STORAGE_KEY = "ai-agents-manager:v1";

const state = {
  agents: [],
  editingId: null,
  filters: { search: "", status: "", model: "", sort: "updated-desc" },
};

/* ---------- Persistance ---------- */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.agents = raw ? JSON.parse(raw) : seedAgents();
    if (!raw) save();
  } catch {
    state.agents = [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.agents));
}

function seedAgents() {
  const now = Date.now();
  return [
    {
      id: uid(),
      name: "Assistant Support Client",
      description: "Répond aux questions des utilisateurs et escalade si besoin.",
      model: "claude-sonnet-4-6",
      status: "active",
      systemPrompt: "Tu es un agent de support client bienveillant, clair et précis.",
      tags: ["support", "client"],
      temperature: 0.4,
      maxTokens: 2048,
      tools: ["search", "files"],
      createdAt: now - 86400000 * 5,
      updatedAt: now - 86400000 * 2,
    },
    {
      id: uid(),
      name: "Rédacteur Marketing",
      description: "Produit des articles et posts à destination LinkedIn.",
      model: "claude-opus-4-6",
      status: "draft",
      systemPrompt: "Tu es un rédacteur marketing spécialisé B2B SaaS.",
      tags: ["marketing", "rédaction"],
      temperature: 0.8,
      maxTokens: 4096,
      tools: [],
      createdAt: now - 86400000 * 10,
      updatedAt: now - 86400000 * 10,
    },
  ];
}

function uid() {
  return "a_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/* ---------- Rendu ---------- */
function render() {
  renderStats();
  renderModelFilter();
  const list = filteredAgents();
  const grid = document.getElementById("grid");
  const empty = document.getElementById("empty");

  if (list.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");
  grid.innerHTML = list.map(cardHTML).join("");

  grid.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "edit") openModal(id);
      if (action === "delete") deleteAgent(id);
      if (action === "clone") cloneAgent(id);
      if (action === "toggle") toggleStatus(id);
    });
  });
}

function renderStats() {
  const total = state.agents.length;
  const active = state.agents.filter((a) => a.status === "active").length;
  const paused = state.agents.filter((a) => a.status === "paused").length;
  const draft = state.agents.filter((a) => a.status === "draft").length;
  const models = new Set(state.agents.map((a) => a.model)).size;

  document.getElementById("stats").innerHTML = `
    <div class="stat"><div class="label">Agents</div><div class="value">${total}</div></div>
    <div class="stat"><div class="label">Actifs</div><div class="value" style="color:var(--success)">${active}</div></div>
    <div class="stat"><div class="label">En pause</div><div class="value" style="color:var(--warning)">${paused}</div></div>
    <div class="stat"><div class="label">Brouillons</div><div class="value" style="color:var(--muted)">${draft}</div></div>
    <div class="stat"><div class="label">Modèles utilisés</div><div class="value">${models}</div></div>
  `;
}

function renderModelFilter() {
  const select = document.getElementById("filter-model");
  const current = select.value;
  const models = [...new Set(state.agents.map((a) => a.model))].sort();
  select.innerHTML =
    `<option value="">Tous les modèles</option>` +
    models.map((m) => `<option value="${escape(m)}" ${m === current ? "selected" : ""}>${escape(m)}</option>`).join("");
}

function cardHTML(a) {
  const tags = (a.tags || [])
    .map((t) => `<span class="pill tag">#${escape(t)}</span>`)
    .join("");
  const toggleLabel =
    a.status === "active" ? "Mettre en pause" : a.status === "paused" ? "Activer" : "Activer";
  return `
    <article class="card">
      <div class="card-head">
        <h3>${escape(a.name)}</h3>
        <span class="status ${a.status}">${statusLabel(a.status)}</span>
      </div>
      <div class="desc">${escape(a.description || "—")}</div>
      <div class="meta">
        <span class="pill model">${escape(a.model)}</span>
        <span class="pill">T° ${a.temperature ?? "-"}</span>
        <span class="pill">${a.maxTokens ?? "-"} tk</span>
        ${tags}
      </div>
      <div class="meta" style="color:var(--muted);font-size:11px">
        Mis à jour ${formatDate(a.updatedAt)}
      </div>
      <div class="card-actions">
        <button class="btn" data-action="edit" data-id="${a.id}">Éditer</button>
        <button class="btn" data-action="clone" data-id="${a.id}">Dupliquer</button>
        <button class="btn" data-action="toggle" data-id="${a.id}">${toggleLabel}</button>
        <button class="btn btn-danger" data-action="delete" data-id="${a.id}" style="margin-left:auto">Supprimer</button>
      </div>
    </article>
  `;
}

function statusLabel(s) {
  return s === "active" ? "Actif" : s === "paused" ? "En pause" : "Brouillon";
}

function formatDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function escape(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ---------- Filtrage ---------- */
function filteredAgents() {
  const { search, status, model, sort } = state.filters;
  let list = state.agents.filter((a) => {
    if (status && a.status !== status) return false;
    if (model && a.model !== model) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = [a.name, a.description, a.systemPrompt, (a.tags || []).join(" ")]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    switch (sort) {
      case "name-asc": return a.name.localeCompare(b.name);
      case "name-desc": return b.name.localeCompare(a.name);
      case "updated-asc": return (a.updatedAt || 0) - (b.updatedAt || 0);
      default: return (b.updatedAt || 0) - (a.updatedAt || 0);
    }
  });
  return list;
}

/* ---------- CRUD ---------- */
function openModal(id = null) {
  state.editingId = id;
  const form = document.getElementById("form");
  const title = document.getElementById("modal-title");
  form.reset();

  if (id) {
    const a = state.agents.find((x) => x.id === id);
    if (!a) return;
    title.textContent = "Éditer l'agent";
    form.name.value = a.name;
    form.description.value = a.description || "";
    form.model.value = a.model;
    form.status.value = a.status;
    form.systemPrompt.value = a.systemPrompt || "";
    form.tags.value = (a.tags || []).join(", ");
    form.temperature.value = a.temperature ?? 0.7;
    form.maxTokens.value = a.maxTokens ?? 4096;
    form.tools.value = (a.tools || []).join(", ");
  } else {
    title.textContent = "Nouvel agent";
  }

  document.getElementById("modal").classList.remove("hidden");
  setTimeout(() => form.name.focus(), 50);
}

function closeModal() {
  document.getElementById("modal").classList.add("hidden");
  state.editingId = null;
}

function saveForm(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    name: form.name.value.trim(),
    description: form.description.value.trim(),
    model: form.model.value,
    status: form.status.value,
    systemPrompt: form.systemPrompt.value.trim(),
    tags: form.tags.value.split(",").map((t) => t.trim()).filter(Boolean),
    temperature: parseFloat(form.temperature.value) || 0,
    maxTokens: parseInt(form.maxTokens.value) || 0,
    tools: form.tools.value.split(",").map((t) => t.trim()).filter(Boolean),
  };

  if (!data.name) return toast("Le nom est obligatoire");

  const now = Date.now();
  if (state.editingId) {
    const a = state.agents.find((x) => x.id === state.editingId);
    Object.assign(a, data, { updatedAt: now });
    toast("Agent mis à jour");
  } else {
    state.agents.unshift({ id: uid(), ...data, createdAt: now, updatedAt: now });
    toast("Agent créé");
  }
  save();
  render();
  closeModal();
}

function deleteAgent(id) {
  const a = state.agents.find((x) => x.id === id);
  if (!a) return;
  if (!confirm(`Supprimer l'agent "${a.name}" ? Cette action est irréversible.`)) return;
  state.agents = state.agents.filter((x) => x.id !== id);
  save();
  render();
  toast("Agent supprimé");
}

function cloneAgent(id) {
  const a = state.agents.find((x) => x.id === id);
  if (!a) return;
  const now = Date.now();
  const copy = { ...a, id: uid(), name: a.name + " (copie)", createdAt: now, updatedAt: now, status: "draft" };
  state.agents.unshift(copy);
  save();
  render();
  toast("Agent dupliqué");
}

function toggleStatus(id) {
  const a = state.agents.find((x) => x.id === id);
  if (!a) return;
  a.status = a.status === "active" ? "paused" : "active";
  a.updatedAt = Date.now();
  save();
  render();
}

/* ---------- Import/Export ---------- */
function exportAll() {
  const data = JSON.stringify(state.agents, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agents-ia-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast("Export terminé");
}

function importFromFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed)) throw new Error("Format invalide");
      const now = Date.now();
      const incoming = parsed.map((p) => ({
        id: p.id || uid(),
        name: String(p.name || "Agent importé"),
        description: p.description || "",
        model: p.model || "custom",
        status: ["active", "paused", "draft"].includes(p.status) ? p.status : "draft",
        systemPrompt: p.systemPrompt || "",
        tags: Array.isArray(p.tags) ? p.tags : [],
        temperature: Number.isFinite(p.temperature) ? p.temperature : 0.7,
        maxTokens: Number.isInteger(p.maxTokens) ? p.maxTokens : 4096,
        tools: Array.isArray(p.tools) ? p.tools : [],
        createdAt: p.createdAt || now,
        updatedAt: p.updatedAt || now,
      }));
      // Merge : remplace par id si existe, sinon ajoute
      const map = new Map(state.agents.map((a) => [a.id, a]));
      incoming.forEach((a) => map.set(a.id, a));
      state.agents = [...map.values()];
      save();
      render();
      toast(`${incoming.length} agent(s) importé(s)`);
    } catch (err) {
      toast("Import échoué : " + err.message);
    }
  };
  reader.readAsText(file);
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2200);
}

/* ---------- Événements ---------- */
function bind() {
  document.getElementById("btn-new").addEventListener("click", () => openModal());
  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("btn-cancel").addEventListener("click", closeModal);
  document.getElementById("form").addEventListener("submit", saveForm);
  document.getElementById("modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  document.getElementById("search").addEventListener("input", (e) => {
    state.filters.search = e.target.value;
    render();
  });
  document.getElementById("filter-status").addEventListener("change", (e) => {
    state.filters.status = e.target.value;
    render();
  });
  document.getElementById("filter-model").addEventListener("change", (e) => {
    state.filters.model = e.target.value;
    render();
  });
  document.getElementById("sort").addEventListener("change", (e) => {
    state.filters.sort = e.target.value;
    render();
  });

  document.getElementById("btn-export").addEventListener("click", exportAll);
  document.getElementById("btn-import").addEventListener("click", () =>
    document.getElementById("file-import").click()
  );
  document.getElementById("file-import").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (f) importFromFile(f);
    e.target.value = "";
  });
}

/* ---------- Init ---------- */
load();
bind();
render();
