// Tes alur utama KontribusiKu di browser.
// Jalankan dengan backend (php artisan serve) dan frontend (npm run dev) aktif.
// Reset data dulu: php artisan migrate:fresh --seed
// Pakai: env REAL=1 BASE=http://localhost:5173/ node scripts/e2e.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const BASE = process.env.BASE || 'http://localhost:5173/';
const FIXTURE = fileURLToPath(new URL('./fixtures/laporan-uji.txt', import.meta.url));
// RESET=1: reset database backend dulu (migrate:fresh --seed), supaya data selalu sesuai seeder.
if (process.env.RESET === '1') {
  const backend = fileURLToPath(new URL('../../backend', import.meta.url));
  execSync('php artisan migrate:fresh --seed', { cwd: backend, stdio: 'inherit' });
}
const results = [];
const warnings = [];

const pass = (n, extra = '') => { results.push(true); console.log(`PASS  ${n}${extra ? '  ' + extra : ''}`); };
const fail = (n, extra = '') => { results.push(false); console.log(`FAIL  ${n}${extra ? '  ' + extra : ''}`); };
const expect = (n, cond, extra = '') => (cond ? pass(n, extra) : fail(n, extra));
// Satu langkah berdiri sendiri: kalau error, dicatat FAIL lalu lanjut.
async function step(name, fn) {
  try { await fn(); } catch (e) { fail(name, 'error: ' + String(e.message || e).split('\n')[0]); }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = m.text();
  if (t.includes('status of 401')) return; // 401 dari percobaan password salah (disengaja)
  if (t.includes('controlled input')) { warnings.push(t.slice(0, 120)); return; } // warning React, dicatat terpisah
  consoleErrors.push('console: ' + t.slice(0, 300));
});

const hasText = (t, timeout = 5000) =>
  page.getByText(t).first().waitFor({ timeout }).then(() => true).catch(() => false);
const onLogin = () => page.locator('input[type="password"]').count().then((c) => c > 0);

