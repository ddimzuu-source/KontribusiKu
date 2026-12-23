// Uji alur utama di browser (mode mock). Jalankan setelah `npm run build` + `npx vite preview --port 4173`.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(execSync('npm root -g').toString().trim() + '/playwright'));
}

const BASE = process.env.BASE || 'http://localhost:4173/';
const results = [];
let lastStep = '(awal)';
const check = (name, ok, extra = '') => {
  lastStep = name;
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
// 401 dari percobaan login salah disengaja (diuji di langkah 13), jadi diabaikan.
page.on('console', async (m) => {
  if (m.type() !== 'error' || m.text().includes('status of 401')) return;
  // Ambil semua argumen agar component stack React ikut tercetak.
  const parts = await Promise.all(m.args().map((a) => a.jsonValue().catch(() => '')));
  const full = [m.text(), ...parts.slice(1).map(String)].join(' | ');
  consoleErrors.push('console (setelah langkah: ' + lastStep + '): ' + full.slice(0, 600));
});

const login = async (email) => {
  await page.goto(BASE + '#/login');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'password123');
  await page.click('button:has-text("Masuk")');
  await page.waitForSelector('text=Dashboard', { timeout: 10000 });
};
const logout = async () => {
  await page.click('button:has-text("Keluar")');
  await page.waitForSelector('button:has-text("Masuk")', { timeout: 10000 });
};

// 1. Login sebagai leader (Dimas, anggota1)
await login('anggota1@kontribusiku.test');
check('login leader berhasil ke dashboard', (await page.textContent('h1')).includes('Dashboard'));
check('menu urut: Dashboard, Tugas, Proyek, Laporan', (await page.$$eval('.sidebar nav a', (as) => as.map((a) => a.textContent.trim()).join('|'))) === 'Dashboard|Tugas|Proyek|Laporan');
check('sidebar tanpa Admin untuk non-admin', (await page.$('.sidebar nav a:has-text("Admin")')) === null);
check('badge notifikasi tampil', (await page.textContent('[data-testid="unread-count"]')) === '1');

const pinned = await page.$$eval('[data-testid="stat-Terlambat"]', (els) => els[0].textContent);
check('statistik Terlambat Dimas = 0 (tugasnya belum lewat deadline)', pinned === '0', pinned);

// 2. Tugas: urutan auto pin
await page.goto(BASE + '#/tugas');
await page.waitForSelector('[data-testid="task-item"]');
const firstTitle = await page.textContent('[data-testid="task-item"] .task-title');
check('tugas terlambat di urutan paling atas', firstTitle.includes('Rancang skema database'), firstTitle);
check('tugas pinned punya chip Terlambat', (await page.textContent('[data-testid="task-item"]')).includes('Terlambat'));
check('leader punya tombol Tugas baru', (await page.$('button:has-text("Tugas baru")')) !== null);
const hasPriority = await page.$('text=Prioritas');
check('tidak ada fitur prioritas', hasPriority === null);

// 3. Review pengumpulan
await page.click('text=Rancang skema database');
await page.waitForSelector('[data-testid="submission"]');
check('dua versi pengumpulan tampil', (await page.$$('[data-testid="submission"]')).length === 2);
await page.click('button:has-text("Minta revisi")');
check('revisi tanpa catatan ditolak', (await page.textContent('.sub-item .error')).includes('wajib'));
await page.fill('[aria-label="Catatan review v2"]', 'Perbaiki kardinalitas.');
await page.click('button:has-text("Minta revisi")');
await page.waitForSelector('text=Tugas perlu revisi', { timeout: 5000 }).catch(() => {});
await page.waitForTimeout(400);
check('setelah revisi, chip status tugas Perlu revisi', (await page.textContent('.main')).includes('Perlu revisi'));

// Setujui versi terbaru (v3 tidak ada: cukup uji approve pada versi pending bila ada)
await page.reload();
await page.waitForSelector('[data-testid="submission"]');
check('tombol Setujui hilang saat tidak ada yang pending', (await page.$('button:has-text("Setujui")')) === null);

