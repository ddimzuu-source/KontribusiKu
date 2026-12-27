# Kontrak API KontribusiKu

Dipakai bersama oleh Laravel (backend) dan React (frontend, termasuk mode mock).
Base URL: `/api`. Semua request/response JSON. Header: `Authorization: Bearer <token>`, `Accept: application/json`.

## Peran
- **Global** (`users.role`): `admin` | `user`. Admin hanya mengelola akun dan melihat daftar proyek (read-only).
- **Per proyek** (`project_members.role`): `leader` | `member`. Satu leader per proyek.
- Bukan anggota proyek → **404** (keberadaan proyek disembunyikan). Anggota tapi bukan leader pada aksi leader → **403**. Proyek diarsipkan lalu diubah → **409**.

## Format error
```json
{ "message": "Teks error", "errors": { "field": ["pesan"] } }
```
Status: 401 belum login/kredensial salah, 403 tidak berhak, 404, 409 konflik, 422 validasi.

## Pagination (opsional)
Berlaku untuk `GET /tasks`, `GET /projects/{id}/tasks`, `GET /tasks/{id}/comments`, `GET /projects/{id}/comments`, dan `GET /notifications`.
- Tanpa `page`: respons berisi daftar penuh (notifikasi: 50 terbaru), tanpa `meta`.
- Dengan `page` (dan `per_page`, default 20, maks 100): respons berisi `data` + `meta`.
```json
{ "data": [], "meta": { "current_page": 1, "per_page": 20, "total": 3, "last_page": 1 } }
```

## Auth
| Method | Path | Body | Respon |
|---|---|---|---|
| POST | /auth/register | name, email, password (min 8), password_confirmation | `{token, user}` 201 |
| POST | /auth/login | email, password | `{token, user}` |
| POST | /auth/logout | - | 204 |
| GET | /auth/me | - | `{user}` |

`user`: `{id, name, email, role, is_active}`

## Dashboard
`GET /dashboard` →
```json
{ "stats": {"projects":2,"tasks_open":5,"tasks_overdue":1,"tasks_review":2,"unread_notifications":3},
  "pinned_tasks": [Task...],   // maks 5, hanya tugas milik/akses user
  "recent_activity": [Activity...] }
```

## Proyek
- `GET /projects` → `{data:[Project]}` (admin: semua; user: proyek yang diikuti)
- `POST /projects` {title, description?, deadline?} → pembuat otomatis leader. 201
- `GET /projects/{id}` → `{data: Project}` dengan `members`
- `PUT /projects/{id}` (leader)
- `POST /projects/{id}/archive` | `/unarchive` (leader)
- `DELETE /projects/{id}` (leader)

`Project`: `{id,title,description,deadline,status,my_role,tasks_count,done_count,members:[Member]}`
`Member`: `{id,name,email,role}` (role = peran di proyek)

### Anggota (dikelola di halaman proyek)
- `GET /users/search?q=` → `{data:[User]}` (min 2 huruf)
- `POST /projects/{id}/members` {user_id, role?=member} (leader)
- `PATCH /projects/{id}/members/{user}` {role} — `leader` memindahkan kepemimpinan (leader lama jadi member) (leader)
- `DELETE /projects/{id}/members/{user}` (leader; leader tidak bisa dikeluarkan; tugas orang itu dilepas)

## Tugas
- `GET /projects/{id}/tasks` (anggota; leader melihat semua, member melihat semua tugas proyek)
- `GET /tasks?mine=1&status=` → tugas lintas proyek yang diikuti user (urut auto pin)
- `POST /projects/{id}/tasks` (leader) {title, description?, deadline?, assignee_ids?:[]} — assignee harus anggota proyek
- `GET /tasks/{id}` → Task + `submissions`, `reviews`
- `PUT /tasks/{id}` (leader)
- `DELETE /tasks/{id}` (leader)
- `PATCH /tasks/{id}/status` {status: `todo|in_progress`} (assignee atau leader). Status `submitted/revision/done` hanya lewat submission & review.

