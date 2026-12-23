# KontribusiKu — Backend Laravel (API)

Backend API untuk KontribusiKu. Kontrak lengkap semua endpoint ada di `API.md`.

## Setup (repo ini)

Ikuti panduan utama di `../README.md` (folder `laravel-react/`). Ringkasannya:

```powershell
composer install
copy .env.example .env
php artisan key:generate
type nul > database\database.sqlite
php artisan migrate --seed
php artisan serve
```

Jangan jalankan `composer create-project`, karena kodenya sudah ada di repo.

Akun contoh (hanya untuk pengembangan): `admin@kontribusiku.test` (admin) dan
`anggota1@kontribusiku.test` … `anggota6@kontribusiku.test` (password `password123`).

## Aturan penting
- Bukan anggota proyek → 404. Anggota biasa pada aksi leader → 403.
- Tugas: tidak ada `priority`. Auto pin: deadline lewat atau ≤ `KK_PIN_WINDOW_DAYS` (default 3) hari.
- Pengumpulan diproses dalam transaksi + `lockForUpdate` (versi, status tidak bentrok).
- Leader tidak boleh mereview pengumpulannya sendiri.
- Point & aturan lain ada di `config/kontribusiku.php` (perlu dikonfirmasi ke dosen).

## Catatan
Tes backend (`php artisan test`) sudah lulus 20 tes. Jalankan ulang setelah setiap perubahan.
