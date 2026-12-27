<?php

return [
    // Tugas belum selesai dengan deadline <= N hari ke depan (atau lewat) otomatis di-pin.
    'pin_window_days' => env('KK_PIN_WINDOW_DAYS', 3),

    // Aturan point (dapat diubah sesuai kesepakatan dengan dosen).
    'points' => [
        'approved' => 10,
        'on_time_bonus' => 5,
        'revision_penalty' => 2,
    ],

    // Domain email kampus yang boleh mendaftar, dipisah koma. Kosong = semua email boleh.
    // Contoh di .env: KK_ALLOWED_EMAIL_DOMAINS=univ.ac.id,student.univ.ac.id
    // Subdomain ikut diterima (mahasiswa.univ.ac.id cocok dengan univ.ac.id).
    'allowed_email_domains' => array_values(array_filter(array_map(
        fn (string $d) => ltrim(trim($d), '@'),
        explode(',', env('KK_ALLOWED_EMAIL_DOMAINS', ''))
    ))),

    'upload' => [
        'max_kb' => 10240,
        'mimes' => 'pdf,doc,docx,ppt,pptx,xls,xlsx,zip,png,jpg,jpeg,txt',
    ],

    'disclaimer' => 'Laporan ini membantu penilaian dan bukan penentu nilai akhir. Keputusan akhir tetap pada dosen.',
];
