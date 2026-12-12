# Vela Notes (Ruby on Rails 8 + PostgreSQL + Masaüstü PWA)

Sıfır Node.js ile geliştirilmiş, **Ruby on Rails 8 + PostgreSQL** tabanlı, şık ve sade (**Modern Soft UI**) tasarımlı, **uçtan uca şifreli (AES-256-GCM)** masaüstü PWA not uygulaması.

## Özellikler

- **Saf Ruby on Rails 8 + PostgreSQL:** Hiç Node.js veya npm bağımlılığı yoktur. Doğrudan `DATABASE_URL` ile VPS sunucunuzdaki PostgreSQL veritabanına bağlanır.
- **Uçtan Uca Şifreleme (Zero-Knowledge E2EE):** Not başlıkları, içerikleri, etiketler ve klasör adları tarayıcıda **PBKDF2-SHA256 + AES-256-GCM** ile şifrelenir. PostgreSQL veritabanında yalnızca şifreli metin (`encrypted_payload`) ve rastgele `iv` saklanır.
- **Masaüstü PWA Deneyimi:** Chrome / Edge / Brave üzerinden tek tıkla masaüstü uygulaması olarak kurulur, çevrimdışı (IndexedDB + Service Worker) çalışır.
- **Modern Soft UI & Hibrit Markdown Editör:** 3 sütunlu masaüstü düzeni, Yaz / Böl / Önizle modları, tıklanabilir görev listeleri, Odak (Zen) modu, klasörler, `#etiketler`, sabitleme, çöp kutusu, `Cmd/Ctrl + K` komut paleti, Açık/Koyu/Sistem teması ve `.md` / `.json` dışa aktarma.

## Yerel Çalıştırma (PostgreSQL)

```bash
cd /home/ahmet/noteapp
bundle install
bin/rails db:prepare
bin/rails server -p 3000
```

Tarayıcıda `http://localhost:3000` adresini açın.

## VPS Sunucusundaki Mevcut PostgreSQL Veritabanına Bağlama

```bash
export RAILS_ENV=production
export DATABASE_URL="postgres://kullanici:parola@vps-adresiniz:5432/vela_notes_production"
export SECRET_KEY_BASE="$(bin/rails secret)"
export JWT_SECRET="$(openssl rand -hex 32)"

bin/rails db:prepare
bin/rails server -b 0.0.0.0 -p 3000
```

İsterseniz Docker ile tek komutla da ayağa kaldırabilirsiniz:
```bash
docker compose up -d --build
```

## Testler

```bash
bin/rails test
```
