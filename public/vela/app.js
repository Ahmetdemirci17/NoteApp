import { deriveVaultKey, exportVaultKeyBase64 } from "./vault.js";
import {
  clearAllLocal,
  deleteLocalNotePermanently,
  deleteLocalNotesPermanently,
  loadAllLocal,
  saveLocalFolder,
  saveLocalNote
} from "./store.js";
import {
  claimOAuthHandoff,
  createMcpToken,
  emptyTrashOnServer,
  listMcpTokens,
  loginAccount,
  logoutAccount,
  permanentlyDeleteNote,
  registerAccount,
  revokeMcpToken,
  syncVault
} from "./sync.js";
import { escapeHtml, renderMarkdown, stripMarkdown } from "./markdown.js";

const THEME_KEY = "vela-rails-theme-v1";
const LIST_WIDTH_KEY = "vela-list-width-v1";
const DEFAULT_LIST_WIDTH = 306;
const MIN_LIST_WIDTH = 220;
const MAX_LIST_WIDTH = 540;
const FOLDER_COLORS = ["#2563EB", "#059669", "#D97706", "#7C3AED", "#DB2777", "#0891B2"];
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4MB encrypted inside note

function loadSavedListWidth() {
  const raw = Number(localStorage.getItem(LIST_WIDTH_KEY));
  if (Number.isFinite(raw) && raw >= MIN_LIST_WIDTH && raw <= MAX_LIST_WIDTH) {
    return Math.round(raw);
  }
  return DEFAULT_LIST_WIDTH;
}

function clampListWidth(width) {
  const sidebarW = state.sidebarCollapsed ? 64 : 248;
  const viewportMax = Math.max(MIN_LIST_WIDTH, window.innerWidth - sidebarW - 340);
  const upper = Math.min(MAX_LIST_WIDTH, viewportMax);
  return Math.round(Math.max(MIN_LIST_WIDTH, Math.min(upper, width)));
}

const ICONS = {
  all: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`,
  pin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
  trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  mcp: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4"/><path d="m16.2 7.8 2.9-2.9"/><path d="M18 12h4"/><path d="m16.2 16.2 2.9 2.9"/><path d="M12 18v4"/><path d="m4.9 19.1 2.9-2.9"/><path d="M2 12h4"/><path d="m4.9 4.9 2.9 2.9"/><circle cx="12" cy="12" r="3"/></svg>`,
  attach: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`,
  sync: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
  logout: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`,
  sun: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  moon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  search: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  google: `<svg width="16" height="16" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"/></svg>`,
  download: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
  save: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>`,
  back: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`
};

// Strict Auth Gate: user MUST authenticate (session + vaultKey required to enter workspace)
const state = {
  theme: localStorage.getItem(THEME_KEY) || "system",
  session: null,
  vaultKey: null,
  authTab: "login",
  authError: null,
  authLoading: false,
  notes: [],
  folders: [],
  filter: { type: "all" },
  selectedNoteId: null,
  viewMode: "rich", // "rich" (live Bold/Italic/Checkboxes) | "markdown" (raw source)
  sidebarCollapsed: false,
  listWidth: loadSavedListWidth(),
  mobilePane: "list", // "sidebar" | "list" | "editor" (single-panel mobile navigation)
  syncStatus: "idle",
  searchOpen: false,
  searchQuery: "",
  mcpOpen: false,
  mcpTokens: [],
  mcpFreshToken: null,
  mcpVaultKeyB64: null,
  mcpTab: "antigravity",
  addingFolder: false,
  newFolderColor: FOLDER_COLORS[0],
  addingTag: false,
  confirmDelete: null, // { mode: "single", noteId, title } | { mode: "empty", count }
  deletingBusy: false,
  hasUnsavedChanges: false,
  savingToDb: false,
  savedFlash: false,
  confirmUnsavedExit: false
};

function evaluatePassword(password, confirmation) {
  const pw = password || "";
  const cf = confirmation || "";
  const rules = {
    length: pw.length >= 8,
    upper: /[A-ZÇĞİÖŞÜ]/.test(pw),
    lower: /[a-zçğıöşü]/.test(pw),
    digit: /\d/.test(pw),
    match: pw.length > 0 && cf.length > 0 && pw === cf
  };
  const passedCore = [rules.length, rules.upper, rules.lower, rules.digit].filter(Boolean).length;
  const hasSymbol = /[^A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(pw);
  let score = passedCore;
  if (passedCore === 4 && (pw.length >= 12 || hasSymbol)) score = 5;

  const meta =
    pw.length === 0
      ? { label: "Parola girin", pct: 0, color: "var(--border-strong)" }
      : score <= 1
        ? { label: "Zayıf", pct: 25, color: "var(--danger)" }
        : score === 2
          ? { label: "Orta", pct: 50, color: "var(--amber)" }
          : score === 3
            ? { label: "İyi", pct: 75, color: "var(--accent)" }
            : { label: "Güçlü", pct: 100, color: "var(--success)" };

  let error = null;
  if (!rules.length) error = "Parola en az 8 karakter olmalıdır.";
  else if (!rules.upper) error = "Parola en az 1 büyük harf içermelidir.";
  else if (!rules.lower) error = "Parola en az 1 küçük harf içermelidir.";
  else if (!rules.digit) error = "Parola en az 1 rakam içermelidir.";
  else if (pw !== cf) error = "Parolalar birbiriyle eşleşmiyor.";

  return { rules, meta, valid: error === null, error, hasConfirmation: cf.length > 0 };
}

function updatePasswordChecklistDom() {
  const panel = document.getElementById("pw-check-panel");
  if (!panel) return;
  const pw = document.getElementById("auth-password")?.value || "";
  const cf = document.getElementById("auth-password-confirmation")?.value || "";
  const check = evaluatePassword(pw, cf);

  const labelEl = document.getElementById("pw-strength-label");
  const fillEl = document.getElementById("pw-strength-fill");
  if (labelEl) {
    labelEl.textContent = check.meta.label;
    labelEl.style.color = pw.length ? check.meta.color : "var(--text-muted)";
  }
  if (fillEl) {
    fillEl.style.width = `${check.meta.pct}%`;
    fillEl.style.backgroundColor = check.meta.color;
  }

  const ruleMap = [
    ["length", check.rules.length],
    ["upper", check.rules.upper],
    ["lower", check.rules.lower],
    ["digit", check.rules.digit]
  ];
  for (const [key, ok] of ruleMap) {
    const el = panel.querySelector(`[data-pw-rule="${key}"]`);
    if (el) el.className = `pw-rule ${ok ? "ok" : ""}`;
  }
  const matchEl = panel.querySelector('[data-pw-rule="match"]');
  if (matchEl) {
    matchEl.className = `pw-rule ${check.rules.match ? "ok" : check.hasConfirmation ? "bad" : ""}`;
  }
}

let syncTimer = null;

function applyTheme() {
  localStorage.setItem(THEME_KEY, state.theme);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const isDark = state.theme === "dark" || (state.theme === "system" && media.matches);
  document.documentElement.classList.toggle("dark", isDark);
}

function formatRelative(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 45) return "Az önce";
  if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} sa önce`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return "Dün";
  if (days < 7) return `${days} gün önce`;
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(new Date(ts));
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function wordCount(text) {
  const t = (text || "").trim();
  return t ? t.split(/\s+/).length : 0;
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Clean HTML (from live contenteditable) -> Markdown serializer
function htmlToMarkdown(container) {
  function walkInline(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    if (tag === "br") return "\n";
    if (tag === "input") return "";
    const inner = Array.from(node.childNodes).map(walkInline).join("");
    if (tag === "strong" || tag === "b") return inner ? `**${inner}**` : "";
    if (tag === "em" || tag === "i") return inner ? `*${inner}*` : "";
    if (tag === "code") return inner ? `\`${inner}\`` : "";
    if (tag === "del" || tag === "s") return inner ? `~~${inner}~~` : "";
    if (tag === "a") return `[${inner}](${node.getAttribute("href") || ""})`;
    return inner;
  }

  const lines = [];
  for (const child of Array.from(container.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const t = child.textContent.trim();
      if (t) lines.push(t);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const tag = child.tagName.toLowerCase();
    if (tag === "h1") lines.push(`# ${walkInline(child).trim()}`);
    else if (tag === "h2") lines.push(`## ${walkInline(child).trim()}`);
    else if (tag === "h3") lines.push(`### ${walkInline(child).trim()}`);
    else if (tag === "blockquote") lines.push(`> ${walkInline(child).trim()}`);
    else if (tag === "pre") lines.push("```\n" + (child.textContent || "").trimEnd() + "\n```");
    else if (tag === "hr") lines.push("---");
    else if (tag === "ul" || tag === "ol") {
      for (const li of Array.from(child.children)) {
        const cb = li.querySelector('input[type="checkbox"]');
        if (cb) {
          lines.push(`- [${cb.checked ? "x" : " "}] ${walkInline(li).trim()}`);
        } else {
          lines.push(`- ${walkInline(li).trim()}`);
        }
      }
    } else {
      const txt = walkInline(child).replace(/\n+$/, "");
      if (txt.trim()) lines.push(txt);
    }
  }
  return lines.join("\n\n").trim();
}

function createWelcomeNote(folderId) {
  return {
    id: crypto.randomUUID(),
    folderId,
    title: "Vela Notes’a Hoş Geldin",
    body: `Düşüncelerini **sade**, *hızlı* ve uçtan uca şifreli bir çalışma alanında düzenle.

## Hızlı İpuçları
- [x] Sol üstteki **V** logosuna basarak sol paneli simge moduna küçült
- [x] Metin seçip **B** (Kalın) veya *I* (İtalik) ile anında biçimlendir
- [ ] Üst çubuktaki **Attach** ile şifreli dosya veya görsel ekle
- [ ] Sol menüdeki **AI / MCP** ile Antigravity, Claude veya Codex bağla

> Tüm notların ve eklediğin dosyalar cihazında şifrelenerek saklanır.`,
    tags: ["rehber", "başlangıç"],
    attachments: [],
    isPinned: true,
    updatedAt: Date.now(),
    deletedAt: null
  };
}

async function runSync() {
  if (!state.session || !state.vaultKey) return false;
  if (!navigator.onLine) {
    state.syncStatus = "offline";
    updateSyncPill();
    return false;
  }
  state.syncStatus = "syncing";
  updateSyncPill();
  try {
    const refreshed = await syncVault({
      serverUrl: state.session.serverUrl,
      token: state.session.token,
      vaultKey: state.vaultKey
    });
    state.notes = refreshed.notes;
    state.folders = refreshed.folders;
    state.syncStatus = "synced";
    state.hasUnsavedChanges = false;
    updateSyncPill();
    updateSaveButtonDom();
    return true;
  } catch {
    state.syncStatus = navigator.onLine ? "error" : "offline";
    updateSyncPill();
    return false;
  }
}

async function saveAllToDatabase() {
  if (!state.session || !state.vaultKey || state.savingToDb) return false;
  state.savingToDb = true;
  updateSaveButtonDom();
  const ok = await runSync();
  state.savingToDb = false;
  if (ok) {
    state.savedFlash = true;
    updateSaveButtonDom();
    setTimeout(() => {
      state.savedFlash = false;
      updateSaveButtonDom();
    }, 1800);
  } else {
    updateSaveButtonDom();
  }
  return ok;
}