`Task`:
```json
{ "id":1,"project_id":1,"project_title":"..","title":"..","description":"..","deadline":"2026-12-12",
  "status":"todo|in_progress|submitted|revision|done",
  "pinned":true,"pin_reason":"overdue|due_soon|null","is_late":false,
  "assignees":[{"id":1,"name":".."}],"comments_count":0,"completed_at":null }
```
**Tidak ada field `priority`.** Auto pin: tugas belum `done` dengan deadline lewat (`overdue`) atau ≤ `pin_window_days` hari (`due_soon`, default 3) di-pin. Urutan: overdue, due_soon, lainnya, done; lalu deadline naik (kosong terakhir), lalu id.

## Pengumpulan & review
- `POST /tasks/{id}/submissions` (assignee; multipart) {type: `file|link`, file? | link_url?, note?} → status tugas `submitted`. Versi otomatis +1.
- `GET /submissions/{id}/download` (anggota proyek)
- `POST /submissions/{id}/review` (leader, bukan submission miliknya sendiri) {decision: `approved|revision`, note (wajib jika revision)} → tugas `done` / `revision`. 409 jika sudah direview.

`Submission`: `{id,task_id,version,type,link_url,file_name,note,status:"pending|approved|revision",user:{id,name},created_at,review:{decision,note,reviewer:{id,name},created_at}|null}`

## Komentar
- `GET /tasks/{id}/comments` | `POST /tasks/{id}/comments` {body} (semua anggota proyek)
- `GET /projects/{id}/comments` (semua anggota baca) | `POST /projects/{id}/comments` {body} (**hanya leader**)
- `DELETE /comments/{id}` (penulis atau leader)

`Comment`: `{id,body,created_at,user:{id,name},can_delete}`

## Chat proyek (polling)
- `GET /projects/{id}/messages?after_id=0&limit=50` → `{data:[Message]}` urut naik
- `POST /projects/{id}/messages` {body ≤ 1000} (throttle 60/menit)

`Message`: `{id,body,created_at,user:{id,name}}`. Frontend polling tiap 3 detik dengan `after_id` terbesar.

## Notifikasi
- `GET /notifications` → `{data:[{id,title,body,link,read_at,created_at}], unread:n}`
- `POST /notifications/read-all`, `POST /notifications/{id}/read` → 204

Pemicu: ditambahkan ke proyek, ditugaskan tugas, pengumpulan baru (ke leader), hasil review (ke pengumpul), komentar tugas (ke anggota lain), komentar proyek (ke anggota).

## Laporan
`GET /projects/{id}/report` (anggota)
```json
{ "project":{"id":1,"title":".."}, "scope":"all|self",
  "members":[{"user":{"id":1,"name":".."},"assigned":4,"done":2,"overdue":1,"submissions":3,"revisions":1,
              "completion_rate":50,"points":23}],
  "review_summary":[{"task_id":1,"title":"..","status":"done","assignees":["A"],"submissions":2,"revisions":1,"approved":1,"pending":0,"last_note":".."}],
  "point_rules":{"approved":10,"on_time_bonus":5,"revision_penalty":2},
  "disclaimer":"..." }
```
Leader melihat semua anggota dan tugas (`scope=all`); member hanya barisnya sendiri dan tugas miliknya (`scope=self`).
Point per anggota = Σ tugas `done` miliknya (10 + 5 jika `completed_at` ≤ deadline) − 2 × jumlah revisi pada tugas miliknya, minimum 0.

`GET /projects/{id}/activity` → `{data:[{id,action,detail,user,created_at}]}`

## Admin (`users.role = admin`)
- `GET /admin/users` → `{data:[User]}`
- `PATCH /admin/users/{id}` {role?, is_active?} (tidak boleh menonaktifkan diri sendiri)
- `GET /admin/projects` → semua proyek (read-only)
