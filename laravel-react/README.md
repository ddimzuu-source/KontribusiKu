# KontribusiKu — Backend Laravel + Frontend React

Panduan utama untuk menjalankan proyek ini. Semua perintah di bawah untuk **Windows PowerShell**.

## Struktur folder
```
laravel-react/
├── backend/    API Laravel (Sanctum, SQLite atau MySQL)
│   ├── API.md  kontrak lengkap semua endpoint (baca ini untuk tahu bentuk request dan respons)
│   └── tests/  tes fitur (php artisan test)
└── frontend/   aplikasi React (Vite, react-router, mode mock atau backend)
    └── scripts/e2e.mjs  tes otomatis alur utama di browser
```
Folder PHP lama (`auth/`, `includes/`, `submissions/`, dan lainnya) berada di root repo dan tidak dipakai di sini.

## Prasyarat
- PHP 8.2 atau lebih baru (XAMPP sudah cukup, pastikan `pdo_sqlite` aktif)
- Composer
- Node.js 22
- Git

## 1. Ambil kode
```powershell
git fetch origin
git checkout feat/laravel-react
```

## 2. Jalankan backend
```powershell
cd laravel-react\backend
composer install
copy .env.example .env
php artisan key:generate
type nul > database\database.sqlite
php artisan migrate --seed
php artisan serve
```
Biarkan jendela ini terbuka. API berjalan di `http://127.0.0.1:8000/api`.

Jangan jalankan `composer create-project`, karena kodenya sudah ada di repo.

## 3. Jalankan frontend
Buka jendela PowerShell baru:
```powershell
cd laravel-react\frontend
copy .env.example .env
notepad .env
```
Ubah `VITE_USE_MOCK=true` menjadi `VITE_USE_MOCK=false`, lalu simpan. Setelah itu:
```powershell
npm install
npm run dev
```
Buka `http://localhost:5173`.

Dengan `VITE_USE_MOCK=true`, frontend memakai data contoh di browser dan tidak butuh backend. Berguna untuk mengerjakan tampilan saja.

## Akun contoh
Password semua akun: `password123` (hanya untuk pengembangan).
- Leader Proyek 1: `anggota1@kontribusiku.test`
- Anggota: `anggota2@kontribusiku.test` sampai `anggota6@kontribusiku.test`
- Admin: `admin@kontribusiku.test`

## Menjalankan tes
Backend (reset data dulu, karena tes frontend mengubah data):
```powershell
cd laravel-react\backend
php artisan migrate:fresh --seed
php artisan test
```
Frontend (dengan backend dan frontend sudah berjalan):
```powershell
cd laravel-react\frontend
npm install --no-save playwright
npx playwright install chromium
$env:REAL="1"; $env:BASE="http://localhost:5173/"; node scripts/e2e.mjs
```
Hasil yang diharapkan: `35/35 lulus` (atau jumlah yang sesuai dengan versi tes terbaru).

## Masalah umum
| Gejala | Penyebab dan solusi |
|---|---|
| `could not find driver` atau error SQLite | Aktifkan `pdo_sqlite` di `php.ini`, lalu buat ulang `database\database.sqlite` |
| `Connection refused` di browser | `php artisan serve` belum berjalan |
| Login gagal, muncul error CORS di konsol | Backend belum jalan, atau alamat `VITE_API_URL` di `.env` salah |
| Halaman tetap memakai data contoh | Di `.env` frontend masih `VITE_USE_MOCK=true`. Setelah mengubah `.env`, hentikan `npm run dev` lalu jalankan lagi |
| Port 8000 atau 5173 dipakai | Tutup proses lama, atau jalankan `php artisan serve --port=8001` dan sesuaikan `VITE_API_URL` |
| Data aneh atau tes gagal karena data lama | Jalankan `php artisan migrate:fresh --seed` |

## Minta bantuan AI
Kalau ada error, tempel pesan lengkapnya ke AI bersama potongan README ini, dan sebutkan langkah yang sedang dijalankan. Untuk pertanyaan tentang endpoint, bagian yang paling berguna ada di `backend/API.md`.

## Aturan penting
- Jangan commit `vendor/`, `node_modules/`, atau `.env`. Sudah diabaikan oleh `.gitignore`.
- Jangan langsung merge ke `main`. Kerjakan di branch sendiri, lalu buat Pull Request.
