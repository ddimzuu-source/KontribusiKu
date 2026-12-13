# KontribusiKu — Backend Laravel (API)

Ini adalah **overlay** untuk proyek Laravel baru. Kode di folder ini ditimpa ke atas skeleton Laravel,
lalu backend bisa dijalankan. Kontrak endpoint ada di `API.md`.

## Setup di laptop (Windows / PowerShell)

Butuh PHP ≥ 8.2, Composer, dan (opsional) XAMPP untuk MySQL.

```powershell
composer create-project laravel/laravel kontribusiku-api
cd kontribusiku-api
php artisan install:api --no-interaction      # memasang Sanctum (token Bearer)
```

Salin isi folder overlay ini ke dalam `kontribusiku-api` (timpa file yang sama):
`app/`, `bootstrap/app.php`, `config/kontribusiku.php`, `database/`, `routes/api.php`, `tests/Feature/`.

> Jangan jalankan `make:notifications-table`: migrasinya sudah ada di `database/migrations`.

Atur `.env`:

```env
# Pilihan 1 (paling cepat, tanpa XAMPP):
DB_CONNECTION=sqlite
# DB_DATABASE=/absolute/path/database/database.sqlite   (buat file kosongnya dulu)

# Pilihan 2 (MySQL dari XAMPP):
# DB_CONNECTION=mysql
# DB_HOST=127.0.0.1
# DB_PORT=3306
# DB_DATABASE=kontribusiku
# DB_USERNAME=root
# DB_PASSWORD=
```

Lalu:

```powershell
php artisan key:generate
php artisan migrate --seed
php artisan test
php artisan serve        # http://127.0.0.1:8000/api
```

Akun contoh (hanya untuk pengembangan): `admin@kontribusiku.test` (admin) dan
`anggota1@kontribusiku.test` … `anggota6@kontribusiku.test` (password `password123`).

## Aturan penting
- Bukan anggota proyek → 404. Anggota biasa pada aksi leader → 403.
- Tugas: tidak ada `priority`. Auto pin: deadline lewat atau ≤ `KK_PIN_WINDOW_DAYS` (default 3) hari.
- Pengumpulan diproses dalam transaksi + `lockForUpdate` (versi, status tidak bentrok).
- Leader tidak boleh mereview pengumpulannya sendiri.
- Point & aturan lain ada di `config/kontribusiku.php` (perlu dikonfirmasi ke dosen).

## Catatan
Kode ini ditulis tanpa dijalankan di lingkungan pembuatannya (Packagist tidak bisa diakses), jadi
jalankan `php artisan test` di laptop. Jika ada error, kirim pesannya.