function updateSaveButtonDom() {
  const btn = document.getElementById("btn-save-db");
  const statusEl = document.getElementById("vela-save-status");
  if (btn) {
    if (state.savingToDb) {
      btn.className = "btn-save dirty";
      btn.disabled = true;
      btn.innerHTML = `${ICONS.save}<span>Kaydediliyor...</span>`;
    } else if (state.savedFlash && !state.hasUnsavedChanges) {
      btn.className = "btn-save saved";
      btn.disabled = false;
      btn.innerHTML = `${ICONS.check}<span>Kaydedildi</span>`;
    } else if (state.hasUnsavedChanges) {
      btn.className = "btn-save dirty";
      btn.disabled = false;
      btn.innerHTML = `<span class="unsaved-dot"></span>${ICONS.save}<span>Kaydet</span>`;
    } else {
      btn.className = "btn-save";
      btn.disabled = false;
      btn.innerHTML = `${ICONS.save}<span>Kaydet</span>`;
    }
  }
  if (statusEl) {
    statusEl.textContent = state.savingToDb
      ? "Veritabanına kaydediliyor..."
      : state.hasUnsavedChanges
        ? "Kaydedilmemiş değişiklik var (⌘S)"
        : "Veritabanında güncel";
    statusEl.style.color = state.hasUnsavedChanges ? "var(--amber)" : "var(--text-muted)";
  }
}

function scheduleSync() {
  // Mark unsaved changes so user explicitly saves to PostgreSQL via Kaydet (⌘S)
  state.hasUnsavedChanges = true;
  state.savedFlash = false;
  if (state.syncStatus === "synced") state.syncStatus = "idle";
  updateSyncPill();
  updateSaveButtonDom();
}

function updateSyncPill() {
  const pill = document.getElementById("vela-sync-text");
  const dot = document.getElementById("vela-sync-dot");
  if (!dot) return;
  const labels = {
    idle: state.hasUnsavedChanges ? "Kaydedilmemiş değişiklik" : "Şifreli Kasa",
    syncing: "Kaydediliyor...",
    synced: "Veritabanında güncel",
    offline: "Çevrimdışı",
    error: "Bağlantı hatası"
  };
  if (pill) pill.textContent = labels[state.syncStatus] || "Şifreli Kasa";
  dot.className = `sync-dot ${state.syncStatus === "offline" || state.hasUnsavedChanges ? "offline" : state.syncStatus === "error" ? "error" : ""}`;
}

async function bootstrapWorkspace() {
  const local = await loadAllLocal();
  state.notes = local.notes;
  state.folders = local.folders;
  state.syncStatus = "syncing";
  render();

  try {
    const synced = await syncVault({
      serverUrl: state.session.serverUrl,
      token: state.session.token,
      vaultKey: state.vaultKey
    });
    state.notes = synced.notes;
    state.folders = synced.folders;

    if (state.notes.length === 0 && state.folders.length === 0) {
      const folder = { id: crypto.randomUUID(), name: "Genel", color: "#2563EB", updatedAt: Date.now(), deletedAt: null };
      const welcome = createWelcomeNote(folder.id);
      await saveLocalFolder(folder, true);
      await saveLocalNote(welcome, true);
      state.folders = [folder];
      state.notes = [welcome];
      state.selectedNoteId = welcome.id;
      await runSync();
    } else {
      const migrated = await normalizeUnassignedNotes();
      if (migrated) {
        await runSync();
      }
      const first = getFilteredNotes()[0];
      state.selectedNoteId = first ? first.id : null;
      state.syncStatus = "synced";
    }
  } catch {
    await normalizeUnassignedNotes();
    state.syncStatus = navigator.onLine ? "error" : "offline";
  }
  render();
}

function isGeneralFolder(folder) {
  return Boolean(folder && String(folder.name || "").trim().toLocaleLowerCase("tr") === "genel");
}

function getActiveFolders() {
  return state.folders
    .filter((f) => f.deletedAt === null)
    .sort((a, b) => {
      const aGen = isGeneralFolder(a) ? 0 : 1;
      const bGen = isGeneralFolder(b) ? 0 : 1;
      if (aGen !== bGen) return aGen - bGen;
      return a.name.localeCompare(b.name, "tr");
    });
}

function getGeneralFolder() {
  return getActiveFolders().find((f) => isGeneralFolder(f)) || null;
}

async function ensureGeneralFolder() {
  const existing = getGeneralFolder();
  if (existing) return existing;
  const folder = {
    id: crypto.randomUUID(),
    name: "Genel",
    color: "#2563EB",
    updatedAt: Date.now(),
    deletedAt: null
  };
  state.folders.push(folder);
  await saveLocalFolder(folder, true);
  return folder;
}

async function normalizeUnassignedNotes() {
  const hadGeneral = Boolean(getGeneralFolder());
  const general = await ensureGeneralFolder();
  const activeFolderIds = new Set(getActiveFolders().map((f) => f.id));
  let changed = !hadGeneral;

  for (const n of state.notes) {
    if (!n.folderId || !activeFolderIds.has(n.folderId)) {
      n.folderId = general.id;
      n.updatedAt = Date.now();
      await saveLocalNote(n, true);
      changed = true;
    }
  }
  return changed;
}

function getFilteredNotes() {
  return state.notes
    .filter((n) => {
      if (state.filter.type === "trash") return n.deletedAt !== null;
      if (n.deletedAt !== null) return false;
      if (state.filter.type === "pinned") return n.isPinned;
      if (state.filter.type === "folder") return n.folderId === state.filter.folderId;
      if (state.filter.type === "tag") return (n.tags || []).includes(state.filter.tag);
      return true;
    })
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt);
}

function getSelectedNote() {
  return state.notes.find((n) => n.id === state.selectedNoteId) || null;
}

function getCounts() {
  let all = 0, pinned = 0, trash = 0;
  const byFolder = {};
  const tagMap = new Map();
  for (const n of state.notes) {
    if (n.deletedAt !== null) {
      trash++;
    } else {
      all++;
      if (n.isPinned) pinned++;
      if (n.folderId) byFolder[n.folderId] = (byFolder[n.folderId] || 0) + 1;
      for (const t of n.tags || []) tagMap.set(t, (tagMap.get(t) || 0) + 1);
    }
  }
  const tags = Array.from(tagMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "tr"));
  return { all, pinned, trash, byFolder, tags };
}

function getFilterTitle() {
  const f = state.filter;
  if (f.type === "all") return "Tüm Notlar";
  if (f.type === "pinned") return "Sabitlenenler";
  if (f.type === "trash") return "Çöp Kutusu";
  if (f.type === "tag") return `#${f.tag}`;
  if (f.type === "folder") {
    const found = getActiveFolders().find((x) => x.id === f.folderId);
    return found ? found.name : "Klasör";
  }
  return "Notlar";
}

async function createNote() {
  const general = await ensureGeneralFolder();
  const activeFolderIds = new Set(getActiveFolders().map((f) => f.id));
  const targetFolderId =
    state.filter.type === "folder" && activeFolderIds.has(state.filter.folderId)
      ? state.filter.folderId
      : general.id;

  const note = {
    id: crypto.randomUUID(),
    folderId: targetFolderId,
    title: "",
    body: "",
    tags: state.filter.type === "tag" ? [state.filter.tag] : [],
    attachments: [],
    isPinned: state.filter.type === "pinned",
    updatedAt: Date.now(),
    deletedAt: null
  };
  if (state.filter.type === "trash") state.filter = { type: "all" };
  state.notes.unshift(note);
  state.selectedNoteId = note.id;
  state.mobilePane = "editor";
  await saveLocalNote(note, true);
  scheduleSync();
  render();
  document.getElementById("note-title-input")?.focus();
}

async function persistNote(note, rerenderAll = false) {
  note.updatedAt = Date.now();
  await saveLocalNote(note, true);
  scheduleSync();
  if (rerenderAll) {
    render();
  } else {
    const cardTitle = document.querySelector(`[data-card-title="${note.id}"]`);
    if (cardTitle) cardTitle.textContent = note.title.trim() || "Başlıksız Not";
    const cardExcerpt = document.querySelector(`[data-card-excerpt="${note.id}"]`);
    if (cardExcerpt) cardExcerpt.textContent = stripMarkdown(note.body);
    const stats = document.getElementById("vela-word-stats");
    if (stats) stats.textContent = `${wordCount(note.body)} kelime, ${note.body.length} karakter`;
  }
}

function countMarkdownTasks(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  let inCode = false;
  let total = 0;
  let done = 0;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+/);
    if (match) {
      total++;
      if (match[1].toLowerCase() === "x") done++;
    }
  }
  return { total, done };
}

function renderTaskProgressHtml(body) {
  const { total, done } = countMarkdownTasks(body);
  const ratio = total > 0 ? done / total : 0;
  const pct = Math.round(ratio * 100);
  const isComplete = total > 0 && done === total;
  const label = isComplete
    ? `Tüm görevler tamamlandı (${done}/${total})`
    : `${done} / ${total} görev tamamlandı`;

  return `
    <div id="vela-task-progress" class="task-progress-strip ${total === 0 ? "is-empty" : ""} ${isComplete ? "is-complete" : ""}" role="status" aria-live="polite">
      <div class="task-progress-head">
        <span class="task-progress-label">${ICONS.check}<span id="vela-task-progress-label">${label}</span></span>
        <span id="vela-task-progress-pct" class="task-progress-pct">%${pct}</span>
      </div>
      <div class="task-progress-track">
        <div id="vela-task-progress-fill" class="task-progress-fill" style="transform:scaleX(${ratio});"></div>
      </div>
    </div>
  `;
}

function updateTaskProgressBar(body, celebrateIfJustCompleted = false) {
  const strip = document.getElementById("vela-task-progress");
  if (!strip) return;
  const { total, done } = countMarkdownTasks(body);
  const ratio = total > 0 ? done / total : 0;
  const pct = Math.round(ratio * 100);
  const wasComplete = strip.classList.contains("is-complete");
  const isComplete = total > 0 && done === total;

  strip.classList.toggle("is-empty", total === 0);
  strip.classList.toggle("is-complete", isComplete);

  const labelEl = document.getElementById("vela-task-progress-label");
  if (labelEl) {
    labelEl.textContent = isComplete
      ? `Tüm görevler tamamlandı (${done}/${total})`
      : `${done} / ${total} görev tamamlandı`;
  }
  const pctEl = document.getElementById("vela-task-progress-pct");
  if (pctEl) pctEl.textContent = `%${pct}`;
  const fillEl = document.getElementById("vela-task-progress-fill");
  if (fillEl) fillEl.style.transform = `scaleX(${ratio})`;

  if (celebrateIfJustCompleted && isComplete && !wasComplete) {
    strip.classList.remove("is-just-completed");
    void strip.offsetWidth;
    strip.classList.add("is-just-completed");
    setTimeout(() => strip.classList.remove("is-just-completed"), 620);
  }
}

