// assets/js/index.js
import {
  db,
  collection,
  onSnapshot,
  query,
  orderBy
} from "./firebase.js";

/* =====================================================================
ESTADO DA APLICAÇÃO & CONSTANTES
===================================================================== */
const COLLECTION_NAME = "sites";
const THEME_KEY = "pauloxc6_edex_theme_v1";

let sitesData = [];
let activeCategory = "TODOS";
let searchQuery = "";
let firestoreReady = false;
let firestoreError = "";
let unsubscribeFirestore = null;
const startTime = Date.now();

function normalizeSite(docSnap, index) {
  const d = docSnap.data() || {};
  const seqId = String(index + 1).padStart(2, "0");
  const rawName = String(d.name || "UNNAMED_NODE");
  const slug = rawName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return {
    docId: docSnap.id,
    id: String(d.id || seqId),
    name: rawName,
    path: String(d.path || `/sites/${slug || seqId}`),
    url: String(d.url || "#"),
    description: String(d.description || ""),
    category: String(d.category || "WEB").toUpperCase(),
    tags: Array.isArray(d.tags) ? d.tags.map((t) => String(t)) : [],
    status: String(d.status || "ONLINE").toUpperCase(),
  };
}

function setSyncIndicator(state, label) {
  const el = document.getElementById("firestore-status");
  if (!el) return;
  el.textContent = label;
  el.dataset.state = state;
}

/* =====================================================================
UTILITÁRIOS: TOAST & EVENT LOG
===================================================================== */
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function addLog(message) {
  const list = document.getElementById("event-log-list");
  if (!list) return;
  const now = new Date();
  const ts = now.toTimeString().slice(0, 8);
  const entry = document.createElement("div");
  entry.className = "log-entry";
  entry.innerHTML = `<span class="ts">[${ts}]</span>${escapeHtml(message)}`;
  list.prepend(entry);
  while (list.children.length > 40) {
    list.removeChild(list.lastChild);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeUrl(url) {
  const trimmed = String(url || "").trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("./") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "#";
}

/* =====================================================================
FIRESTORE REALTIME SYNC (FONTE ÚNICA)
===================================================================== */
function initFirestoreSync() {
  if (unsubscribeFirestore) unsubscribeFirestore();

  firestoreError = "";
  const q = query(collection(db, COLLECTION_NAME), orderBy("name", "asc"));
  setSyncIndicator("sync", "DB: SYNCING...");

  unsubscribeFirestore = onSnapshot(
    q,
    (snapshot) => {
      firestoreReady = true;
      firestoreError = "";
      sitesData = snapshot.docs.map((docSnap, idx) => normalizeSite(docSnap, idx));
      setSyncIndicator("ok", `DB: FIRESTORE LIVE (${sitesData.length})`);
      addLog(`Firestore sincronizado: ${sitesData.length} nó(s).`);
      renderSites();
    },
    (err) => {
      firestoreReady = false;
      firestoreError = err.code || err.message || "ERR";
      sitesData = [];
      console.error("Erro no onSnapshot do Firestore:", err);
      setSyncIndicator("err", `DB: ERROR (${firestoreError})`);
      addLog(`Falha no Firestore: ${firestoreError}`);
      renderSites();
    }
  );
}

/* =====================================================================
BOOT SEQUENCE
===================================================================== */
function initBootSequence() {
  const bootScreen = document.getElementById("boot-screen");
  const bootLog = document.getElementById("boot-log");
  const bootBar = document.getElementById("boot-bar-fill");
  const skipBtn = document.getElementById("boot-skip-btn");

  if (!bootScreen || !bootLog || !bootBar || !skipBtn) return;

  const lines = [
    "[OK] Inicializando interface eDEX-UI v2.4.0...",
    "[OK] Conectando ao nó pauloxc6.github.io...",
    "[OK] Assinando coleção Firestore 'sites'...",
    "[OK] Modo Firebase-only ativo (sem lista estática).",
    "[OK] Sistema pronto. Bem-vindo!",
  ];

  let finished = false;
  function finishBoot() {
    if (finished) return;
    finished = true;
    bootBar.style.width = "100%";
    bootScreen.classList.add("hidden");
    addLog("Sistema inicializado com sucesso.");
  }

  skipBtn.addEventListener("click", finishBoot);

  let step = 0;
  const interval = setInterval(() => {
    if (finished) {
      clearInterval(interval);
      return;
    }
    if (step < lines.length) {
      const p = document.createElement("div");
      p.textContent = lines[step];
      bootLog.appendChild(p);
      step++;
      bootBar.style.width = `${(step / lines.length) * 100}%`;
    } else {
      clearInterval(interval);
      setTimeout(finishBoot, 220);
    }
  }, 260);
}

/* =====================================================================
TEMA DE CORES
===================================================================== */
function applyTheme(themeName, notify = true) {
  const allowed = ["cyan", "green", "amber", "purple"];
  if (!allowed.includes(themeName)) return false;
  document.body.setAttribute("data-theme", themeName);
  localStorage.setItem(THEME_KEY, themeName);
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.setTheme === themeName);
  });
  if (notify) {
    addLog(`Tema alterado para '${themeName.toUpperCase()}'.`);
    showToast(`TEMA: ${themeName.toUpperCase()}`);
  }
  return true;
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "cyan";
  applyTheme(saved, false);
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
  });
}

