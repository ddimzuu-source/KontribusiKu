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

    'upload' => [
        'max_kb' => 10240,
        'mimes' => 'pdf,doc,docx,ppt,pptx,xls,xlsx,zip,png,jpg,jpeg,txt',
    ],

    'disclaimer' => 'Laporan ini membantu penilaian dan bukan penentu nilai akhir. Keputusan akhir tetap pada dosen.',
];