function spawnTaskSparks(checkbox) {
  if (!checkbox || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const rect = checkbox.getBoundingClientRect();
  if (!rect.width && !rect.height) return;

  const burst = document.createElement("div");
  burst.className = "vela-task-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${rect.left + rect.width / 2}px`;
  burst.style.top = `${rect.top + rect.height / 2}px`;

  const sparks = [
    { angle: "-35deg", dist: "18px", color: "var(--task-ink-spark-a)", dash: true },
    { angle: "25deg", dist: "17px", color: "var(--task-ink-spark-b)", dash: false },
    { angle: "85deg", dist: "19px", color: "var(--task-ink-spark-a)", dash: true },
    { angle: "145deg", dist: "17px", color: "var(--task-ink-spark-b)", dash: false },
    { angle: "205deg", dist: "18px", color: "var(--task-ink-spark-a)", dash: true },
    { angle: "265deg", dist: "16px", color: "var(--task-ink-spark-b)", dash: false }
  ];

  for (const s of sparks) {
    const dot = document.createElement("span");
    dot.className = `vela-task-spark${s.dash ? " is-dash" : ""}`;
    dot.style.setProperty("--spark-angle", s.angle);
    dot.style.setProperty("--spark-dist", s.dist);
    dot.style.setProperty("--spark-color", s.color);
    burst.appendChild(dot);
  }

  document.body.appendChild(burst);
  setTimeout(() => burst.remove(), 480);

  if (typeof navigator.vibrate === "function") {
    try { navigator.vibrate(8); } catch {}
  }
}

function syncTaskItemStates(richEditor) {
  if (!richEditor) return;
  richEditor.querySelectorAll("li.task-item").forEach((li) => {
    const cb = li.querySelector('input[type="checkbox"]');
    if (!cb) {
      li.classList.remove("task-item", "is-done", "task-just-checked");
    } else {
      li.classList.toggle("is-done", Boolean(cb.checked));
    }
  });
}

function pulseToolbarButton(cmd) {
  const btn = document.querySelector(`.md-toolbar [data-fmt="${cmd}"]`);
  if (!btn) return;
  btn.classList.remove("is-triggered");
  void btn.offsetWidth;
  btn.classList.add("is-triggered");
  setTimeout(() => btn.classList.remove("is-triggered"), 220);
}

function findRichAncestor(node, richRoot, predicate) {
  let cur = node && node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  while (cur && cur !== richRoot && richRoot.contains(cur)) {
    if (predicate(cur)) return cur;
    cur = cur.parentElement;
  }
  return null;
}

function updateToolbarActiveStates() {
  const rich = document.getElementById("note-rich-editor");
  const buttons = document.querySelectorAll(".md-toolbar [data-fmt]");
  if (!buttons.length) return;

  if (!rich || state.viewMode !== "rich") {
    buttons.forEach((b) => b.classList.remove("active"));
    return;
  }

  const sel = window.getSelection();
  const anchor = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
  const inside = Boolean(anchor && rich.contains(anchor));

  const active = {
    bold: inside && document.queryCommandState("bold"),
    italic: inside && document.queryCommandState("italic"),
    h2: inside && Boolean(findRichAncestor(anchor, rich, (el) => el.tagName === "H2")),
    task: inside && Boolean(findRichAncestor(anchor, rich, (el) => el.tagName === "LI" && el.classList.contains("task-item"))),
    list:
      inside &&
      Boolean(
        findRichAncestor(anchor, rich, (el) => el.tagName === "LI" && !el.classList.contains("task-item"))
      ),
    quote: inside && Boolean(findRichAncestor(anchor, rich, (el) => el.tagName === "BLOCKQUOTE")),
    code: inside && Boolean(findRichAncestor(anchor, rich, (el) => el.tagName === "CODE" || el.tagName === "PRE"))
  };

  buttons.forEach((btn) => {
    btn.classList.toggle("active", Boolean(active[btn.dataset.fmt]));
  });
}

function applyRichCommand(cmd) {
  const note = getSelectedNote();
  if (!note || note.deletedAt !== null) return;
  pulseToolbarButton(cmd);

  if (state.viewMode === "markdown") {
    const el = document.getElementById("note-body-input");
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const rawSelected = note.body.slice(start, end);
    let replacement = "";

    if (cmd === "bold") {
      const txt = rawSelected || "kalın";
      replacement = `**${txt}**`;
    } else if (cmd === "italic") {
      const txt = rawSelected || "italik";
      replacement = `*${txt}*`;
    } else if (cmd === "h2") {
      const lines = (rawSelected || "Başlık").split("\n");
      replacement = lines.map((l) => (l.trim() ? `## ${l.replace(/^#+\s*/, "")}` : "")).join("\n");
    } else if (cmd === "task") {
      const lines = (rawSelected || "Yapılacak görev").split("\n");
      replacement = lines.map((l) => (l.trim() ? `- [ ] ${l.replace(/^\s*[-*+]\s+(\[[ xX]\]\s+)?/, "")}` : "")).join("\n");
    } else if (cmd === "list") {
      const lines = (rawSelected || "Madde").split("\n");
      replacement = lines.map((l) => (l.trim() ? `- ${l.replace(/^\s*[-*+]\s+/, "")}` : "")).join("\n");
    } else if (cmd === "quote") {
      const lines = (rawSelected || "Alıntı").split("\n");
      replacement = lines.map((l) => (l.trim() ? `> ${l.replace(/^>\s*/, "")}` : ">")).join("\n");
    } else if (cmd === "code") {
      const txt = rawSelected || "kod";
      replacement = txt.includes("\n") ? "```\n" + txt + "\n```" : `\`${txt}\``;
    } else {
      return;
    }

    note.body = note.body.slice(0, start) + replacement + note.body.slice(end);
    el.value = note.body;
    updateTaskProgressBar(note.body, false);
    void persistNote(note, false);
    el.focus();
    el.setSelectionRange(start, start + replacement.length);
    return;
  }

  const rich = document.getElementById("note-rich-editor");
  if (!rich) return;
  rich.focus();

  const sel = window.getSelection();
  const hasRange = sel && sel.rangeCount > 0 && rich.contains(sel.anchorNode);
  const selectedText = hasRange ? sel.toString() : "";
  const trimmedSel = selectedText.trim();
  const anchorNode = hasRange ? sel.anchorNode : null;

  if (cmd === "bold") {
    document.execCommand("bold", false);
  } else if (cmd === "italic") {
    document.execCommand("italic", false);
  } else if (cmd === "h2") {
    const existingH2 = findRichAncestor(anchorNode, rich, (el) => el.tagName === "H2");
    document.execCommand("formatBlock", false, existingH2 ? "p" : "h2");
  } else if (cmd === "task") {
    const existingTask = findRichAncestor(anchorNode, rich, (el) => el.tagName === "LI" && el.classList.contains("task-item"));
    if (existingTask && !trimmedSel.includes("\n") && (!trimmedSel || trimmedSel === existingTask.textContent.trim())) {
      const p = document.createElement("p");
      p.textContent = existingTask.textContent.trim();
      const ul = existingTask.parentElement;
      existingTask.remove();
      if (ul && ul.children.length === 0) ul.replaceWith(p);
      else if (ul) ul.after(p);
    } else {
      const lines = (trimmedSel || "Yapılacak görev")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const html = `<ul>${lines
        .map((line) => `<li class="task-item"><input type="checkbox">${escapeHtml(line)}</li>`)
        .join("")}</ul>`;
      document.execCommand("insertHTML", false, html);
    }
  } else if (cmd === "list") {
    const existingLi = findRichAncestor(anchorNode, rich, (el) => el.tagName === "LI" && !el.classList.contains("task-item"));
    if (existingLi && !trimmedSel.includes("\n")) {
      document.execCommand("insertUnorderedList", false);
    } else if (trimmedSel) {
      const lines = trimmedSel
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const html = `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`;
      document.execCommand("insertHTML", false, html);
    } else {
      document.execCommand("insertUnorderedList", false);
    }
  } else if (cmd === "quote") {
    const existingQuote = findRichAncestor(anchorNode, rich, (el) => el.tagName === "BLOCKQUOTE");
    if (existingQuote && !trimmedSel.includes("\n")) {
      const p = document.createElement("p");
      p.innerHTML = existingQuote.innerHTML;
      existingQuote.replaceWith(p);
    } else if (trimmedSel) {
      const html = `<blockquote>${escapeHtml(trimmedSel).replace(/\r?\n/g, "<br>")}</blockquote>`;
      document.execCommand("insertHTML", false, html);
    } else {
      document.execCommand("formatBlock", false, "blockquote");
    }
  } else if (cmd === "code") {
    const existingCode = findRichAncestor(anchorNode, rich, (el) => el.tagName === "CODE" || el.tagName === "PRE");
    if (existingCode && !trimmedSel.includes("\n")) {
      const textNode = document.createTextNode(existingCode.textContent || "");
      const targetEl = existingCode.parentElement?.tagName === "PRE" ? existingCode.parentElement : existingCode;
      targetEl.replaceWith(textNode);
    } else if (selectedText.includes("\n")) {
      document.execCommand("insertHTML", false, `<pre><code>${escapeHtml(selectedText)}</code></pre><p><br></p>`);
    } else {
      const text = trimmedSel || "kod";
      document.execCommand("insertHTML", false, `<code>${escapeHtml(text)}</code>&nbsp;`);
    }
  }

  note.body = htmlToMarkdown(rich);
  syncTaskItemStates(rich);
  updateTaskProgressBar(note.body, false);
  void persistNote(note, false);
  updateToolbarActiveStates();
}

async function handleFileAttach(fileList) {
  const note = getSelectedNote();
  if (!note || note.deletedAt !== null || !fileList || fileList.length === 0) return;

  note.attachments = Array.isArray(note.attachments) ? [...note.attachments] : [];

  for (const file of Array.from(fileList)) {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      alert(`"${file.name}" 4 MB sınırını aşıyor.`);
      continue;
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    note.attachments.push({
      id: crypto.randomUUID(),
      name: file.name,
      mime: file.type || "application/octet-stream",
      size: file.size,
      dataUrl
    });
  }

  await persistNote(note, true);
}

async function openMcpModal() {
  state.mcpOpen = true;
  state.mcpFreshToken = null;
  if (state.vaultKey) {
    state.mcpVaultKeyB64 = await exportVaultKeyBase64(state.vaultKey);
  }
  render();
  try {
    const res = await listMcpTokens(state.session.serverUrl, state.session.token);
    state.mcpTokens = res.tokens || [];
    render();
  } catch {
    state.mcpTokens = [];
  }
}

function getMcpConfigSnippet(client) {
  const serverUrl = state.session?.serverUrl || window.location.origin;
  const token = state.mcpFreshToken || "<OLUSTURDUGUNUZ_MCP_TOKEN>";
  const vaultKey = state.mcpVaultKeyB64 || "<VAULT_KEY>";

  if (client === "antigravity" || client === "claude") {
    return JSON.stringify(
      {
        mcpServers: {
          "vela-notes": {
            command: "/home/ahmet/noteapp/bin/vela-mcp",
            env: {
              VELA_SERVER_URL: serverUrl,
              VELA_MCP_TOKEN: token,
              VELA_VAULT_KEY: vaultKey
            }
          }
        }
      },
      null,
      2
    );
  }

  return `[mcp_servers.vela_notes]
command = "/home/ahmet/noteapp/bin/vela-mcp"

[mcp_servers.vela_notes.env]
VELA_SERVER_URL = "${serverUrl}"
VELA_MCP_TOKEN = "${token}"
VELA_VAULT_KEY = "${vaultKey}"`;
}

function renderAuthScreen() {
  const root = document.getElementById("vela-root");
  root.innerHTML = `
    <div class="auth-page">
      <div class="auth-card">
        <div style="margin-bottom:14px;">
          <a href="/" style="font-size:12px; color:var(--text-muted); text-decoration:none; font-weight:500;">← Ana Sayfa</a>
        </div>
        <div class="brand-row">
          <div class="brand-badge">V</div>
          <div>
            <h1 class="auth-title">Vela Notes</h1>
            <p class="auth-sub">Notlarına erişmek için hesabına giriş yap veya profil oluştur</p>
          </div>
        </div>

        <a href="/auth/google" class="btn-google">
          ${ICONS.google}
          <span>Google ile Devam Et</span>
        </a>

        <div class="auth-divider">veya e-posta ile</div>

        <div class="segmented">
          <button type="button" id="tab-login" class="${state.authTab === "login" ? "active" : ""}">Giriş Yap</button>
          <button type="button" id="tab-register" class="${state.authTab === "register" ? "active" : ""}">Profil Oluştur</button>
        </div>

        <form id="auth-form">
          ${
            state.authTab === "register"
              ? `<div class="field">
                   <label for="auth-name">Ad Soyad</label>
                   <input id="auth-name" type="text" required autocomplete="name" placeholder="Adınız Soyadınız">
                 </div>`
              : ""
          }
          <div class="field">
            <label for="auth-email">E-posta</label>
            <input id="auth-email" type="email" required autocomplete="email" placeholder="ad@ornek.com">
          </div>
          <div class="field">
            <label for="auth-password">Parola</label>
            <input id="auth-password" name="password" type="password" required minlength="8" autocomplete="${state.authTab === "register" ? "new-password" : "current-password"}" placeholder="${state.authTab === "register" ? "En az 8 karakter, büyük/küçük harf ve rakam" : "Parolanız"}">
          </div>
          ${
            state.authTab === "register"
              ? `<div class="field">
                   <label for="auth-password-confirmation">Parola Tekrar</label>
                   <input id="auth-password-confirmation" name="password_confirmation" type="password" required minlength="8" autocomplete="new-password" placeholder="Parolanızı tekrar yazın">
                 </div>
                 <div id="pw-check-panel" class="pw-panel" aria-live="polite">
                   <div class="pw-meter-head">
                     <span>Parola güvenliği</span>
                     <span id="pw-strength-label">Parola girin</span>
                   </div>
                   <div class="pw-meter-track">
                     <div id="pw-strength-fill" class="pw-meter-fill"></div>
                   </div>
                   <ul class="pw-rules">
                     <li class="pw-rule" data-pw-rule="length"><span class="pw-rule-dot"></span>En az 8 karakter</li>
                     <li class="pw-rule" data-pw-rule="upper"><span class="pw-rule-dot"></span>1 büyük harf</li>
                     <li class="pw-rule" data-pw-rule="lower"><span class="pw-rule-dot"></span>1 küçük harf</li>
                     <li class="pw-rule" data-pw-rule="digit"><span class="pw-rule-dot"></span>1 rakam</li>
                     <li class="pw-rule" data-pw-rule="match" style="grid-column: 1 / -1;"><span class="pw-rule-dot"></span>Parolalar eşleşiyor</li>
                   </ul>
                 </div>`
              : ""
          }

          ${state.authError ? `<div class="error-box">${escapeHtml(state.authError)}</div>` : ""}

          <button type="submit" class="btn-primary" ${state.authLoading ? "disabled" : ""}>
            ${
              state.authLoading
                ? "Şifreli kasa açılıyor..."
                : state.authTab === "register"
                  ? "Profil Oluştur ve Başla"
                  : "Giriş Yap"
            }
          </button>
        </form>

        <div class="auth-footer">
          Notların cihazında uçtan uca şifrelenir. Kişisel profilin olmadan not çalışma alanına erişilemez.
        </div>
      </div>
    </div>
  `;

  document.getElementById("tab-login").onclick = () => {
    state.authTab = "login";
    state.authError = null;
    render();
  };
  document.getElementById("tab-register").onclick = () => {
    state.authTab = "register";
    state.authError = null;
    render();
  };
  const authForm = document.getElementById("auth-form");
  if (state.authTab === "register") {
    authForm.addEventListener("input", (ev) => {
      const targetId = ev.target?.id;
      if (targetId === "auth-password" || targetId === "auth-password-confirmation") {
        updatePasswordChecklistDom();
      }
    });
    updatePasswordChecklistDom();
  }

  authForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    const confirmationInput = document.getElementById("auth-password-confirmation");
    const passwordConfirmation = confirmationInput ? confirmationInput.value : password;
    const nameInput = document.getElementById("auth-name");
    const name = nameInput ? nameInput.value.trim() : "";

    if (state.authTab === "register") {
      const check = evaluatePassword(password, passwordConfirmation);
      if (!check.valid) {
        state.authError = check.error;
        const existingErr = authForm.querySelector(".error-box");
        if (existingErr) {
          existingErr.textContent = check.error;
        } else {
          const submitBtn = authForm.querySelector('button[type="submit"]');
          const box = document.createElement("div");
          box.className = "error-box";
          box.textContent = check.error;
          submitBtn.before(box);
        }
        updatePasswordChecklistDom();
        return;
      }
    }

    state.authLoading = true;
    state.authError = null;
    render();

    try {
      const serverUrl = window.location.origin;
      const res =
        state.authTab === "register"
          ? await registerAccount(serverUrl, email, password, name, passwordConfirmation)
          : await loginAccount(serverUrl, email, password);

      state.vaultKey = await deriveVaultKey(password, res.user.kdf_salt);
      state.session = {
        mode: "vps",
        serverUrl,
        token: res.token,
        user: res.user
      };
      state.authLoading = false;
      await bootstrapWorkspace();
    } catch (err) {
      state.authError = err.message || "Giriş yapılamadı";
      state.authLoading = false;
      render();
    }
  };
}