// 4. Komentar tugas
await page.fill('input[aria-label="Tulis komentar"]', 'Sudah saya cek, lanjut ya.');
await page.click('[data-testid="task-comments"] button:has-text("Kirim")');
await page.waitForSelector('text=Sudah saya cek, lanjut ya.', { timeout: 5000 });
check('komentar tugas terkirim', true);

// 5. Buka tugas yang menunggu review dan setujui
await page.goto(BASE + '#/tugas/2');
await page.waitForSelector('h1:has-text("Buat halaman login")');
await page.goto(BASE + '#/tugas/1');
await page.waitForSelector('h1:has-text("Rancang skema database")');
await page.reload();
await page.waitForSelector('[data-testid="submission"]');
const chipNow = await page.textContent('.main h1 + div, .main .row.between.wrap .row');
check('status tugas 1 kini revisi (setelah reload)', (await page.textContent('.main')).includes('Perlu revisi'), chipNow);

// 6. Proyek: tambah anggota (Admin ke proyek 1)
await page.goto(BASE + '#/proyek/1');
await page.waitForSelector('h1:has-text("UAS Pemrograman Web")');
await page.click('[role="tab"]:has-text("Anggota")');
const rowsBefore = (await page.$$('[data-testid="member-row"]')).length;
await page.fill('input[aria-label="Cari anggota"]', 'Admin');
await page.click('button:has-text("Tambahkan")');
await page.waitForTimeout(300);
const rowsAfter = (await page.$$('[data-testid="member-row"]')).length;
check('anggota baru bertambah di proyek', rowsAfter === rowsBefore + 1, `${rowsBefore}→${rowsAfter}`);

// 7. Komentar proyek (leader)
await page.click('[role="tab"]:has-text("Komentar")');
await page.fill('input[aria-label="Tulis komentar proyek"]', 'Rapat Jumat jam 19.00.');
await page.click('section.card:has(h2:has-text("Komentar proyek")) button:has-text("Kirim")');
await page.waitForSelector('text=Rapat Jumat jam 19.00.', { timeout: 5000 });
check('leader menulis komentar proyek', true);

// 8. Chat
await page.click('[role="tab"]:has-text("Chat")');
await page.fill('input[aria-label="Pesan chat"]', 'Tes pesan dari e2e');
await page.press('input[aria-label="Pesan chat"]', 'Enter');
await page.waitForSelector('text=Tes pesan dari e2e', { timeout: 5000 });
check('pesan chat terkirim dan tampil', true);

// 9. Laporan
await page.goto(BASE + '#/laporan');
await page.waitForSelector('select[aria-label="Pilih proyek"]');
await page.selectOption('select[aria-label="Pilih proyek"]', { label: 'UAS Pemrograman Web' });
// Tunggu laporan Proyek 1 benar-benar termuat (leader melihat lebih dari 1 baris).
await page.waitForFunction(() => document.querySelectorAll('[data-testid="report-members"] tbody tr').length > 1, null, { timeout: 10000 });
await page.waitForFunction(() => document.querySelectorAll('[data-testid="review-summary"] tbody tr').length >= 4, null, { timeout: 10000 }).catch(() => {});
const memberRows = (await page.$$('[data-testid="report-members"] tbody tr')).length;
check('laporan leader memuat semua anggota', memberRows >= 6, `${memberRows} baris`);
check('ringkasan review per tugas tampil', (await page.$$('[data-testid="review-summary"] tbody tr')).length >= 4);
check('disclaimer laporan tampil', (await page.textContent('.main')).includes('bukan penentu nilai akhir'));

// 10. Notifikasi
await page.click('button[aria-label="Notifikasi"]');
await page.click('button:has-text("Tandai semua dibaca")');
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
check('badge hilang setelah tandai dibaca', (await page.$('[data-testid="unread-count"]')) === null);

