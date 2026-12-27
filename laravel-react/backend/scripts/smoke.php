<?php
// Smoke test API KontribusiKu per peran (HTTP sungguhan, bukan lewat tes Laravel).
// Jalankan setelah: php artisan migrate:fresh --seed  dan  php artisan serve
// Pakai: php scripts/smoke.php [base_url]    contoh: php scripts/smoke.php http://127.0.0.1:8000/api
// Catatan: skrip ini mengubah data (membuat tugas, komentar, pesan), jadi reset sebelum tiap run.

$base = rtrim($argv[1] ?? 'http://127.0.0.1:8000/api', '/');
$pass = 0;
$fail = 0;

function req(string $method, string $path, ?string $token = null, ?array $body = null): array
{
    global $base;
    $ch = curl_init($base . $path);
    $headers = ['Accept: application/json'];
    if ($token) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    $raw = curl_exec($ch);
    if ($raw === false) {
        return [0, ['error' => curl_error($ch)]];
    }
    $code = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$code, json_decode($raw, true) ?? []];
}

function check(string $who, string $name, int $expected, array $res, ?callable $extra = null): array
{
    global $pass, $fail;
    [$code, $data] = $res;
    $ok = $code === $expected && ($extra === null || $extra($data));
    if ($ok) {
        $pass++;
        echo "PASS  [$who] $name\n";
    } else {
        $fail++;
        echo "FAIL  [$who] $name  (dapat $code, harap $expected)\n";
    }
    return $data;
}

function login(string $email): ?array
{
    [$code, $d] = req('POST', '/auth/login', null, ['email' => $email, 'password' => 'password123']);
    return $code === 200 ? ['token' => $d['token'], 'id' => $d['user']['id']] : null;
}

// ---------- Login semua peran
$admin = login('admin@kontribusiku.test');
$leader = login('anggota1@kontribusiku.test');   // Dimas, leader Proyek 1
$member = login('anggota2@kontribusiku.test');   // Falih, anggota Proyek 1
$outsider = login('anggota6@kontribusiku.test'); // Azalea, anggota Proyek 1 tapi BUKAN Proyek 2
foreach (['admin' => $admin, 'leader' => $leader, 'anggota' => $member] as $n => $u) {
    if (!$u) {
        die("Login $n gagal. Pastikan data sudah di-seed dan php artisan serve berjalan.\n");
    }
}

// ---------- Tamu (belum login)
check('tamu', 'dashboard tanpa token ditolak', 401, req('GET', '/dashboard'));
check('tamu', 'login password salah ditolak', 401, req('POST', '/auth/login', null, ['email' => 'anggota1@kontribusiku.test', 'password' => 'salah']));
check('tamu', 'daftar dengan email yang sudah ada ditolak', 422, req('POST', '/auth/register', null, [
    'name' => 'Duplikat', 'email' => 'anggota1@kontribusiku.test', 'password' => 'password123', 'password_confirmation' => 'password123',
]));

// ---------- Leader (Dimas)
$L = $leader['token'];
check('leader', 'daftar proyek menampilkan Proyek 1 sebagai leader', 200, req('GET', '/projects', $L), function ($d) {
    $list = $d['data'] ?? $d; // mendukung respons berhalaman maupun array biasa
    return count(array_filter($list, fn ($p) => $p['id'] === 1 && $p['my_role'] === 'leader')) > 0;
});
check('leader', 'laporan melihat semua anggota (scope all)', 200, req('GET', '/projects/1/report', $L), fn ($d) =>
    $d['scope'] === 'all' && count($d['members']) >= 6);
