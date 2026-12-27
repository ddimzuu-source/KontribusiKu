<?php

return [
    // Hanya API yang boleh diakses lintas origin.
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    // Daftar origin frontend, dipisah koma di .env: CORS_ALLOWED_ORIGINS=http://localhost:5173,https://domain-kamu
    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', env('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173'))
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // Autentikasi memakai token Bearer, bukan cookie.
    'supports_credentials' => false,
];