// 11. Member (Falih, anggota2)
await logout();
await login('anggota2@kontribusiku.test');

// Upload file oleh penerima tugas (Falih, tugas 1 yang sedang revisi)
await page.goto(BASE + '#/tugas/1');
await page.waitForSelector('h1:has-text("Rancang skema database")');
await page.locator('label.check', { hasText: 'File' }).locator('input[type="radio"]').check();
await page.setInputFiles('input[type="file"]', 'scripts/fixtures/laporan-uji.txt');
await page.click('button:has-text("Kirim pengumpulan")');
await page.waitForSelector('[data-testid="submission"]:has-text("laporan-uji.txt")', { timeout: 10000 });
check('penerima tugas mengunggah file', true);
if (process.env.REAL === '1') {
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('button:has-text("Unduh file")').first().click(),
  ]);
  check('unduh file dari backend', dl.suggestedFilename() === 'laporan-uji.txt', dl.suggestedFilename());
}
await page.goto(BASE + '#/tugas');
await page.waitForSelector('[data-testid="task-item"]');
check('member tidak punya tombol Tugas baru', (await page.$('button:has-text("Tugas baru")')) === null);
await page.goto(BASE + '#/laporan');
await page.waitForSelector('text=hanya melihat data Anda sendiri', { timeout: 5000 }).catch(() => {});
const memberScope = (await page.$$('[data-testid="report-members"] tbody tr')).length;
check('laporan member hanya menampilkan barisnya sendiri', memberScope === 1, `${memberScope} baris`);
await page.goto(BASE + '#/proyek/1');
await page.waitForSelector('h1:has-text("UAS Pemrograman Web")');
check('member tidak melihat form komentar proyek', (await page.click('[role="tab"]:has-text("Komentar")').then(() => true)) && (await page.$('input[aria-label="Tulis komentar proyek"]')) === null);
await page.goto(BASE + '#/admin');
check('member tidak bisa membuka halaman admin', !(await page.textContent('.main')).includes('Akun'));
await logout();

// 12. Admin
await login('admin@kontribusiku.test');
check('admin melihat menu Admin', (await page.$('.sidebar nav a:has-text("Admin")')) !== null);
await page.goto(BASE + '#/admin');
await page.waitForSelector('[data-testid="admin-users"] tbody tr');
check('admin melihat daftar akun', (await page.$$('[data-testid="admin-users"] tbody tr')).length === 7);
await logout();

// 13. Login salah
await page.goto(BASE + '#/login');
await page.fill('input[type="email"]', 'anggota1@kontribusiku.test');
await page.fill('input[type="password"]', 'salah');
await page.click('button:has-text("Masuk")');
check('password salah menampilkan error', (await page.textContent('.auth-card .error')).includes('salah'));

// 14. Mobile tanpa scroll horizontal
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mp = await mctx.newPage();
await mp.goto(BASE + '#/login');
await mp.fill('input[type="email"]', 'anggota1@kontribusiku.test');
await mp.fill('input[type="password"]', 'password123');
await mp.click('button:has-text("Masuk")');
await mp.waitForSelector('text=Dashboard');
for (const hash of ['#/', '#/tugas', '#/proyek', '#/laporan']) {
  await mp.goto(BASE + hash);
  await mp.waitForTimeout(400);
  const sw = await mp.evaluate(() => document.documentElement.scrollWidth);
  check(`mobile 390px tanpa scroll horizontal ${hash}`, sw <= 390, `scrollWidth=${sw}`);
}
if (process.env.SHOT_DIR) await mp.screenshot({ path: `${process.env.SHOT_DIR}/mobile-laporan.png` });
await login('anggota1@kontribusiku.test');
await page.goto(BASE + '#/tugas');
await page.waitForSelector('[data-testid="task-item"]');
if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/desktop-tugas.png` });
await mctx.close();

check('tidak ada error JavaScript di konsol', consoleErrors.length === 0, consoleErrors.slice(0, 3).join('\n'));
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length ? 1 : 0);