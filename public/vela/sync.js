import { decryptJSON, encryptJSON } from "./vault.js";
import {
  clearPendingOps,
  getPendingOps,
  loadAllLocal,
  saveLocalFolder,
  saveLocalNote,
  setLastSyncAt
} from "./store.js";

function normalizeBase(url) {
  return (url || window.location.origin).trim().replace(/\/+$/, "");
}

async function apiFetch(serverUrl, path, options = {}, token = null) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${normalizeBase(serverUrl)}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Sunucu hatası (${res.status})`);
  return data;
}

export function registerAccount(serverUrl, email, password, name = "", passwordConfirmation = password) {
  return apiFetch(serverUrl, "/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      password_confirmation: passwordConfirmation,
      name
    })
  });
}

export function loginAccount(serverUrl, email, password) {
  return apiFetch(serverUrl, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export function logoutAccount(serverUrl, token) {
  return apiFetch(serverUrl, "/api/auth/logout", { method: "POST" }, token).catch(() => {});
}

export async function claimOAuthHandoff() {
  const res = await fetch("/auth/handoff", { credentials: "same-origin" });
  if (!res.ok) return null;
  return res.json();
}

export function listMcpTokens(serverUrl, token) {
  return apiFetch(serverUrl, "/api/mcp_tokens", { method: "GET" }, token);
}

export function createMcpToken(serverUrl, token, name) {
  return apiFetch(serverUrl, "/api/mcp_tokens", {
    method: "POST",
    body: JSON.stringify({ name })
  }, token);
}

export function revokeMcpToken(serverUrl, token, id) {
  return apiFetch(serverUrl, `/api/mcp_tokens/${id}`, { method: "DELETE" }, token);
}

export function permanentlyDeleteNote(serverUrl, token, noteId) {
  return apiFetch(serverUrl, `/api/notes/${encodeURIComponent(noteId)}`, { method: "DELETE" }, token);
}

export function emptyTrashOnServer(serverUrl, token) {
  return apiFetch(serverUrl, "/api/trash", { method: "DELETE" }, token);
}

export async function syncVault({ serverUrl, token, vaultKey }) {
  const local = await loadAllLocal();
  const pending = await getPendingOps();

  if (pending.length > 0) {
    const folderMap = new Map(local.folders.map((f) => [f.id, f]));
    const noteMap = new Map(local.notes.map((n) => [n.id, n]));
    const encryptedFolders = [];
    const encryptedNotes = [];

    for (const op of pending) {
      if (op.entity === "folder") {
        const f = folderMap.get(op.id.replace(/^folder:/, ""));
        if (f) {
          const { ciphertext, iv } = await encryptJSON(vaultKey, { name: f.name, color: f.color });
          encryptedFolders.push({
            id: f.id,
            encrypted_payload: ciphertext,
            iv,
            updated_at: f.updatedAt,
            deleted_at: f.deletedAt
          });
        }
      } else if (op.entity === "note") {
        const n = noteMap.get(op.id.replace(/^note:/, ""));
        if (n) {
          const { ciphertext, iv } = await encryptJSON(vaultKey, {
            title: n.title,
            body: n.body,
            tags: n.tags,
            attachments: Array.isArray(n.attachments) ? n.attachments : []
          });
          encryptedNotes.push({
            id: n.id,
            folder_id: n.folderId,
            encrypted_payload: ciphertext,
            iv,
            is_pinned: n.isPinned,
            updated_at: n.updatedAt,
            deleted_at: n.deletedAt
          });
        }
      }
    }

    if (encryptedFolders.length > 0 || encryptedNotes.length > 0) {
      await apiFetch(
        serverUrl,
        "/api/sync/push",
        {
          method: "POST",
          body: JSON.stringify({ folders: encryptedFolders, notes: encryptedNotes })
        },
        token
      );
    }

    await clearPendingOps(pending.map((p) => p.id));
  }

  const pull = await apiFetch(serverUrl, `/api/sync?since=${local.lastSyncAt}`, { method: "GET" }, token);
  const localFolderMap = new Map(local.folders.map((f) => [f.id, f]));
  const localNoteMap = new Map(local.notes.map((n) => [n.id, n]));

  for (const ef of pull.folders || []) {
    const existing = localFolderMap.get(ef.id);
    if (!existing || ef.updated_at >= existing.updatedAt) {
      const dec = await decryptJSON(vaultKey, ef.encrypted_payload, ef.iv);
      await saveLocalFolder(
        {
          id: ef.id,
          name: dec.name,
          color: dec.color || "#2563EB",
          updatedAt: ef.updated_at,
          deletedAt: ef.deleted_at
        },
        false
      );
    }
  }

  for (const en of pull.notes || []) {
    const existing = localNoteMap.get(en.id);
    if (!existing || en.updated_at >= existing.updatedAt) {
      const dec = await decryptJSON(vaultKey, en.encrypted_payload, en.iv);
      await saveLocalNote(
        {
          id: en.id,
          folderId: en.folder_id || null,
          title: dec.title || "",
          body: dec.body || "",
          tags: Array.isArray(dec.tags) ? dec.tags : [],
          attachments: Array.isArray(dec.attachments) ? dec.attachments : [],
          isPinned: Boolean(en.is_pinned),
          updatedAt: en.updated_at,
          deletedAt: en.deleted_at
        },
        false
      );
    }
  }

  await setLastSyncAt(pull.server_time);
  return loadAllLocal();
}