$task = check('leader', 'buat tugas baru', 201, req('POST', '/projects/1/tasks', $L, ['title' => 'Tugas smoke', 'deadline' => date('Y-m-d', strtotime('+5 days')), 'assignee_ids' => [2]]));
check('leader', 'tugas dengan penerima bukan anggota ditolak', 422, req('POST', '/projects/1/tasks', $L, ['title' => 'Salah', 'assignee_ids' => [1]]));
check('leader', 'buat tugas di proyek orang lain ditolak', 403, req('POST', '/projects/2/tasks', $L, ['title' => 'Salah']));
check('leader', 'tulis pengumuman proyek', 201, req('POST', '/projects/1/comments', $L, ['body' => 'Smoke test']));
check('leader', 'pesan chat kosong ditolak', 422, req('POST', '/projects/1/messages', $L, ['body' => '']));
check('leader', 'ubah status tugas milik anggota (boleh sebagai leader)', 200, req('PATCH', '/tasks/3/status', $L, ['status' => 'in_progress']));
check('leader', 'status diisi nilai tak dikenal ditolak', 422, req('PATCH', '/tasks/3/status', $L, ['status' => 'selesai']));
check('leader', 'leader tidak bisa menurunkan dirinya sendiri', 409, req('PATCH', "/projects/1/members/{$leader['id']}", $L, ['role' => 'member']));

// ---------- Anggota (Falih)
$M = $member['token'];
check('anggota', 'tidak bisa membuat tugas', 403, req('POST', '/projects/1/tasks', $M, ['title' => 'Curang']));
check('anggota', 'tidak bisa menulis pengumuman proyek', 403, req('POST', '/projects/1/comments', $M, ['body' => 'Curang']));
check('anggota', 'tidak bisa menambah anggota', 403, req('POST', '/projects/1/members', $M, ['user_id' => 1]));
check('anggota', 'tidak bisa mereview pengumpulan', 403, req('POST', '/submissions/1/review', $M, ['decision' => 'approved']));
check('anggota', 'tidak bisa mengubah status tugas yang bukan miliknya', 403, req('PATCH', '/tasks/3/status', $M, ['status' => 'in_progress']));
check('anggota', 'tidak bisa mengumpulkan tugas yang bukan miliknya', 403, req('POST', '/tasks/3/submissions', $M, ['type' => 'link', 'link_url' => 'https://example.com']));
check('anggota', 'tidak bisa mengumpulkan saat tugas sudah menunggu review', 409, req('POST', '/tasks/1/submissions', $M, ['type' => 'link', 'link_url' => 'https://example.com']));
check('anggota', 'laporan hanya menampilkan dirinya (scope self)', 200, req('GET', '/projects/1/report', $M), fn ($d) =>
    $d['scope'] === 'self' && count($d['members']) === 1);
check('anggota', 'bisa menulis komentar tugas', 201, req('POST', '/tasks/2/comments', $M, ['body' => 'Smoke']));
check('anggota', 'bisa membaca pengumuman proyek', 200, req('GET', '/projects/1/comments', $M));
check('anggota', 'tidak bisa membuka halaman admin', 403, req('GET', '/admin/users', $M));
check('anggota', 'tidak bisa membuka proyek yang bukan miliknya', 404, req('GET', '/projects/2', $M));

// ---------- Orang luar proyek (Azalea di Proyek 2)
$O = $outsider['token'];
check('luar', 'proyek yang bukan miliknya tidak terlihat (404)', 404, req('GET', '/projects/2', $O));
check('luar', 'laporan proyek yang bukan miliknya tidak terlihat (404)', 404, req('GET', '/projects/2/report', $O));
check('luar', 'tidak bisa mengirim chat ke proyek yang bukan miliknya', 404, req('POST', '/projects/2/messages', $O, ['body' => 'Halo']));

// ---------- Admin
$A = $admin['token'];
check('admin', 'melihat semua akun', 200, req('GET', '/admin/users', $A), fn ($d) => count($d['data']) >= 7);
check('admin', 'melihat daftar semua proyek', 200, req('GET', '/admin/projects', $A));
check('admin', 'tidak bisa menonaktifkan akunnya sendiri', 409, req('PATCH', "/admin/users/{$admin['id']}", $A, ['is_active' => false]));
check('admin', 'admin bukan anggota proyek, jadi tugas proyek tidak terbuka (404, sesuai desain)', 404, req('GET', '/projects/1/tasks', $A));

// ---------- Notifikasi & dashboard (semua peran)
check('anggota', 'notifikasi bisa dibaca', 200, req('GET', '/notifications', $M));
check('leader', 'dashboard bisa dibuka', 200, req('GET', '/dashboard', $L), fn ($d) => isset($d['stats']['tasks_review']));

echo "\n$pass lulus, $fail gagal\n";
exit($fail ? 1 : 0);