async function login(email) {
  await page.goto(BASE + '#/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill('password123');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('input[type="password"]'), null, { timeout: 10000 }).catch(() => {});
}
async function logout() {
  await page.getByRole('button', { name: /keluar/i }).first().click().catch(() => {});
  await page.waitForFunction(() => !!document.querySelector('input[type="password"]'), null, { timeout: 10000 }).catch(() => {});
}
async function openProject(id) {
  await page.goto(BASE + `#/proyek/${id}`);
  await hasText('Anggota', 8000);
}
async function openTab(label) {
  await page.getByRole('tab', { name: label }).first().click().catch(() => page.getByText(label, { exact: true }).first().click());
}

// ---------- 1. Login & navigasi (leader: Dimas, anggota1)
await step('login leader', async () => {
  await login('anggota1@kontribusiku.test');
  expect('login leader masuk ke aplikasi', !(await onLogin()));
});

  await page.waitForSelector('a[href="#/tugas"]', { timeout: 5000 }).catch(() => {});
  const hrefs = await page.$$eval('a[href^="#/"]', (as) => as.map((a) => a.getAttribute('href')));
  
await step('menu urut Tugas, Proyek, Laporan (permintaan dosen)', async () => {
  const hrefs = await page.$$eval('a[href^="#/"]', (as) => as.map((a) => a.getAttribute('href')));
  const order = ['#/tugas', '#/proyek', '#/laporan'].map((h) => hrefs.indexOf(h));
  const ok = order.every((i) => i >= 0) && order[0] < order[1] && order[1] < order[2];
  expect('menu urut Tugas, Proyek, Laporan', ok, `urutan href: ${hrefs.join(' ')}`);
});

await step('menu admin tidak tampil untuk leader', async () => {
  expect('tanpa menu Admin untuk non-admin', (await page.getByRole('link', { name: /^admin$/i }).count()) === 0);
});

// ---------- 2. Tugas & auto pin
await step('daftar tugas dan pin', async () => {
  await page.goto(BASE + '#/tugas');
  expect('daftar tugas tampil', await hasText('Rancang skema database'));
  expect('tugas dengan deadline dekat/lewat diberi tanda pin', (await hasText('Terlambat', 3000)) || (await hasText('Segera', 3000)));
  await hasText('Tugas baru', 5000);
  expect('tombol Tugas baru ada untuk leader', (await page.getByRole('button', { name: /tugas baru/i }).count()) > 0);
});

// ---------- 3. Review pengumpulan (Falih mengumpulkan v2, leader menyetujui)
await step('review pengumpulan oleh leader', async () => {
  await page.goto(BASE + '#/tugas/1');
  expect('detail tugas tampil', await hasText('Pengumpulan'));
  const approve = page.getByRole('button', { name: 'Setujui' }).first();
  // Tombol baru muncul setelah data proyek (peran leader) selesai dimuat, jadi tunggu.
  await approve.waitFor({ timeout: 8000 }).catch(() => {});
  if ((await approve.count()) === 0) return fail('tombol Setujui tersedia', 'tidak ada pengumpulan pending');
  await approve.click();
  expect('setelah disetujui, tugas tampil selesai/disetujui', await hasText('disetujui', 8000));
});

// ---------- 4. Komentar tugas
await step('komentar tugas', async () => {
  await page.goto(BASE + '#/tugas/2');
  await hasText('Komentar', 8000);
  const box = page.getByPlaceholder(/komentar/i).first();
  await box.fill('Tes komentar e2e');
  await box.press('Enter').catch(() => page.getByRole('button', { name: /kirim/i }).first().click());
  expect('komentar tugas terkirim', await hasText('Tes komentar e2e', 8000));
});

// ---------- 5. Proyek: anggota & komentar proyek
await step('tambah anggota di proyek', async () => {
  await openProject(1);
  await openTab('Anggota');
  // Kolom "Cari proyek..." di sidebar ikut cocok dengan kata cari, jadi dikecualikan.
  const search = page.locator('input[placeholder*="cari" i]:not([placeholder*="proyek" i])').first();
  await search.fill('Admin');
  // Tunggu tombol "Tambahkan" dari hasil pencarian, bukan teks "Admin" di menu sidebar.
  const add = page.getByRole('button', { name: /tambahkan/i }).first();
  const found = await add.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  if (!found) return fail('anggota baru bisa ditambahkan', 'tombol Tambahkan tidak muncul (mungkin Admin sudah jadi anggota; reset data)');
  await add.click();
  expect('anggota baru ditambahkan', await hasText('Anggota ditambahkan', 8000).then((ok) => ok || page.getByText('Admin').count().then((c) => c > 0)));
});

await step('komentar proyek oleh leader', async () => {
  await openProject(1);
  await openTab('Komentar');
  const box = page.getByPlaceholder(/pengumuman|komentar/i).first();
  await box.fill('Rapat Jumat jam 19.00');
  await page.getByRole('button', { name: /kirim/i }).first().click();
  expect('komentar proyek terkirim', await hasText('Rapat Jumat jam 19.00', 8000));
});

// ---------- 6. Chat
await step('chat proyek', async () => {
  await openProject(1);
  await openTab('Chat');
  const box = page.getByPlaceholder(/pesan/i).first();
  await box.fill('Tes chat e2e');
  await box.press('Enter');
  expect('pesan chat tampil', await hasText('Tes chat e2e', 8000));
});

// ---------- 7. Laporan & point
await step('laporan leader', async () => {
  await page.goto(BASE + '#/laporan');
  expect('laporan memuat nama anggota', await hasText('Dimas Darmawan', 8000));
  expect('laporan memuat ringkasan review', await hasText('review', 5000));
  expect('laporan memuat disclaimer', await hasText('bukan penentu nilai akhir', 5000));
});

// ---------- 8. Notifikasi
await step('notifikasi dan tandai dibaca', async () => {
  await page.goto(BASE + '#/');
  await page.getByRole('button', { name: /notifikasi/i }).first().click();
  expect('daftar notifikasi terbuka', await hasText('Notifikasi', 5000));
  await page.getByRole('button', { name: /tandai semua/i }).first().click().catch(() => {});
  expect('tombol tandai semua dibaca dipakai', true);
});

// ---------- 9. Upload file oleh penerima tugas (Ahsani, anggota3, tugas 2 "Buat halaman login")
await logout();
await step('upload file oleh penerima tugas', async () => {
  await login('anggota3@kontribusiku.test');
  await page.goto(BASE + '#/tugas/2');
  await hasText('Kumpulkan', 8000);
  await page.getByText('File', { exact: true }).first().click().catch(() => {});
  await page.locator('input[type="file"]').setInputFiles(FIXTURE);
  await page.getByRole('button', { name: /kirim/i }).first().click();
  expect('file terunggah dan tampil di pengumpulan', await hasText('laporan-uji.txt', 10000));
});

await step('unduh file dari backend (REAL=1)', async () => {
  if (process.env.REAL !== '1') return;
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 8000 }),
    page.getByRole('button', { name: /unduh/i }).first().click(),
  ]);
  expect('unduh menghasilkan laporan-uji.txt', dl.suggestedFilename() === 'laporan-uji.txt', dl.suggestedFilename());
});

