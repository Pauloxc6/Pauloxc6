// assets/js/admin.js
import {
  auth,
  db,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "./firebase.js";

const COLLECTION_NAME = "sites";

// Elements
const loginView = document.getElementById("login-view");
const adminView = document.getElementById("admin-view");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const userEmailEl = document.getElementById("user-email");
const logoutBtn = document.getElementById("logout-btn");

const siteForm = document.getElementById("site-form");
const formTitle = document.getElementById("form-title");
const siteIdInput = document.getElementById("site-id");
const siteNameInput = document.getElementById("site-name");
const siteUrlInput = document.getElementById("site-url");
const siteCategoryInput = document.getElementById("site-category");
const siteStatusInput = document.getElementById("site-status");
const siteTagsInput = document.getElementById("site-tags");
const siteDescInput = document.getElementById("site-desc");
const saveBtn = document.getElementById("save-btn");
const cancelBtn = document.getElementById("cancel-btn");

const searchInput = document.getElementById("search-input");
const filterCategory = document.getElementById("filter-category");
const tbody = document.getElementById("sites-tbody");
const statTotal = document.getElementById("stat-total");
const statOnline = document.getElementById("stat-online");
const statDev = document.getElementById("stat-dev");
const consoleLog = document.getElementById("console-log");

let allSites = [];
let unsubscribeSites = null;

function log(msg, type = "info") {
  const time = new Date().toLocaleTimeString("pt-BR");
  const line = document.createElement("div");
  line.className = `log-line ${type}`;
  line.textContent = `[${time}] ${msg}`;
  consoleLog.appendChild(line);
  consoleLog.scrollTop = consoleLog.scrollHeight;
}

// Auth State
onAuthStateChanged(auth, (user) => {
  if (user) {
    loginView.classList.add("hidden");
    adminView.classList.remove("hidden");
    userEmailEl.textContent = user.email;
    log(`Authenticated as ${user.email}`, "ok");
    startRealtimeSync();
  } else {
    loginView.classList.remove("hidden");
    adminView.classList.add("hidden");
    if (unsubscribeSites) {
      unsubscribeSites();
      unsubscribeSites = null;
    }
  }
});

// Login
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    loginError.textContent = `AUTH_ERR: ${err.code}`;
  }
});

// Logout
logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  log("Session terminated.", "info");
});

// Firestore Realtime Sync
function startRealtimeSync() {
  const q = query(collection(db, COLLECTION_NAME), orderBy("name", "asc"));
  unsubscribeSites = onSnapshot(
    q,
    (snapshot) => {
      allSites = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      updateStats();
      renderTable();
      log(`Synced ${allSites.length} nodes from Firestore.`, "ok");
    },
    (err) => {
      log(`SYNC_ERR: ${err.message}`, "err");
    }
  );
}

function updateStats() {
  statTotal.textContent = allSites.length;
  statOnline.textContent = allSites.filter((s) => s.status === "ONLINE").length;
  statDev.textContent = allSites.filter((s) => s.status === "DEV").length;
}

function renderTable() {
  const term = searchInput.value.trim().toLowerCase();
  const cat = filterCategory.value;

  const filtered = allSites.filter((s) => {
    const matchCat = cat === "ALL" || s.category === cat;
    const tagsStr = Array.isArray(s.tags) ? s.tags.join(" ") : "";
    const matchTerm =
      !term ||
      (s.name || "").toLowerCase().includes(term) ||
      (s.url || "").toLowerCase().includes(term) ||
      (s.description || "").toLowerCase().includes(term) ||
      tagsStr.toLowerCase().includes(term);
    return matchCat && matchTerm;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--muted); text-align:center;">Nenhum nó encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((s) => {
      const statusClass =
        s.status === "ONLINE"
          ? "badge-online"
          : s.status === "DEV"
          ? "badge-dev"
          : "badge-offline";

      return `
        <tr>
          <td>
            <div class="node-name">${escapeHtml(s.name)}</div>
            <div class="node-url">${escapeHtml(s.url)}</div>
          </td>
          <td><span class="badge">${escapeHtml(s.category || "DEV")}</span></td>
          <td><span class="badge ${statusClass}">${escapeHtml(s.status || "ONLINE")}</span></td>
          <td>
            <div class="row-actions">
              <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${s.id}">EDIT</button>
              <button class="btn btn-danger btn-sm" data-action="delete" data-id="${s.id}">DEL</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function escapeHtml(str = "") {
  return str.replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

// Create / Update
siteForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = siteIdInput.value;
  const payload = {
    name: siteNameInput.value.trim(),
    url: siteUrlInput.value.trim(),
    category: siteCategoryInput.value,
    status: siteStatusInput.value,
    tags: siteTagsInput.value
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
    description: siteDescInput.value.trim(),
    updatedAt: serverTimestamp()
  };

  try {
    if (id) {
      await updateDoc(doc(db, COLLECTION_NAME, id), payload);
      log(`Updated node: ${payload.name}`, "ok");
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, COLLECTION_NAME), payload);
      log(`Created node: ${payload.name}`, "ok");
    }
    resetForm();
  } catch (err) {
    log(`SAVE_ERR: ${err.message}`, "err");
  }
});

// Table Actions (Edit / Delete)
tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const id = btn.dataset.id;
  const action = btn.dataset.action;
  const site = allSites.find((s) => s.id === id);
  if (!site) return;

  if (action === "edit") {
    siteIdInput.value = site.id;
    siteNameInput.value = site.name || "";
    siteUrlInput.value = site.url || "";
    siteCategoryInput.value = site.category || "DEV";
    siteStatusInput.value = site.status || "ONLINE";
    siteTagsInput.value = Array.isArray(site.tags) ? site.tags.join(", ") : "";
    siteDescInput.value = site.description || "";
    formTitle.textContent = `EDIT_NODE // ${site.name.toUpperCase()}`;
    saveBtn.textContent = "UPDATE_NODE";
    cancelBtn.classList.remove("hidden");
  }

  if (action === "delete") {
    const ok = confirm(`Remover o nó "${site.name}" do Firestore?`);
    if (!ok) return;
    try {
      await deleteDoc(doc(db, COLLECTION_NAME, id));
      log(`Deleted node: ${site.name}`, "ok");
      if (siteIdInput.value === id) resetForm();
    } catch (err) {
      log(`DEL_ERR: ${err.message}`, "err");
    }
  }
});

cancelBtn.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderTable);
filterCategory.addEventListener("change", renderTable);

function resetForm() {
  siteForm.reset();
  siteIdInput.value = "";
  formTitle.textContent = "+ REGISTER_NODE";
  saveBtn.textContent = "SAVE_NODE";
  cancelBtn.classList.add("hidden");
}