function renderWorkspace() {
  const root = document.getElementById("vela-root");
  const activeFolders = getActiveFolders();
  const folderMap = new Map(activeFolders.map((f) => [f.id, f]));
  const counts = getCounts();
  const filtered = getFilteredNotes();
  const note = getSelectedNote();
  const isTrash = state.filter.type === "trash";
  const isNoteTrashed = note && note.deletedAt !== null;
  const collapsed = state.sidebarCollapsed;

  root.innerHTML = `
    <div class="shell" data-mobile-pane="${state.mobilePane}">
      <aside class="sidebar ${collapsed ? "collapsed" : ""}">
        <div class="sidebar-head">
          <button type="button" id="btn-logo-collapse" class="logo-toggle-btn" title="${collapsed ? "Sol paneli genişlet" : "Sol paneli küçült"}" aria-label="${collapsed ? "Sol paneli genişlet" : "Sol paneli küçült"}">
            <span class="brand-badge sm">V</span>
            <span class="logo-text">Vela Notes</span>
          </button>
          <button type="button" id="btn-mobile-close-sidebar" class="icon-btn mobile-only-btn" title="Not listesine dön" aria-label="Not listesine dön">
            Notlar →
          </button>
        </div>

        <nav class="sidebar-nav">
          <button type="button" class="nav-item ${state.filter.type === "all" ? "active" : ""}" data-nav="all" title="Tüm Notlar">
            <span class="nav-item-left">${ICONS.all}<span class="nav-item-label">Tüm Notlar</span></span>
            <span class="count">${counts.all || ""}</span>
          </button>
          <button type="button" class="nav-item ${state.filter.type === "pinned" ? "active" : ""}" data-nav="pinned" title="Sabitlenenler">
            <span class="nav-item-left">${ICONS.pin}<span class="nav-item-label">Sabitlenenler</span></span>
            <span class="count">${counts.pinned || ""}</span>
          </button>
          <button type="button" class="nav-item ${state.filter.type === "trash" ? "active" : ""}" data-nav="trash" title="Çöp Kutusu">
            <span class="nav-item-left">${ICONS.trash}<span class="nav-item-label">Çöp Kutusu</span></span>
            <span class="count">${counts.trash || ""}</span>
          </button>

          ${collapsed ? `<div class="rail-divider"></div>` : ""}

          <div class="nav-section-head">
            <span>Klasörler</span>
            <button type="button" id="btn-toggle-folder" title="Yeni klasör" style="font-size:15px; color:var(--text-muted);">+</button>
          </div>

          ${
            !collapsed && state.addingFolder
              ? `
            <form id="folder-form" style="margin:4px 0 10px; padding:10px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-subtle); box-shadow:var(--shadow-soft);">
              <input id="new-folder-name" type="text" placeholder="Klasör adı..." style="width:100%; padding:6px 9px; border-radius:8px; border:1px solid var(--border-subtle); background:var(--bg-list); font-size:12.5px; margin-bottom:8px;">
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <div style="display:flex; gap:6px;">
                  ${FOLDER_COLORS.map(
                    (c) =>
                      `<button type="button" data-fcolor="${c}" style="width:15px; height:15px; border-radius:50%; background:${c}; outline:${state.newFolderColor === c ? "2px solid var(--text-primary)" : "none"}; outline-offset:1.5px;"></button>`
                  ).join("")}
                </div>
                <button type="submit" style="padding:4px 10px; border-radius:8px; background:var(--accent); color:#fff; font-size:12px; font-weight:600;">Ekle</button>
              </div>
            </form>`
              : ""
          }

          ${activeFolders
            .map((f) => {
              const active = state.filter.type === "folder" && state.filter.folderId === f.id;
              const c = counts.byFolder[f.id] || 0;
              return `
              <button type="button" class="nav-item ${active ? "active" : ""}" data-folder="${f.id}" title="${escapeHtml(f.name)}">
                <span class="nav-item-left">
                  <span class="folder-dot" style="background:${escapeHtml(f.color)};"></span>
                  <span class="nav-item-label">${escapeHtml(f.name)}</span>
                </span>
                <span class="count">${c || ""}</span>
              </button>`;
            })
            .join("")}

          ${
            counts.tags.length > 0
              ? `
            <div class="nav-section-head"><span>Etiketler</span></div>
            <div class="tag-cloud">
              ${counts.tags
                .map((t) => {
                  const active = state.filter.type === "tag" && state.filter.tag === t.name;
                  return `<button type="button" class="tag-pill ${active ? "active" : ""}" data-tag="${escapeHtml(t.name)}">#${escapeHtml(t.name)} ${t.count}</button>`;
                })
                .join("")}
            </div>`
              : ""
          }

          ${collapsed ? `<div class="rail-divider"></div>` : `<div class="nav-section-head"><span>Bağlantılar</span></div>`}

          <button type="button" id="btn-open-mcp" class="nav-item" title="AI & MCP Bağlantısı (Antigravity, Claude, Codex)">
            <span class="nav-item-left">${ICONS.mcp}<span class="nav-item-label">AI / MCP Bağla</span></span>
          </button>
        </nav>

        <div class="sidebar-footer">
          <div class="sync-pill" title="Şifreli eşitleme durumu">
            <span style="display:flex; align-items:center; gap:8px; overflow:hidden;">
              <span id="vela-sync-dot" class="sync-dot"></span>
              <span id="vela-sync-text" class="sync-label-text" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Şifreli ve güncel</span>
            </span>
            <button type="button" id="btn-sync-now" class="rail-hide" title="Şimdi senkronize et" style="color:var(--text-secondary); display:inline-flex;">${ICONS.sync}</button>
          </div>

          <div class="footer-row">
            ${
              collapsed
                ? `<button type="button" id="btn-quick-theme" class="icon-btn" title="Tema değiştir">${document.documentElement.classList.contains("dark") ? ICONS.sun : ICONS.moon}</button>`
                : `<div class="theme-group">
                     <button type="button" data-theme="light" class="${state.theme === "light" ? "active" : ""}" title="Açık">${ICONS.sun}</button>
                     <button type="button" data-theme="dark" class="${state.theme === "dark" ? "active" : ""}" title="Koyu">${ICONS.moon}</button>
                     <button type="button" data-theme="system" class="${state.theme === "system" ? "active" : ""}" title="Sistem">Oto</button>
                   </div>`
            }
            <button type="button" id="btn-signout" class="icon-btn" title="Çıkış Yap (${escapeHtml(state.session?.user?.email || "")})">
              ${ICONS.logout}
              <span class="rail-hide">Çıkış</span>
            </button>
          </div>
        </div>
      </aside>

      <section id="list-pane" class="list-pane" style="width:${clampListWidth(state.listWidth)}px;">
        <div class="list-head">
          <div class="list-title-row">
            <div style="display:flex; align-items:center; gap:8px; min-width:0;">
              <button type="button" id="btn-mobile-menu" class="icon-btn mobile-only-btn" style="padding:6px; margin-left:-4px;" title="Menü ve klasörler" aria-label="Menüyü aç">
                ${ICONS.menu}
              </button>
              <h2 class="list-title" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(getFilterTitle())}</h2>
              <span style="font-size:12px; color:var(--text-muted);">${filtered.length}</span>
            </div>
            ${
              !isTrash
                ? `<button type="button" id="btn-new-note" class="btn-new">+ Yeni</button>`
                : filtered.length > 0
                  ? `<button type="button" id="btn-empty-trash" class="btn-danger-soft" title="Çöp kutusundaki tüm notları kalıcı sil">${ICONS.trash} Boşalt</button>`
                  : ""
            }
          </div>
          <button type="button" id="btn-open-search" class="search-trigger">
            <span style="display:inline-flex; align-items:center; gap:7px;">${ICONS.search} Notlarda ara...</span>
            <span class="kbd">⌘K</span>
          </button>
        </div>

        <div class="list-scroll">
          ${
            filtered.length === 0
              ? `<div class="empty-state" style="padding:48px 16px;">
                   <p style="font-size:13.5px; margin:0 0 12px;">${isTrash ? "Çöp kutusu boş" : "Henüz not yok"}</p>
                   ${!isTrash ? `<button type="button" id="btn-empty-new" class="btn-soft">İlk notunu oluştur</button>` : ""}
                 </div>`
              : filtered
                  .map((n) => {
                    const active = n.id === state.selectedNoteId;
                    const fld = n.folderId ? folderMap.get(n.folderId) : null;
                    const attCount = Array.isArray(n.attachments) ? n.attachments.length : 0;
                    return `
                    <button type="button" class="note-card ${active ? "active" : ""}" data-note-id="${n.id}">
                      <div class="note-card-title">
                        <span data-card-title="${n.id}" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(n.title.trim() || "Başlıksız Not")}</span>
                        <span style="display:inline-flex; align-items:center; gap:4px; shrink:0;">
                          ${attCount > 0 ? `<span style="color:var(--text-muted); display:inline-flex;" title="${attCount} dosya">${ICONS.attach}</span>` : ""}
                          ${n.isPinned ? `<span style="color:var(--amber); display:inline-flex;" title="Sabitli">${ICONS.pin}</span>` : ""}
                        </span>
                      </div>
                      <p class="note-card-excerpt" data-card-excerpt="${n.id}">${escapeHtml(stripMarkdown(n.body))}</p>
                      <div class="note-card-meta">
                        <span style="display:flex; align-items:center; gap:5px; overflow:hidden;">
                          ${fld ? `<span style="display:inline-flex; align-items:center; gap:4px;"><span class="folder-dot" style="width:6px; height:6px; background:${escapeHtml(fld.color)};"></span>${escapeHtml(fld.name)}</span>` : ""}
                          ${(n.tags || []).slice(0, 2).map((t) => `<span class="chip-mini">#${escapeHtml(t)}</span>`).join("")}
                        </span>
                        <span>${formatRelative(n.updatedAt)}</span>
                      </div>
                    </button>`;
                  })
                  .join("")
          }
        </div>
      </section>

      <div id="pane-resizer" class="pane-resizer" role="separator" aria-orientation="vertical" aria-label="Not listesi genişliğini ayarla" aria-valuemin="${MIN_LIST_WIDTH}" aria-valuemax="${MAX_LIST_WIDTH}" aria-valuenow="${clampListWidth(state.listWidth)}" tabindex="0" title="Genişliği ayarlamak için sürükle (sıfırlamak için çift tıkla)"></div>

      <main class="editor-pane">
        ${
          !note
            ? `
          <header class="editor-header mobile-only-header" style="width:100%;">
            <button type="button" id="btn-mobile-back" class="icon-btn" style="margin-left:-6px;" aria-label="Not listesine dön">
              ${ICONS.back}
              <span>Notlar</span>
            </button>
          </header>
          <div class="empty-state">
            <h3 style="margin:0 0 8px; color:var(--text-primary);">Bir not seç veya yeni bir tane oluştur</h3>
            <p style="margin:0 0 16px; font-size:13.5px;">Notların ve eklediğin dosyalar cihazında şifrelenerek saklanır.</p>
            <button type="button" id="btn-center-new" class="btn-new" style="padding:10px 18px; font-size:13.5px;">+ Yeni Not Oluştur</button>
          </div>`
            : `
          <header class="editor-header">
            <div class="editor-header-left">
              <button type="button" id="btn-mobile-back" class="icon-btn mobile-only-btn" style="padding:6px 8px; margin-left:-6px;" title="Not listesine dön" aria-label="Not listesine dön">
                ${ICONS.back}
                <span>Notlar</span>
              </button>
              <select id="note-folder-select" class="folder-select" ${isNoteTrashed ? "disabled" : ""}>
                ${activeFolders
                  .map((f) => {
                    const fallbackId = getGeneralFolder()?.id || activeFolders[0]?.id || "";
                    const effectiveId = activeFolders.some((x) => x.id === note.folderId)
                      ? note.folderId
                      : fallbackId;
                    return `<option value="${f.id}" ${effectiveId === f.id ? "selected" : ""}>${escapeHtml(f.name)}</option>`;
                  })
                  .join("")}
              </select>
              <span class="mobile-hide-label" style="font-size:12px; color:var(--text-muted); white-space:nowrap;">${formatRelative(note.updatedAt)}</span>
            </div>

            <div class="editor-controls">
              ${
                !isNoteTrashed
                  ? `
                <button type="button" id="btn-save-db" class="btn-save ${state.hasUnsavedChanges ? "dirty" : state.savedFlash ? "saved" : ""}" title="Notları şifreli olarak veritabanına kaydet (⌘S)">
                  ${state.hasUnsavedChanges ? `<span class="unsaved-dot"></span>` : ""}${state.savedFlash && !state.hasUnsavedChanges ? ICONS.check : ICONS.save}
                  <span>${state.savingToDb ? "Kaydediliyor..." : state.savedFlash && !state.hasUnsavedChanges ? "Kaydedildi" : "Kaydet"}</span>
                </button>
                <button type="button" id="btn-attach" class="icon-btn" title="Dosya veya görsel ekle (şifreli)">
                  ${ICONS.attach}
                  <span class="mobile-hide-label">Attach</span>
                </button>
                <input type="file" id="attach-file-input" multiple style="display:none;">
                <div class="theme-group">
                  <button type="button" data-view="rich" class="${state.viewMode === "rich" ? "active" : ""}">Yaz</button>
                  <button type="button" data-view="markdown" class="${state.viewMode === "markdown" ? "active" : ""}">Markdown</button>
                </div>
                <button type="button" id="btn-pin" class="icon-btn ${note.isPinned ? "pinned" : ""}" title="Sabitle">${ICONS.pin}</button>
                <button type="button" id="btn-export-md" class="icon-btn" title="Markdown (.md) indir">.md</button>
                <button type="button" id="btn-trash" class="icon-btn" title="Çöp kutusuna taşı">${ICONS.trash}</button>
              `
                  : `
                <button type="button" id="btn-restore" class="btn-new">Geri Yükle</button>
                <button type="button" id="btn-permanent-delete" class="btn-danger-soft" title="Bu notu kalıcı olarak sil">${ICONS.trash} Kalıcı Sil</button>
              `
              }
            </div>
          </header>

          ${
            isNoteTrashed
              ? `<div class="trash-notice">
                   <span>Bu not çöp kutusunda. Kalıcı olarak silindiğinde geri getirilemez.</span>
                 </div>`
              : ""
          }

          ${
            !isNoteTrashed
              ? `
            <div class="md-toolbar">
              <button type="button" class="icon-btn" data-fmt="h2" title="Başlık">H2</button>
              <button type="button" class="icon-btn" data-fmt="bold" title="Kalın (⌘B)"><strong>B</strong></button>
              <button type="button" class="icon-btn" data-fmt="italic" title="İtalik (⌘I)"><em>I</em></button>
              <button type="button" class="icon-btn" data-fmt="task" title="Görev listesi">Görev</button>
              <button type="button" class="icon-btn" data-fmt="list" title="Madde listesi">Liste</button>
              <button type="button" class="icon-btn" data-fmt="quote" title="Alıntı">Alıntı</button>
              <button type="button" class="icon-btn" data-fmt="code" title="Kod">Kod</button>
            </div>`
              : ""
          }

          <div class="editor-scroll">
            <div class="editor-inner">
              <input id="note-title-input" class="note-title-input" type="text" placeholder="Başlıksız Not" value="${escapeHtml(note.title)}" ${isNoteTrashed ? "disabled" : ""}>

              <div class="tags-bar">
                ${(note.tags || [])
                  .map(
                    (t) => `
                  <span class="tag-chip">
                    #${escapeHtml(t)}
                    ${!isNoteTrashed ? `<button type="button" data-remove-tag="${escapeHtml(t)}" style="font-size:12px; color:inherit;">×</button>` : ""}
                  </span>`
                  )
                  .join("")}
                ${
                  !isNoteTrashed
                    ? state.addingTag
                      ? `<form id="tag-form" style="display:inline;"><input id="tag-input" type="text" placeholder="etiket..." style="width:96px; padding:3px 10px; border-radius:999px; border:1px solid var(--border-subtle); background:var(--bg-hover); font-size:12px;"></form>`
                      : `<button type="button" id="btn-add-tag" class="tag-pill">+ Etiket</button>`
                    : ""
                }
              </div>

              ${
                Array.isArray(note.attachments) && note.attachments.length > 0
                  ? `
                <div class="attachments-tray">
                  ${note.attachments
                    .map((att) => {
                      const isImg = (att.mime || "").startsWith("image/");
                      return `
                      <div class="attachment-card">
                        ${isImg ? `<img src="${att.dataUrl}" alt="${escapeHtml(att.name)}" class="attachment-thumb">` : ICONS.attach}
                        <div style="min-width:0; flex:1;">
                          <div class="attachment-name" title="${escapeHtml(att.name)}">${escapeHtml(att.name)}</div>
                          <div style="font-size:10.5px; color:var(--text-muted);">${formatBytes(att.size || 0)}</div>
                        </div>
                        <a href="${att.dataUrl}" download="${escapeHtml(att.name)}" class="icon-btn" style="padding:4px;" title="İndir">${ICONS.download}</a>
                        ${!isNoteTrashed ? `<button type="button" data-remove-att="${att.id}" class="icon-btn" style="padding:4px;" title="Kaldır">×</button>` : ""}
                      </div>`;
                    })
                    .join("")}
                </div>`
                  : ""
              }

              ${renderTaskProgressHtml(note.body)}

              ${
                state.viewMode === "rich"
                  ? `<div id="note-rich-editor" class="rich-editor" contenteditable="${isNoteTrashed ? "false" : "true"}" data-placeholder="Yazmaya başla... Metni seçip B (Kalın) veya I (İtalik) uygulayabilirsin.">${note.body ? renderMarkdown(note.body) : ""}</div>`
                  : `<textarea id="note-body-input" class="note-textarea" ${isNoteTrashed ? "disabled" : ""} placeholder="Markdown olarak yaz...">${escapeHtml(note.body)}</textarea>`
              }
            </div>
          </div>

          <footer class="editor-footer">
            <span id="vela-word-stats">${wordCount(note.body)} kelime, ${note.body.length} karakter</span>
            <span id="vela-save-status" style="color:${state.hasUnsavedChanges ? "var(--amber)" : "var(--text-muted)"};">${state.hasUnsavedChanges ? "Kaydedilmemiş değişiklik var (⌘S)" : "Veritabanında güncel"}</span>
          </footer>`
        }
      </main>
    </div>

    ${state.searchOpen ? renderSearchModalHtml() : ""}
    ${state.mcpOpen ? renderMcpModalHtml() : ""}
    ${state.confirmDelete ? renderConfirmDeleteModalHtml() : ""}
    ${state.confirmUnsavedExit ? renderUnsavedExitModalHtml() : ""}
  `;

  updateSyncPill();
  bindWorkspaceEvents();
}

