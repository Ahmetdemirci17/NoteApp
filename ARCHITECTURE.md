# Vela Notes — Architecture

## Overview

Vela Notes is a **pure Ruby on Rails 8 + PostgreSQL** desktop-first Progressive Web App (PWA) with **zero Node.js / npm dependencies**. All user content (note titles, bodies, tags, and folder names) is encrypted client-side before leaving the browser using Web Crypto API (`PBKDF2-SHA256` + `AES-256-GCM`), so the VPS PostgreSQL database only stores authenticated ciphertext and random IVs.

## System Topology

```
┌─────────────────────────────────────────────────────────────┐
│  Desktop PWA Client (Native Browser ES Modules, Zero Node)  │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐  │
│  │ Soft UI /   │  │ IndexedDB    │  │ Web Crypto Vault   │  │
│  │ MD Editor   │◄►│ Local Cache  │◄►│ (AES-256-GCM)      │  │
│  └─────────────┘  └──────────────┘  └─────────┬──────────┘  │
└───────────────────────────────────────────────┼─────────────┘
                                                │ HTTPS + JWT
                                                │ (Ciphertext + IV only)
┌───────────────────────────────────────────────▼─────────────┐
│  Ruby on Rails 8 Server (Puma)                              │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │ Auth (bcrypt │  │ Sync API     │  │ PostgreSQL (VPS)  │  │
│  │ + JWT HS256) │  │ /api/sync    │◄►│ Encrypted Rows    │  │
│  └──────────────┘  └──────────────┘  └───────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Key Directories

- `app/models/` — ActiveRecord models (`User`, `Folder`, `Note`) backed by PostgreSQL.
- `app/controllers/api/` — JSON API (`HealthController`, `AuthController`, `SyncController`).
- `app/controllers/workspace_controller.rb` & `app/views/` — Desktop PWA shell, manifest (`/manifest.json`), and Service Worker (`/service-worker.js`).
- `app/assets/stylesheets/application.css` — Modern Soft UI (Apple Notes / Craft inspired) light & dark design system.
- `public/vela/` — Zero-dependency native ES modules:
  - `vault.js` — `PBKDF2-SHA256` (310,000 iterations) + `AES-256-GCM` encryption/decryption.
  - `store.js` — Native IndexedDB cache and offline sync queue.
  - `sync.js` — Encrypted push/pull delta synchronization with the Rails PostgreSQL API.
  - `markdown.js` — XSS-safe Markdown renderer with interactive task checkboxes.
  - `app.js` — 3-pane Desktop workspace, folders, tags, themes, and `Cmd/Ctrl + K` command palette.
- `db/migrate/` — PostgreSQL schema migrations (`users`, `folders`, `notes`).