/* =====================================================================
RELÓGIO, UPTIME & TELEMETRIA
===================================================================== */
function updateClockAndTelemetry() {
  const now = new Date();
  const clockTime = document.getElementById("clock-time");
  const clockDate = document.getElementById("clock-date");
  const uptimeEl = document.getElementById("uptime-display");

  if (clockTime) clockTime.textContent = now.toTimeString().slice(0, 8);
  if (clockDate) {
    clockDate.textContent = now
      .toLocaleDateString("pt-BR", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      .toUpperCase();
  }

  if (uptimeEl) {
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
    const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
    const ss = String(elapsed % 60).padStart(2, "0");
    uptimeEl.textContent = `${hh}:${mm}:${ss}`;
  }
}

function updateSimulatedStats() {
  const cpu = Math.floor(14 + Math.random() * 34);
  const ram = Math.floor(38 + Math.random() * 18);
  const net = (0.4 + Math.random() * 3.8).toFixed(1);

  const cpuVal = document.getElementById("cpu-val");
  const cpuBar = document.getElementById("cpu-bar");
  const ramVal = document.getElementById("ram-val");
  const ramBar = document.getElementById("ram-bar");
  const netVal = document.getElementById("net-val");

  if (cpuVal) cpuVal.textContent = `${cpu}%`;
  if (cpuBar) cpuBar.style.width = `${cpu}%`;
  if (ramVal) ramVal.textContent = `${ram}%`;
  if (ramBar) ramBar.style.width = `${ram}%`;
  if (netVal) netVal.textContent = `${net} MB/s`;
}

const netHistory = new Array(28).fill(0.2);
function drawNetGraph() {
  const canvas = document.getElementById("net-canvas");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;
  canvas.width = rect.width;
  canvas.height = rect.height;

  const ctx = canvas.getContext("2d");
  const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#00f0ff";

  netHistory.push(0.15 + Math.random() * 0.78);
  netHistory.shift();

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  netHistory.forEach((val, i) => {
    const x = (i / (netHistory.length - 1)) * canvas.width;
    const y = canvas.height - val * (canvas.height - 8) - 4;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(0, canvas.height);
  ctx.closePath();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.globalAlpha = 1;
}

let globeAngle = 0;
function drawGlobe() {
  const canvas = document.getElementById("globe-canvas");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;
  canvas.width = rect.width;
  canvas.height = rect.height;

  const ctx = canvas.getContext("2d");
  const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#00f0ff";
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r = Math.min(cx, cy) - 14;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 0.9;

  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.4;
  const meridians = 6;
  for (let i = 0; i < meridians; i++) {
    const a = globeAngle + (i * Math.PI) / meridians;
    const rx = Math.abs(Math.cos(a)) * r;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const parallels = [-0.6, -0.3, 0, 0.3, 0.6];
  parallels.forEach((p) => {
    const py = cy + p * r;
    const pr = Math.sqrt(1 - p * p) * r;
    ctx.beginPath();
    ctx.moveTo(cx - pr, py);
    ctx.lineTo(cx + pr, py);
    ctx.stroke();
  });

  const px = cx + Math.sin(globeAngle * 1.4) * (r * 0.55);
  const py = cy - r * 0.25;
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(px, py, 2.8, 0, Math.PI * 2);
  ctx.fill();

  globeAngle += 0.014;
  requestAnimationFrame(drawGlobe);
}

/* =====================================================================
RENDERIZAÇÃO DOS CARDS DE SITES
===================================================================== */
function renderSites() {
  const grid = document.getElementById("sites-grid");
  if (!grid) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = sitesData.filter((site) => {
    const matchCat = activeCategory === "TODOS" || site.category === activeCategory;
    const tags = Array.isArray(site.tags) ? site.tags.join(" ") : "";
    const haystack = `${site.id} ${site.name} ${site.description} ${tags} ${site.category}`.toLowerCase();
    const matchQuery = !q || haystack.includes(q);
    return matchCat && matchQuery;
  });

  const headerCount = document.getElementById("header-node-count");
  const countInd = document.getElementById("count-indicator");
  if (headerCount) headerCount.textContent = `${sitesData.length} NÓS`;
  if (countInd) countInd.textContent = `EXIBINDO ${filtered.length} DE ${sitesData.length}`;

  if (firestoreError) {
    grid.innerHTML = `<div class="empty-state">[ FIRESTORE ERROR ] ${escapeHtml(firestoreError)}</div>`;
    return;
  }

  if (!firestoreReady) {
    grid.innerHTML = `<div class="empty-state">[ SYNCING ] Carregando nós do Firestore...</div>`;
    return;
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">[ 0 RESULTADOS ] Nenhum nó encontrado para o filtro atual.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (site) => `
<article class="site-card">
<div>
<div class="card-top">
    <span class="card-path">${escapeHtml(site.path || `/sites/${site.id}`)}</span>
    <span class="status-pill status-${escapeHtml(site.status)}">${escapeHtml(site.status)}</span>
</div>
<h3 class="card-title">
    <span class="card-id">[${escapeHtml(site.id)}]</span>
    <span>${escapeHtml(site.name)}</span>
</h3>
<p class="card-desc">${escapeHtml(site.description)}</p>
<div class="card-tags">
    ${(site.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}
</div>
</div>
<div class="card-actions">
<a class="card-link" href="${escapeHtml(safeUrl(site.url))}" target="_blank" rel="noopener noreferrer">ABRIR NÓ ↗</a>
</div>
</article>
`
    )
    .join("");
}

/* =====================================================================
TERMINAL INTERATIVO
===================================================================== */
function printTerm(text, cls = "") {
  const out = document.getElementById("terminal-output");
  if (!out) return;
  const div = document.createElement("div");
  div.className = `term-line ${cls}`;
  div.textContent = text;
  out.appendChild(div);
  out.scrollTop = out.scrollHeight;
}

function runCommand(rawCmd) {
  const cmdLine = rawCmd.trim();
  if (!cmdLine) return;

  printTerm(`pauloxc6:~$ ${cmdLine}`, "term-cmd");
  const parts = cmdLine.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = parts[1];

  switch (cmd) {
    case "help":
      printTerm("Comandos disponíveis:");
      printTerm("  ls                 - lista todos os sites do Firestore");
      printTerm("  open <id>          - abre o site pelo ID (ex: open 01)");
      printTerm("  theme <cor>        - cyan | green | amber | purple");
      printTerm("  whoami             - informações do usuário");
      printTerm("  clear              - limpa o terminal");
      break;

    case "ls":
      if (sitesData.length === 0) {
        printTerm("(nenhum nó na coleção 'sites' do Firestore)", "term-warn");
      } else {
        sitesData.forEach((s) => {
          printTerm(`[${s.id}] ${s.name} (${s.category}) - ${s.status}`);
        });
      }
      addLog("Comando 'ls' executado no terminal.");
      break;

    case "open": {
      if (!arg) {
        printTerm("Uso: open <id>  (ex: open 01)", "term-warn");
        break;
      }
      const found = sitesData.find((s) => s.id === arg || s.id === arg.padStart(2, "0"));
      if (found) {
        printTerm(`Abrindo [${found.id}] ${found.name}...`, "term-ok");
        window.open(safeUrl(found.url), "_blank", "noopener,noreferrer");
        addLog(`Nó [${found.id}] aberto via terminal.`);
      } else {
        printTerm(`Erro: nó '${arg}' não encontrado.`, "term-err");
      }
      break;
    }

    case "theme":
      if (arg && applyTheme(arg.toLowerCase())) {
        printTerm(`Tema alterado para: ${arg.toLowerCase()}`, "term-ok");
      } else {
        printTerm("Uso: theme <cyan|green|amber|purple>", "term-warn");
      }
      break;

    case "whoami":
      printTerm("user: pauloxc6");
      printTerm("host: pauloxc6.github.io (GitHub Pages)");
      printTerm(`db: ${firestoreReady ? "firestore-live" : firestoreError || "syncing"}`);
      break;

    case "clear":
      document.getElementById("terminal-output").innerHTML = "";
      break;

    default:
      printTerm(`Comando não reconhecido: '${cmd}'. Digite 'help'.`, "term-err");
  }
}

/* =====================================================================
MODAIS (EXPORT JSON)
===================================================================== */
function initModals() {
  const exportModal = document.getElementById("export-modal");
  const addBtn = document.getElementById("add-node-btn");

  function openExport() {
    const ta = document.getElementById("export-textarea");
    if (ta) ta.value = JSON.stringify(sitesData, null, 2);
    exportModal?.classList.add("open");
  }

  document.getElementById("shortcut-export")?.addEventListener("click", openExport);
  document.getElementById("close-export-btn")?.addEventListener("click", () => {
    exportModal?.classList.remove("open");
  });

  document.getElementById("copy-json-btn")?.addEventListener("click", async () => {
    const ta = document.getElementById("export-textarea");
    if (!ta) return;
    try {
      await navigator.clipboard.writeText(ta.value);
    } catch {
      ta.select();
      document.execCommand("copy");
    }
    showToast("JSON COPIADO!");
    addLog("JSON da lista de sites copiado para a área de transferência.");
  });

  exportModal?.addEventListener("click", (e) => {
    if (e.target === exportModal) exportModal.classList.remove("open");
  });
}

/* =====================================================================
INICIALIZAÇÃO GERAL
===================================================================== */
window.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initBootSequence();
  renderSites();
  initModals();
  initFirestoreSync();

  updateClockAndTelemetry();
  setInterval(updateClockAndTelemetry, 1000);
  setInterval(updateSimulatedStats, 2200);
  setInterval(drawNetGraph, 700);
  drawNetGraph();
  requestAnimationFrame(drawGlobe);

  printTerm("eDEX-UI Terminal v2.4.0 // pauloxc6.github.io", "term-ok");
  printTerm("Digite 'help' para ver os comandos disponíveis.");

  const searchInput = document.getElementById("search-input");
  searchInput?.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderSites();
  });

  document.querySelectorAll(".filter-btn[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn[data-cat]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCategory = btn.dataset.cat;
      renderSites();
      addLog(`Filtro aplicado: ${activeCategory}.`);
    });
  });

  document.getElementById("terminal-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("terminal-input");
    if (!input) return;
    runCommand(input.value);
    input.value = "";
  });

  function resetFilters() {
    searchQuery = "";
    if (searchInput) searchInput.value = "";
    activeCategory = "TODOS";
    document.querySelectorAll(".filter-btn[data-cat]").forEach((b) => {
      b.classList.toggle("active", b.dataset.cat === "TODOS");
    });
    renderSites();
    addLog("Filtros resetados.");
  }

  document.getElementById("shortcut-reset")?.addEventListener("click", resetFilters);
  document.getElementById("shortcut-search")?.addEventListener("click", () => searchInput?.focus());
  document.getElementById("shortcut-clear-local")?.addEventListener("click", () => {
    resetFilters();
    initFirestoreSync();
    showToast("RESSINCRONIZANDO FIRESTORE");
    addLog("Ressincronização forçada com o Firestore.");
  });

  window.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (e.key === "Escape") {
      document.getElementById("export-modal")?.classList.remove("open");
      resetFilters();
    } else if (e.key === "/" && tag !== "input" && tag !== "textarea") {
      e.preventDefault();
      searchInput?.focus();
    }
  });
});