function renderSearchModalHtml() {
  const q = state.searchQuery.trim().toLowerCase();
  const activeNotes = state.notes.filter((n) => n.deletedAt === null);
  const matches = q
    ? activeNotes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q) ||
          (n.tags || []).some((t) => t.toLowerCase().includes(q))
      )
    : activeNotes.slice(0, 6);

  return `
    <div id="search-backdrop" class="modal-backdrop">
      <div class="modal-box" id="search-box">
        <div class="modal-input-row">
          ${ICONS.search}
          <input id="search-input" type="text" placeholder="Not başlığı, içerik veya #etiket ara..." value="${escapeHtml(state.searchQuery)}">
          <span class="kbd">ESC</span>
        </div>
        <div class="modal-list">
          ${
            matches.length === 0
              ? `<div style="padding:24px; text-align:center; font-size:13px; color:var(--text-muted);">Eşleşen not bulunamadı.</div>`
              : matches
                  .slice(0, 10)
                  .map(
                    (n) => `
                <button type="button" class="modal-item" data-search-pick="${n.id}">
                  <div style="font-size:13.5px; font-weight:600;">${escapeHtml(n.title.trim() || "Başlıksız Not")}</div>
                  <div style="font-size:12px; color:var(--text-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(stripMarkdown(n.body))}</div>
                </button>`
                  )
                  .join("")
          }
          <div style="border-top:1px solid var(--border-subtle); margin-top:8px; padding-top:8px;">
            <button type="button" id="cmd-new-note" class="modal-item" style="font-size:12.5px; color:var(--text-secondary);">+ Yeni not oluştur</button>
            <button type="button" id="cmd-backup-json" class="modal-item" style="font-size:12.5px; color:var(--text-secondary);">↓ Tüm notları JSON olarak yedekle</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderMcpModalHtml() {
  const snippet = getMcpConfigSnippet(state.mcpTab);
  return `
    <div id="mcp-backdrop" class="modal-backdrop">
      <div class="modal-box" id="mcp-box" style="max-width:640px;">
        <div class="modal-input-row" style="justify-content:space-between;">
          <div style="display:flex; align-items:center; gap:9px; font-weight:700; font-size:15px;">
            ${ICONS.mcp}
            <span>AI & MCP Bağlantısı (Antigravity · Claude · Codex)</span>
          </div>
          <button type="button" id="btn-close-mcp" class="icon-btn">×</button>
        </div>

        <div class="modal-list" style="padding:16px 20px 20px;">
          <p style="margin:0 0 14px; font-size:13px; color:var(--text-secondary); line-height:1.55;">
            Antigravity, Claude Desktop, Claude Code veya Codex üzerinden şifreli notlarını okuyabilir, arayabilir ve yeni notlar oluşturabilirsin.
          </p>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;">
            <div class="theme-group">
              <button type="button" data-mcptab="antigravity" class="${state.mcpTab === "antigravity" ? "active" : ""}">Antigravity</button>
              <button type="button" data-mcptab="claude" class="${state.mcpTab === "claude" ? "active" : ""}">Claude</button>
              <button type="button" data-mcptab="codex" class="${state.mcpTab === "codex" ? "active" : ""}">Codex</button>
            </div>
            <button type="button" id="btn-gen-mcp-token" class="btn-new">Yeni MCP Anahtarı Oluştur</button>
          </div>

          ${
            state.mcpFreshToken
              ? `<div style="padding:10px 12px; border-radius:10px; background:rgba(5,150,105,0.1); color:var(--success); font-size:12px; margin-bottom:10px;">
                   Yeni anahtar oluşturuldu ve aşağıdaki yapılandırmaya eklendi. Bu pencere kapandığında anahtar tekrar gösterilmez.
                 </div>`
              : ""
          }

          <div style="display:flex; align-items:center; justify-content:space-between; font-size:12px; color:var(--text-muted);">
            <span>${state.mcpTab === "codex" ? "~/.codex/config.toml" : state.mcpTab === "claude" ? "claude_desktop_config.json" : "mcp_config.json"}</span>
            <button type="button" id="btn-copy-mcp" class="btn-soft">Yapılandırmayı Kopyala</button>
          </div>
          <pre class="mcp-code-box" id="mcp-snippet">${escapeHtml(snippet)}</pre>

          <div style="font-size:12px; font-weight:600; color:var(--text-secondary); margin:12px 0 6px;">Aktif MCP Anahtarları (${state.mcpTokens.length})</div>
          ${
            state.mcpTokens.length === 0
              ? `<div style="font-size:12.5px; color:var(--text-muted);">Henüz MCP anahtarı oluşturulmadı.</div>`
              : state.mcpTokens
                  .map(
                    (t) => `
                <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 10px; border-radius:10px; border:1px solid var(--border-subtle); margin-bottom:6px; font-size:12.5px;">
                  <div>
                    <div style="font-weight:600;">${escapeHtml(t.name)}</div>
                    <div style="font-family:var(--font-mono); font-size:11px; color:var(--text-muted);">${escapeHtml(t.prefix)}...</div>
                  </div>
                  <button type="button" data-revoke-mcp="${t.id}" class="icon-btn" style="color:var(--danger);">İptal Et</button>
                </div>`
                  )
                  .join("")
          }
        </div>
      </div>
    </div>
  `;
}

function renderConfirmDeleteModalHtml() {
  const cfg = state.confirmDelete;
  const isEmpty = cfg.mode === "empty";
  const heading = isEmpty ? "Çöp kutusunu boşalt" : "Notu kalıcı olarak sil";
  const body = isEmpty
    ? `Çöp kutusundaki ${cfg.count} not hem cihazından hem veritabanından kalıcı olarak silinecek. Bu işlem geri alınamaz.`
    : `"${cfg.title || "Başlıksız Not"}" notu kalıcı olarak silinecek. Bu işlem geri alınamaz.`;

  return `
    <div id="confirm-del-backdrop" class="modal-backdrop">
      <div class="modal-box" id="confirm-del-box" style="max-width:440px;">
        <div class="modal-input-row" style="justify-content:space-between;">
          <span style="font-weight:700; font-size:15px; color:var(--danger);">${escapeHtml(heading)}</span>
          <button type="button" id="btn-cancel-del" class="icon-btn">×</button>
        </div>
        <div style="padding:18px 20px 20px;">
          <p style="margin:0 0 18px; font-size:13.5px; line-height:1.6; color:var(--text-secondary);">${escapeHtml(body)}</p>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" id="btn-cancel-del-2" class="btn-soft" ${state.deletingBusy ? "disabled" : ""}>Vazgeç</button>
            <button type="button" id="btn-confirm-del" class="btn-danger" ${state.deletingBusy ? "disabled" : ""}>
              ${state.deletingBusy ? "Siliniyor..." : isEmpty ? "Tümünü Kalıcı Sil" : "Kalıcı Olarak Sil"}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderUnsavedExitModalHtml() {
  return `
    <div id="unsaved-exit-backdrop" class="modal-backdrop">
      <div class="modal-box" id="unsaved-exit-box" style="max-width:460px;">
        <div class="modal-input-row" style="justify-content:space-between;">
          <span style="font-weight:700; font-size:15px; color:var(--amber);">Kaydedilmeyen değişiklikler var</span>
          <button type="button" id="btn-unsaved-cancel" class="icon-btn">×</button>
        </div>
        <div style="padding:18px 20px 20px;">
          <p style="margin:0 0 18px; font-size:13.5px; line-height:1.6; color:var(--text-secondary);">
            Çıkış yaparsanız veritabanına kaydedilmeyen değişiklikler silinecektir. Önce kaydetmek ister misiniz?
          </p>
          <div style="display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px;">
            <button type="button" id="btn-unsaved-cancel-2" class="btn-soft">Vazgeç</button>
            <button type="button" id="btn-unsaved-discard" class="btn-danger-soft">Kaydetmeden Çık</button>
            <button type="button" id="btn-unsaved-save-exit" class="btn-new">Kaydet ve Çık</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindWorkspaceEvents() {
  const btnLogoCollapse = document.getElementById("btn-logo-collapse");
  if (btnLogoCollapse) {
    btnLogoCollapse.onclick = () => {
      if (window.innerWidth <= 768) {
        state.mobilePane = "list";
      } else {
        state.sidebarCollapsed = !state.sidebarCollapsed;
      }
      render();
    };
  }

  const btnMobileCloseSidebar = document.getElementById("btn-mobile-close-sidebar");
  if (btnMobileCloseSidebar) {
    btnMobileCloseSidebar.onclick = () => {
      state.mobilePane = "list";
      render();
    };
  }

  const btnMobileMenu = document.getElementById("btn-mobile-menu");
  if (btnMobileMenu) {
    btnMobileMenu.onclick = () => {
      state.mobilePane = "sidebar";
      render();
    };
  }

  const btnMobileBack = document.getElementById("btn-mobile-back");
  if (btnMobileBack) {
    btnMobileBack.onclick = () => {
      state.mobilePane = "list";
      render();
    };
  }

  // Draggable Resizer between Panel 2 (Note List) and Panel 3 (Editor)
  const resizer = document.getElementById("pane-resizer");
  const listPane = document.getElementById("list-pane");
  if (resizer && listPane) {
    const applyWidth = (nextWidth, persist = false) => {
      const clamped = clampListWidth(nextWidth);
      state.listWidth = clamped;
      listPane.style.width = `${clamped}px`;
      resizer.setAttribute("aria-valuenow", String(clamped));
      if (persist) localStorage.setItem(LIST_WIDTH_KEY, String(clamped));
    };

    resizer.onpointerdown = (e) => {
      if (e.button !== 0 || window.innerWidth <= 768) return;
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = listPane.getBoundingClientRect().width;
      resizer.classList.add("dragging");
      document.body.classList.add("is-resizing");
      if (resizer.setPointerCapture) {
        try { resizer.setPointerCapture(e.pointerId); } catch {}
      }

      const onMove = (ev) => {
        applyWidth(startWidth + (ev.clientX - startX), false);
      };
      const onUp = () => {
        resizer.classList.remove("dragging");
        document.body.classList.remove("is-resizing");
        localStorage.setItem(LIST_WIDTH_KEY, String(state.listWidth));
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    resizer.ondblclick = () => applyWidth(DEFAULT_LIST_WIDTH, true);

    resizer.onkeydown = (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        applyWidth(state.listWidth - 16, true);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        applyWidth(state.listWidth + 16, true);
      } else if (e.key === "Home") {
        e.preventDefault();
        applyWidth(DEFAULT_LIST_WIDTH, true);
      }
    };
  }

  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.onclick = () => {
      state.filter = { type: btn.dataset.nav };
      const first = getFilteredNotes()[0];
      state.selectedNoteId = first ? first.id : null;
      state.mobilePane = "list";
      render();
    };
  });

  document.querySelectorAll("[data-folder]").forEach((btn) => {
    btn.onclick = () => {
      state.filter = { type: "folder", folderId: btn.dataset.folder };
      const first = getFilteredNotes()[0];
      state.selectedNoteId = first ? first.id : null;
      state.mobilePane = "list";
      render();
    };
  });

  document.querySelectorAll("[data-tag]").forEach((btn) => {
    btn.onclick = () => {
      state.filter = { type: "tag", tag: btn.dataset.tag };
      const first = getFilteredNotes()[0];
      state.selectedNoteId = first ? first.id : null;
      state.mobilePane = "list";
      render();
    };
  });

  document.querySelectorAll("[data-theme]").forEach((btn) => {
    btn.onclick = () => {
      state.theme = btn.dataset.theme;
      applyTheme();
      render();
    };
  });

  const btnQuickTheme = document.getElementById("btn-quick-theme");
  if (btnQuickTheme) {
    btnQuickTheme.onclick = () => {
      state.theme = document.documentElement.classList.contains("dark") ? "light" : "dark";
      applyTheme();
      render();
    };
  }

  document.querySelectorAll("[data-note-id]").forEach((btn) => {
    btn.onclick = () => {
      state.selectedNoteId = btn.dataset.noteId;
      state.mobilePane = "editor";
      render();
    };
  });

  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.onclick = () => {
      state.viewMode = btn.dataset.view;
      render();
    };
  });

  const btnOpenMcp = document.getElementById("btn-open-mcp");
  if (btnOpenMcp) btnOpenMcp.onclick = () => void openMcpModal();

  const btnToggleFolder = document.getElementById("btn-toggle-folder");
  if (btnToggleFolder) {
    btnToggleFolder.onclick = () => {
      state.addingFolder = !state.addingFolder;
      render();
      document.getElementById("new-folder-name")?.focus();
    };
  }

  document.querySelectorAll("[data-fcolor]").forEach((btn) => {
    btn.onclick = () => {
      state.newFolderColor = btn.dataset.fcolor;
      render();
      document.getElementById("new-folder-name")?.focus();
    };
  });

  const folderForm = document.getElementById("folder-form");
  if (folderForm) {
    folderForm.onsubmit = async (e) => {
      e.preventDefault();
      const name = document.getElementById("new-folder-name").value.trim();
      if (!name) return;
      const folder = { id: crypto.randomUUID(), name, color: state.newFolderColor, updatedAt: Date.now(), deletedAt: null };
      state.folders.push(folder);
      state.addingFolder = false;
      await saveLocalFolder(folder, true);
      scheduleSync();
      render();
    };
  }

  const btnNew = document.getElementById("btn-new-note");
  if (btnNew) btnNew.onclick = () => void createNote();
  const btnEmptyTrash = document.getElementById("btn-empty-trash");
  if (btnEmptyTrash) {
    btnEmptyTrash.onclick = () => {
      const trashedCount = state.notes.filter((n) => n.deletedAt !== null).length;
      if (trashedCount === 0) return;
      state.confirmDelete = { mode: "empty", count: trashedCount };
      render();
    };
  }
  const btnEmptyNew = document.getElementById("btn-empty-new");
  if (btnEmptyNew) btnEmptyNew.onclick = () => void createNote();
  const btnCenterNew = document.getElementById("btn-center-new");
  if (btnCenterNew) btnCenterNew.onclick = () => void createNote();
  const btnSync = document.getElementById("btn-sync-now");
  if (btnSync) btnSync.onclick = () => void runSync();

  async function performSignOut() {
    if (state.session?.token) {
      await logoutAccount(state.session.serverUrl, state.session.token);
    }
    await clearAllLocal();
    state.hasUnsavedChanges = false;
    state.confirmUnsavedExit = false;
    state.session = null;
    state.vaultKey = null;
    state.notes = [];
    state.folders = [];
    state.selectedNoteId = null;
    render();
  }

  const btnSignout = document.getElementById("btn-signout");
  if (btnSignout) {
    btnSignout.onclick = async () => {
      if (state.hasUnsavedChanges) {
        state.confirmUnsavedExit = true;
        render();
        return;
      }
      await performSignOut();
    };
  }

  if (state.confirmUnsavedExit) {
    const closeUnsaved = () => {
      state.confirmUnsavedExit = false;
      render();
    };
    const bd = document.getElementById("unsaved-exit-backdrop");
    const bx = document.getElementById("unsaved-exit-box");
    if (bd) bd.onclick = closeUnsaved;
    if (bx) bx.onclick = (e) => e.stopPropagation();
    const c1 = document.getElementById("btn-unsaved-cancel");
    const c2 = document.getElementById("btn-unsaved-cancel-2");
    if (c1) c1.onclick = closeUnsaved;
    if (c2) c2.onclick = closeUnsaved;
    const discardBtn = document.getElementById("btn-unsaved-discard");
    if (discardBtn) discardBtn.onclick = () => void performSignOut();
    const saveExitBtn = document.getElementById("btn-unsaved-save-exit");
    if (saveExitBtn) {
      saveExitBtn.onclick = async () => {
        await saveAllToDatabase();
        await performSignOut();
      };
    }
  }

  const btnOpenSearch = document.getElementById("btn-open-search");
  if (btnOpenSearch) {
    btnOpenSearch.onclick = () => {
      state.searchOpen = true;
      state.searchQuery = "";
      render();
      document.getElementById("search-input")?.focus();
    };
  }

  const btnSaveDb = document.getElementById("btn-save-db");
  if (btnSaveDb) btnSaveDb.onclick = () => void saveAllToDatabase();

  // Editor events
  const note = getSelectedNote();
  if (note) {
    const titleInput = document.getElementById("note-title-input");
    if (titleInput) {
      titleInput.oninput = (e) => {
        note.title = e.target.value;
        void persistNote(note, false);
      };
    }

    const richEditor = document.getElementById("note-rich-editor");
    if (richEditor) {
      syncTaskItemStates(richEditor);
      richEditor.oninput = () => {
        syncTaskItemStates(richEditor);
        note.body = htmlToMarkdown(richEditor);
        updateTaskProgressBar(note.body, false);
        void persistNote(note, false);
        updateToolbarActiveStates();
      };
      richEditor.onkeyup = () => updateToolbarActiveStates();
      richEditor.onmouseup = () => updateToolbarActiveStates();
      richEditor.onclick = () => updateToolbarActiveStates();
      richEditor.onchange = (e) => {
        if (e.target.tagName === "INPUT" && e.target.type === "checkbox") {
          const li = e.target.closest("li.task-item");
          if (li) {
            li.classList.toggle("is-done", e.target.checked);
            if (e.target.checked) {
              li.classList.remove("task-just-checked");
              void li.offsetWidth;
              li.classList.add("task-just-checked");
              setTimeout(() => li.classList.remove("task-just-checked"), 520);
              spawnTaskSparks(e.target);
            } else {
              li.classList.remove("task-just-checked");
            }
          }
          note.body = htmlToMarkdown(richEditor);
          updateTaskProgressBar(note.body, e.target.checked);
          void persistNote(note, false);
        }
      };
      richEditor.onkeydown = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
          e.preventDefault();
          applyRichCommand("bold");
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
          e.preventDefault();
          applyRichCommand("italic");
        }
      };
    }

    const bodyInput = document.getElementById("note-body-input");
    if (bodyInput) {
      bodyInput.oninput = (e) => {
        note.body = e.target.value;
        updateTaskProgressBar(note.body, false);
        void persistNote(note, false);
      };
      bodyInput.onkeydown = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
          e.preventDefault();
          applyRichCommand("bold");
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
          e.preventDefault();
          applyRichCommand("italic");
        }
      };
    }

    // Toolbar buttons: preventDefault on mousedown so editor NEVER loses selection!
    document.querySelectorAll("[data-fmt]").forEach((btn) => {
      btn.onmousedown = (e) => e.preventDefault();
      btn.onclick = () => applyRichCommand(btn.dataset.fmt);
    });

    const btnAttach = document.getElementById("btn-attach");
    const fileInput = document.getElementById("attach-file-input");
    if (btnAttach && fileInput) {
      btnAttach.onclick = () => fileInput.click();
      fileInput.onchange = (e) => {
        void handleFileAttach(e.target.files);
        e.target.value = "";
      };
    }

    document.querySelectorAll("[data-remove-att]").forEach((btn) => {
      btn.onclick = () => {
        note.attachments = (note.attachments || []).filter((a) => a.id !== btn.dataset.removeAtt);
        void persistNote(note, true);
      };
    });

    const folderSelect = document.getElementById("note-folder-select");
    if (folderSelect) {
      folderSelect.onchange = (e) => {
        const fallbackId = getGeneralFolder()?.id || getActiveFolders()[0]?.id || null;
        note.folderId = e.target.value || fallbackId;
        void persistNote(note, true);
      };
    }

    const btnPin = document.getElementById("btn-pin");
    if (btnPin) {
      btnPin.onclick = () => {
        note.isPinned = !note.isPinned;
        void persistNote(note, true);
      };
    }

    const btnTrash = document.getElementById("btn-trash");
    if (btnTrash) {
      btnTrash.onclick = () => {
        note.deletedAt = Date.now();
        note.isPinned = false;
        state.mobilePane = "list";
        void persistNote(note, true);
      };
    }

    const btnRestore = document.getElementById("btn-restore");
    if (btnRestore) {
      btnRestore.onclick = () => {
        note.deletedAt = null;
        void persistNote(note, true);
      };
    }

    const btnPermanentDelete = document.getElementById("btn-permanent-delete");
    if (btnPermanentDelete) {
      btnPermanentDelete.onclick = () => {
        state.confirmDelete = { mode: "single", noteId: note.id, title: note.title.trim() };
        render();
      };
    }

    const btnExportMd = document.getElementById("btn-export-md");
    if (btnExportMd) {
      btnExportMd.onclick = () => {
        const slug = (note.title || "not").toLowerCase().replace(/[^a-z0-9ğüşıöç\s-]/gi, "").trim().replace(/\s+/g, "-") || "not";
        downloadFile(`${slug}.md`, `# ${note.title || "Başlıksız Not"}\n\n${note.body}\n`, "text/markdown;charset=utf-8");
      };
    }

    const btnAddTag = document.getElementById("btn-add-tag");
    if (btnAddTag) {
      btnAddTag.onclick = () => {
        state.addingTag = true;
        render();
        document.getElementById("tag-input")?.focus();
      };
    }

    const tagForm = document.getElementById("tag-form");
    if (tagForm) {
      const commitTag = () => {
        const raw = document.getElementById("tag-input")?.value.trim().replace(/^#/, "").toLowerCase();
        state.addingTag = false;
        if (raw && !(note.tags || []).includes(raw)) {
          note.tags = [...(note.tags || []), raw];
          void persistNote(note, true);
        } else {
          render();
        }
      };
      tagForm.onsubmit = (e) => { e.preventDefault(); commitTag(); };
      const tagInput = document.getElementById("tag-input");
      if (tagInput) tagInput.onblur = commitTag;
    }

    document.querySelectorAll("[data-remove-tag]").forEach((btn) => {
      btn.onclick = () => {
        note.tags = (note.tags || []).filter((t) => t !== btn.dataset.removeTag);
        void persistNote(note, true);
      };
    });
  }

  // Search Modal
  if (state.searchOpen) {
    const backdrop = document.getElementById("search-backdrop");
    const box = document.getElementById("search-box");
    const input = document.getElementById("search-input");
    if (backdrop) backdrop.onclick = () => { state.searchOpen = false; render(); };
    if (box) box.onclick = (e) => e.stopPropagation();
    if (input) {
      input.oninput = (e) => {
        state.searchQuery = e.target.value;
        render();
        const next = document.getElementById("search-input");
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      };
      input.onkeydown = (e) => { if (e.key === "Escape") { state.searchOpen = false; render(); } };
    }
    document.querySelectorAll("[data-search-pick]").forEach((btn) => {
      btn.onclick = () => {
        state.selectedNoteId = btn.dataset.searchPick;
        state.searchOpen = false;
        state.mobilePane = "editor";
        render();
      };
    });
    const cmdNew = document.getElementById("cmd-new-note");
    if (cmdNew) cmdNew.onclick = () => { state.searchOpen = false; void createNote(); };
    const cmdBackup = document.getElementById("cmd-backup-json");
    if (cmdBackup) {
      cmdBackup.onclick = () => {
        downloadFile(
          `vela-notes-yedek-${new Date().toISOString().slice(0, 10)}.json`,
          JSON.stringify({ exportedAt: new Date().toISOString(), folders: getActiveFolders(), notes: state.notes.filter((n) => n.deletedAt === null) }, null, 2),
          "application/json;charset=utf-8"
        );
        state.searchOpen = false;
        render();
      };
    }
  }

  // MCP Modal
  if (state.mcpOpen) {
    const backdrop = document.getElementById("mcp-backdrop");
    const box = document.getElementById("mcp-box");
    if (backdrop) backdrop.onclick = () => { state.mcpOpen = false; render(); };
    if (box) box.onclick = (e) => e.stopPropagation();
    const closeBtn = document.getElementById("btn-close-mcp");
    if (closeBtn) closeBtn.onclick = () => { state.mcpOpen = false; render(); };
    document.querySelectorAll("[data-mcptab]").forEach((btn) => {
      btn.onclick = () => { state.mcpTab = btn.dataset.mcptab; render(); };
    });
    const genBtn = document.getElementById("btn-gen-mcp-token");
    if (genBtn) {
      genBtn.onclick = async () => {
        const res = await createMcpToken(state.session.serverUrl, state.session.token, state.mcpTab.toUpperCase());
        state.mcpFreshToken = res.token;
        state.mcpTokens = [res.record, ...state.mcpTokens];
        render();
      };
    }
    const copyBtn = document.getElementById("btn-copy-mcp");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(getMcpConfigSnippet(state.mcpTab));
        copyBtn.textContent = "Kopyalandı";
        setTimeout(() => { copyBtn.textContent = "Yapılandırmayı Kopyala"; }, 1800);
      };
    }
    document.querySelectorAll("[data-revoke-mcp]").forEach((btn) => {
      btn.onclick = async () => {
        await revokeMcpToken(state.session.serverUrl, state.session.token, btn.dataset.revokeMcp);
        state.mcpTokens = state.mcpTokens.filter((t) => t.id !== btn.dataset.revokeMcp);
        render();
      };
    });
  }

  // Permanent Trash Deletion Confirmation Modal
  if (state.confirmDelete) {
    const closeConfirm = () => {
      if (state.deletingBusy) return;
      state.confirmDelete = null;
      render();
    };
    const backdrop = document.getElementById("confirm-del-backdrop");
    const box = document.getElementById("confirm-del-box");
    if (backdrop) backdrop.onclick = closeConfirm;
    if (box) box.onclick = (e) => e.stopPropagation();
    const cancel1 = document.getElementById("btn-cancel-del");
    const cancel2 = document.getElementById("btn-cancel-del-2");
    if (cancel1) cancel1.onclick = closeConfirm;
    if (cancel2) cancel2.onclick = closeConfirm;

    const confirmBtn = document.getElementById("btn-confirm-del");
    if (confirmBtn) {
      confirmBtn.onclick = async () => {
        if (state.deletingBusy) return;
        const cfg = state.confirmDelete;
        state.deletingBusy = true;
        render();

        try {
          // Ensure pending soft-deletes are flushed before permanent delete on server
          if (syncTimer) {
            clearTimeout(syncTimer);
            syncTimer = null;
          }
          if (navigator.onLine && state.session?.token && state.vaultKey) {
            await runSync();
          }

          if (cfg.mode === "single") {
            if (navigator.onLine && state.session?.token) {
              try {
                await permanentlyDeleteNote(state.session.serverUrl, state.session.token, cfg.noteId);
              } catch (err) {
                // Ignore 404 if note was never synced to server
                if (!String(err.message || "").includes("bulunamadı")) throw err;
              }
            }
            await deleteLocalNotePermanently(cfg.noteId);
            state.notes = state.notes.filter((n) => n.id !== cfg.noteId);
            if (state.selectedNoteId === cfg.noteId) {
              const next = getFilteredNotes()[0];
              state.selectedNoteId = next ? next.id : null;
            }
            state.mobilePane = "list";
          } else if (cfg.mode === "empty") {
            const trashedIds = state.notes.filter((n) => n.deletedAt !== null).map((n) => n.id);
            if (navigator.onLine && state.session?.token) {
              await emptyTrashOnServer(state.session.serverUrl, state.session.token);
            }
            await deleteLocalNotesPermanently(trashedIds);
            state.notes = state.notes.filter((n) => n.deletedAt === null);
            state.selectedNoteId = null;
          }
        } catch (err) {
          alert(err instanceof Error ? err.message : "Kalıcı silme başarısız oldu");
        } finally {
          state.deletingBusy = false;
          state.confirmDelete = null;
          render();
        }
      };
    }
  }
}

