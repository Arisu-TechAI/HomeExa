# HomeExa — Smart Solutions for Every Home

Platform marketplace digital berbasis web (Mobile-First & Desktop Responsive) yang menghubungkan pelanggan dengan penyedia jasa rumah tangga terverifikasi, dilengkapi sistem pemesanan lengkap, manajemen penyedia jasa, konsol verifikasi admin, serta konsultan layanan AI berbasis Gemini (`@google/genai`).

## Arsitektur & File Utama

- `appConfig.js`: Konfigurasi whitelabel terpusat (brand, tema, kontak, kategori, katalog layanan, galeri, FAQ, testimoni) yang dibaca oleh Frontend & Backend.
- `server.ts`, `server/db.ts`, `server/repository.ts`, `server/mediaStore.ts`: Express.js API server, penyimpanan SQL permanen multi-dialek (PostgreSQL / MySQL eksternal via `DATABASE_URL` atau fallback lokal `.data/pgdata`), penyimpanan file terkompresi (`/api/files/:id`), sesi login persisten, audit log aktivitas, serta integrasi `@google/genai` (`/api/recommendation`).
- `app.js`: Entry point produksi untuk cPanel Node.js Selector (mendeteksi `process.env.PORT` secara dinamis dan menyajikan `dist/` dengan SPA fallback).
- `src/`: Aplikasi React + Tailwind CSS (Plus Jakarta Sans) dengan alur lengkap Customer, Provider, dan Admin (termasuk tab Log Aktivitas).

## Pengujian Lokal & Koneksi Database Eksternal

1. Salin `.env.example` menjadi `.env` dan isi `GEMINI_API_KEY` (opsional: `ADMIN_PASSCODE`).
2. Untuk menghubungkan ke database eksternal di server sendiri (PostgreSQL atau MySQL/MariaDB), isi `DATABASE_URL` (contoh: `postgresql://user:pass@host:5432/homeexa` atau `mysql://user:pass@host:3306/homeexa`) atau variabel `DB_DIALECT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. Jika dikosongkan, sistem otomatis memakai PostgreSQL lokal di `.data/pgdata`.
3. Pasang dependensi dan jalankan mode pengembangan:
   ```bash
   npm install
   npm run dev
   ```
3. Jalankan pengujian logika bisnis dan verifikasi build produksi:
   ```bash
   npx tsx --test src/utils/marketplaceRules.test.ts
   npm run lint
   npm run build
   ```

## Panduan Deployment cPanel (Satelitweb / Node.js Selector)

1. Jalankan `npm run build` untuk menghasilkan folder `dist/` dan bundle `server.js`.
2. Unggah seluruh proyek (kecuali `node_modules`) ke direktori aplikasi di cPanel File Manager, atau tarik melalui Git Version Control.
3. Buka menu **Setup Node.js App** di cPanel:
   - **Node.js version**: pilih versi 20.x atau lebih baru.
   - **Application mode**: `Production`.
   - **Application startup file**: `app.js`.
   - **Environment Variables**: tambahkan `GEMINI_API_KEY`, `ADMIN_PASSCODE`, dan `NODE_ENV=production`.
4. Klik **Run NPM Install** pada cPanel Node.js Selector, lalu klik **Restart**.
5. Seluruh rute SPA React akan otomatis ditangani oleh catch-all handler menuju `dist/index.html` sehingga halaman tidak mengalami 404 saat di-refresh.
