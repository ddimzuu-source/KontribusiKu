# KontribusiKu — Frontend React

## Jalankan dengan data contoh (tanpa backend)
```powershell
npm install
npm run dev
```
Buka alamat yang muncul (contoh: http://localhost:5173). Mode mock aktif secara default.
Akun contoh: `anggota1@kontribusiku.test` (leader), `anggota2@kontribusiku.test` (anggota), `admin@kontribusiku.test` (admin). Password: `password123`.

## Hubungkan ke backend Laravel
1. Salin `.env.example` menjadi `.env`, lalu ubah `VITE_USE_MOCK=false`.
2. Pastikan `VITE_API_URL` menunjuk ke `php artisan serve` (default `http://127.0.0.1:8000/api`).
3. Jalankan ulang `npm run dev`.

## Uji
```powershell
npm run build
npx vite preview --port 4173
$env:BASE="http://localhost:4173/"; node scripts/e2e.mjs
```

## Struktur
- `src/api/client.js` — satu pintu pemanggilan API (mock atau Laravel).
- `src/api/mock.js` — implementasi mock dari kontrak `API.md`.
- `src/pages/` — halaman: Dashboard, Tugas, Proyek, Laporan, Admin.
- Urutan menu: Dashboard, Tugas, Proyek, Laporan (Admin hanya untuk admin).