function render() {
  if (!state.session || !state.vaultKey) {
    renderAuthScreen();
  } else {
    renderWorkspace();
  }
}

window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && state.session) {
    e.preventDefault();
    state.searchOpen = !state.searchOpen;
    state.searchQuery = "";
    render();
    if (state.searchOpen) document.getElementById("search-input")?.focus();
  } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s" && state.session) {
    e.preventDefault();
    void saveAllToDatabase();
  }
});

document.addEventListener("selectionchange", () => {
  if (state.session) updateToolbarActiveStates();
});

window.addEventListener("beforeunload", (e) => {
  if (state.session && state.hasUnsavedChanges) {
    e.preventDefault();
    e.returnValue = "Kaydedilmeyen değişiklikler silinecektir.";
  }
});

window.addEventListener("resize", () => {
  if (!state.session || window.innerWidth <= 768) return;
  const listPane = document.getElementById("list-pane");
  if (!listPane) return;
  const clamped = clampListWidth(state.listWidth);
  if (clamped !== state.listWidth) {
    state.listWidth = clamped;
    listPane.style.width = `${clamped}px`;
  }
});

window.addEventListener("online", () => void runSync());
window.addEventListener("offline", () => {
  if (state.session) {
    state.syncStatus = "offline";
    updateSyncPill();
  }
});

applyTheme();
(async () => {
  const params = new URLSearchParams(window.location.search);
  const authError = params.get("auth_error");
  if (authError === "auth0_not_configured") {
    state.authError = "Google ile giriş için AUTH0_DOMAIN, AUTH0_CLIENT_ID ve AUTH0_CLIENT_SECRET ortam değişkenlerini tanımlayın.";
    window.history.replaceState({}, "", "/app");
  } else if (authError === "google_auth_failed") {
    state.authError = "Google ile giriş tamamlanamadı. Tekrar deneyin.";
    window.history.replaceState({}, "", "/app");
  } else if (params.get("oauth") === "google") {
    window.history.replaceState({}, "", "/app");
    const handoff = await claimOAuthHandoff();
    if (handoff && handoff.token && handoff.user) {
      state.vaultKey = await deriveVaultKey(handoff.user.id, handoff.user.kdf_salt);
      state.session = {
        mode: "vps",
        serverUrl: window.location.origin,
        token: handoff.token,
        user: handoff.user
      };
      await bootstrapWorkspace();
      return;
    }
  }

  render();
})();