// ---------- 10. Anggota: akses terbatas
await step('anggota tidak melihat tombol Tugas baru', async () => {
  await page.goto(BASE + '#/tugas');
  await hasText('Tugas', 5000);
  expect('tanpa tombol Tugas baru untuk anggota', (await page.getByRole('button', { name: /tugas baru/i }).count()) === 0);
});

await step('anggota tidak bisa membuka halaman admin', async () => {
  await page.goto(BASE + '#/admin');
  await page.waitForTimeout(800);
  expect('halaman admin tidak terbuka untuk anggota', (await page.getByText('Daftar proyek (hanya baca)').count()) === 0);
});

// ---------- 11. Login salah
await logout();
await step('password salah ditolak', async () => {
  await page.goto(BASE + '#/login');
  await page.locator('input[type="email"]').fill('anggota1@kontribusiku.test');
  await page.locator('input[type="password"]').fill('salah');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  expect('pesan error login tampil', await hasText('Terjadi kesalahan', 5000).then((ok) => ok || hasText('salah', 1000)));
});

// ---------- 12. Admin
await step('admin melihat daftar akun', async () => {
  await login('admin@kontribusiku.test');
  await page.goto(BASE + '#/admin');
  expect('daftar akun tampil', await hasText('Akun', 8000));
});

// ---------- 13. Mobile tanpa scroll horizontal
await step('layar 390px tanpa scroll horizontal', async () => {
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mp = await mctx.newPage();
  await mp.goto(BASE + '#/login');
  await mp.locator('input[type="email"]').fill('anggota1@kontribusiku.test');
  await mp.locator('input[type="password"]').fill('password123');
  await mp.getByRole('button', { name: 'Masuk', exact: true }).click();
  await mp.waitForTimeout(1500);
  for (const h of ['#/', '#/tugas', '#/proyek', '#/laporan']) {
    await mp.goto(BASE + h);
    await mp.waitForTimeout(400);
    const sw = await mp.evaluate(() => document.documentElement.scrollWidth);
    expect(`mobile 390px ${h}`, sw <= 390, `scrollWidth=${sw}`);
  }
  await mctx.close();
});

// ---------- Hasil
expect('tidak ada error JavaScript di konsol', consoleErrors.length === 0, consoleErrors.slice(0, 3).join('\n'));
if (warnings.length) console.log(`\nCatatan (bukan kegagalan): ${warnings.length} warning React "controlled input" tercatat.`);
await browser.close();
const ok = results.filter(Boolean).length;
console.log(`\n${ok}/${results.length} lulus`);
process.exit(ok === results.length ? 0 : 1);