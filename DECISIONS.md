# Technical Decisions

## 2026-12-10 — Pure Ruby on Rails 8 + PostgreSQL (Zero Node.js)
- **Decision:** Replace the initial Sinatra + SQLite + React/Vite prototype with a pure Ruby on Rails 8 application backed by PostgreSQL (`pg`) and native browser ES modules (zero Node.js / npm).
- **Rationale:** User explicitly requested a pure Rails + PostgreSQL architecture connecting directly to their VPS PostgreSQL database, with zero Node.js, delivered as an installable Desktop PWA.

## 2026-12-10 — Client-Side Zero-Knowledge E2EE in PostgreSQL
- **Decision:** Encrypt note (`title`, `body`, `tags`) and folder (`name`, `color`) payloads in the browser via Web Crypto API (`PBKDF2-SHA256` 310,000 iterations + `AES-256-GCM` with 96-bit random IV) before sending to Rails/PostgreSQL.
- **Rationale:** Ensures notes stored in the VPS PostgreSQL database remain completely unreadable even if database backups or disk storage are compromised.
