// Mock API: meniru kontrak di API.md dalam memori (disimpan di localStorage bila tersedia).
const DB_KEY = "kk_mock_db_v1";
const PIN_WINDOW_DAYS = 3;
const POINTS = { approved: 10, on_time_bonus: 5, revision_penalty: 2 };
const DISCLAIMER =
  "Laporan ini membantu penilaian dan bukan penentu nilai akhir. Keputusan akhir tetap pada dosen.";

const day = (n = 0) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const nowIso = () => new Date().toISOString();
const today = () => day(0);
const diffDays = (a, b) => (new Date(b) - new Date(a)) / 86400000;

function seed() {
  const names = [
    "Dimas Darmawan",
    "Muhammad Falih Fakhri",
    "Ahsani Taqwim Sabiq",
    "Alfianus Fierik Feto",
    "Reva Pramnesti Inderasari",
    "Azalea Zora Ammara",
  ];
  const users = [
    {
      id: 1,
      name: "Admin",
      email: "admin@kontribusiku.test",
      password: "password123",
      role: "admin",
      is_active: true,
    },
  ];
  names.forEach((n, i) =>
    users.push({
      id: i + 2,
      name: n,
      email: `anggota${i + 1}@kontribusiku.test`,
      password: "password123",
      role: "user",
      is_active: true,
    }),
  );
  const [, dimas, falih, ahsani, alfianus, reva, azalea] = users;
  const db = {
    seq: 100,
    users,
    projects: [
      {
        id: 1,
        title: "UAS Pemrograman Web",
        description: "Aplikasi KontribusiKu",
        deadline: day(20),
        status: "active",
        created_by: dimas.id,
      },
      {
        id: 2,
        title: "Kelompok Riset Kecil",
        description: "Contoh proyek kedua",
        deadline: day(40),
        status: "active",
        created_by: reva.id,
      },
    ],
    members: [
      { project_id: 1, user_id: dimas.id, role: "leader" },
      ...[falih, ahsani, alfianus, reva, azalea].map((u) => ({
        project_id: 1,
        user_id: u.id,
        role: "member",
      })),
      { project_id: 2, user_id: reva.id, role: "leader" },
      { project_id: 2, user_id: dimas.id, role: "member" },
      { project_id: 2, user_id: ahsani.id, role: "member" },
    ],
    tasks: [
      {
        id: 1,
        project_id: 1,
        title: "Rancang skema database",
        description: "ERD dan tabel utama",
        deadline: day(-2),
        status: "submitted",
        completed_at: null,
        created_by: dimas.id,
        assignee_ids: [falih.id],
      },
      {
        id: 2,
        project_id: 1,
        title: "Buat halaman login",
        description: "Form login dan validasi",
        deadline: day(1),
        status: "in_progress",
        completed_at: null,
        created_by: dimas.id,
        assignee_ids: [ahsani.id],
      },
      {
        id: 3,
        project_id: 1,
        title: "Integrasi API tugas",
        description: "Hubungkan halaman Tugas ke API",
        deadline: day(10),
        status: "todo",
        completed_at: null,
        created_by: dimas.id,
        assignee_ids: [alfianus.id, reva.id],
      },
      {
        id: 4,
        project_id: 1,
        title: "Laporan UTS",
        description: "Susun PDF laporan",
        deadline: day(-5),
        status: "done",
        completed_at: day(-6) + "T09:00:00.000Z",
        created_by: dimas.id,
        assignee_ids: [azalea.id],
      },
      {
        id: 5,
        project_id: 2,
        title: "Kumpulkan referensi",
        description: "",
        deadline: day(2),
        status: "todo",
        completed_at: null,
        created_by: reva.id,
        assignee_ids: [dimas.id],
      },
    ],
    submissions: [
      {
        id: 1,
        task_id: 1,
        user_id: falih.id,
        version: 1,
        type: "link",
        link_url: "https://example.com/erd",
        file_name: null,
        note: "ERD v1",
        status: "revision",
        created_at: nowIso(),
        review: {
          decision: "revision",
          note: "Tambahkan relasi project_members.",
          reviewer_id: dimas.id,
          created_at: nowIso(),
        },
      },
      {
        id: 2,
        task_id: 1,
        user_id: falih.id,
        version: 2,
        type: "link",
        link_url: "https://example.com/erd-v2",
        file_name: null,
        note: "ERD v2",
        status: "pending",
        created_at: nowIso(),
        review: null,
      },
      {
        id: 3,
        task_id: 4,
        user_id: azalea.id,
        version: 1,
        type: "link",
        link_url: "https://example.com/laporan",
        file_name: null,
        note: "",
        status: "approved",
        created_at: nowIso(),
        review: {
          decision: "approved",
          note: null,
          reviewer_id: dimas.id,
          created_at: nowIso(),
        },
      },
    ],
    comments: [
      {
        id: 1,
        commentable_type: "task",
        commentable_id: 2,
        user_id: reva.id,
        body: "Validasi email sebaiknya sekalian di sisi server.",
        created_at: nowIso(),
      },
      {
        id: 2,
        commentable_type: "project",
        commentable_id: 1,
        user_id: dimas.id,
        body: "Selamat bekerja! Deadline tugas skema saya majukan.",
        created_at: nowIso(),
      },
    ],
    messages: [
      {
        id: 1,
        project_id: 1,
        user_id: dimas.id,
        body: "Halo semua, cek tugas yang di-pin dulu ya.",
        created_at: nowIso(),
      },
      {
        id: 2,
        project_id: 1,
        user_id: falih.id,
        body: "Siap, ERD v2 sudah saya kumpulkan.",
        created_at: nowIso(),
      },
    ],
    activity: [
      {
        id: 1,
        project_id: 1,
        user_id: falih.id,
        action: "submission.created",
        detail: "Rancang skema database v2",
        created_at: nowIso(),
      },
      {
        id: 2,
        project_id: 1,
        user_id: dimas.id,
        action: "submission.reviewed",
        detail: "Rancang skema database: revision",
        created_at: nowIso(),
      },
    ],
    notifications: [
      {
        id: "n1",
        user_id: dimas.id,
        title: "Pengumpulan baru perlu direview",
        body: "Rancang skema database",
        link: "/tugas/1",
        read_at: null,
        created_at: nowIso(),
      },
    ],
  };
  return db;
}

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* abaikan, pakai data contoh */
  }
  return seed();
}

let db = load();
function save() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* tidak tersimpan, tetap jalan di memori */
  }
}
const nextId = (table) => {
  db.seq += 1;
  return db.seq;
};

const fail = (status, message, errors) =>
  Object.assign(new Error(message), { status, errors });

function userOf(token) {
  const m = /^mock-(\d+)$/.exec(token || "");
  if (!m) return null;
  const u = db.users.find((x) => x.id === Number(m[1]));
  return u && u.is_active ? u : null;
}
const pub = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  is_active: !!u.is_active,
});
const roleIn = (pid, uid) =>
  db.members.find((m) => m.project_id === pid && m.user_id === uid)?.role ??
  null;
const memberIds = (pid) =>
  db.members.filter((m) => m.project_id === pid).map((m) => m.user_id);
const userName = (id) => db.users.find((u) => u.id === id)?.name ?? null;

function requireMember(uid, pid) {
  const r = roleIn(pid, uid);
  if (!r) throw fail(404, "Proyek tidak ditemukan.");
  return r;
}
function requireLeader(uid, pid) {
  if (requireMember(uid, pid) !== "leader")
    throw fail(403, "Hanya leader proyek yang boleh melakukan ini.");
}
function requireActive(pid) {
  if (db.projects.find((p) => p.id === pid)?.status === "archived")
    throw fail(409, "Proyek sudah diarsipkan.");
}
function logAct(pid, uid, action, detail) {
  db.activity.unshift({
    id: nextId(),
    project_id: pid,
    user_id: uid,
    action,
    detail,
    created_at: nowIso(),
  });
}
function notify(uids, title, body, link, exceptId) {
  [...new Set(uids)]
    .filter((id) => id !== exceptId)
    .forEach((id) => {
      db.notifications.unshift({
        id: "n" + nextId(),
        user_id: id,
        title,
        body,
        link,
        read_at: null,
        created_at: nowIso(),
      });
    });
}

/** Auto pin: [pinned, reason] */
export function pinOf(t) {
  if (t.status === "done" || !t.deadline) return [false, null];
  const d = diffDays(today(), t.deadline);
  if (d < 0) return [true, "overdue"];
  if (d <= PIN_WINDOW_DAYS) return [true, "due_soon"];
  return [false, null];
}
const isLate = (t) =>
  t.status !== "done" && !!t.deadline && t.deadline < today();
function sortTasks(list) {
  const rank = (t) =>
    t.status === "done" ? 3 : ({ overdue: 0, due_soon: 1 }[pinOf(t)[1]] ?? 2);
  return [...list].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r) return r;
    const da = a.deadline || "9999-12-31";
    const dbb = b.deadline || "9999-12-31";
    if (da !== dbb) return da < dbb ? -1 : 1;
    return a.id - b.id;
  });
}
function taskApi(t) {
  const [pinned, pin_reason] = pinOf(t);
  return {
    id: t.id,
    project_id: t.project_id,
    project_title:
      db.projects.find((p) => p.id === t.project_id)?.title ?? null,
    title: t.title,
    description: t.description,
    deadline: t.deadline,
    status: t.status,
    pinned,
    pin_reason,
    is_late: isLate(t),
    assignees: t.assignee_ids.map((id) => ({ id, name: userName(id) })),
    comments_count: db.comments.filter(
      (c) => c.commentable_type === "task" && c.commentable_id === t.id,
    ).length,
    completed_at: t.completed_at,
  };
}
function projectApi(p, uid, withMembers = true) {
  const tasks = db.tasks.filter((t) => t.project_id === p.id);
  const data = {
    id: p.id,
    title: p.title,
    description: p.description,
    deadline: p.deadline,
    status: p.status,
    my_role: uid ? roleIn(p.id, uid) : null,
    tasks_count: tasks.length,
    done_count: tasks.filter((t) => t.status === "done").length,
  };
  if (withMembers) {
    data.members = db.members
      .filter((m) => m.project_id === p.id)
      .map((m) => {
        const u = db.users.find((x) => x.id === m.user_id);
        return { id: u.id, name: u.name, email: u.email, role: m.role };
      });
  }
  return data;
}
function submissionApi(s) {
  return {
    id: s.id,
    task_id: s.task_id,
    version: s.version,
    type: s.type,
    link_url: s.link_url,
    file_name: s.file_name,
    note: s.note,
    status: s.status,
    user: { id: s.user_id, name: userName(s.user_id) },
    created_at: s.created_at,
    review: s.review
      ? {
          decision: s.review.decision,
          note: s.review.note,
          reviewer: {
            id: s.review.reviewer_id,
            name: userName(s.review.reviewer_id),
          },
          created_at: s.review.created_at,
        }
      : null,
  };
}
function commentApi(c, uid, role) {
  return {
    id: c.id,
    body: c.body,
    created_at: c.created_at,
    user: { id: c.user_id, name: userName(c.user_id) },
    can_delete: c.user_id === uid || role === "leader",
  };
}
const taskOf = (id) => {
  const t = db.tasks.find((x) => x.id === Number(id));
  if (!t) throw fail(404, "Tugas tidak ditemukan.");
  return t;
};
const projectOf = (id) => {
  const p = db.projects.find((x) => x.id === Number(id));
  if (!p) throw fail(404, "Proyek tidak ditemukan.");
  return p;
};
function validateErr(map) {
  const errors = {};
  Object.entries(map).forEach(([k, msg]) => msg && (errors[k] = [msg]));
  if (Object.keys(errors).length)
    throw fail(422, Object.values(errors)[0][0], errors);
}

function reportFor(p, uid, leaderView) {
  const tasks = db.tasks.filter((t) => t.project_id === p.id);
  let members = memberIds(p.id);
  let scopedTasks = tasks;
  if (!leaderView) {
    members = members.filter((id) => id === uid);
    scopedTasks = tasks.filter((t) => t.assignee_ids.includes(uid));
  }
  const rows = members.map((mid) => {
    const mine = scopedTasks.filter((t) => t.assignee_ids.includes(mid));
    const done = mine.filter((t) => t.status === "done");
    const subs = db.submissions.filter(
      (s) => s.user_id === mid && mine.some((t) => t.id === s.task_id),
    );
    const revisions = db.submissions.filter(
      (s) => s.status === "revision" && mine.some((t) => t.id === s.task_id),
    ).length;
    let points = 0;
    done.forEach((t) => {
      points += POINTS.approved;
      if (
        t.deadline &&
        t.completed_at &&
        t.completed_at.slice(0, 10) <= t.deadline
      )
        points += POINTS.on_time_bonus;
    });
    points = Math.max(0, points - revisions * POINTS.revision_penalty);
    return {
      user: { id: mid, name: userName(mid) },
      assigned: mine.length,
      done: done.length,
      overdue: mine.filter(isLate).length,
      submissions: subs.length,
      revisions,
      completion_rate: mine.length
        ? Math.round((done.length / mine.length) * 100)
        : 0,
      points,
    };
  });
  const review_summary = scopedTasks.map((t) => {
    const subs = db.submissions
      .filter((s) => s.task_id === t.id)
      .sort((a, b) => a.version - b.version);
    const reviewed = subs.filter((s) => s.review);
    return {
      task_id: t.id,
      title: t.title,
      status: t.status,
      assignees: t.assignee_ids.map(userName),
      submissions: subs.length,
      revisions: subs.filter((s) => s.status === "revision").length,
      approved: subs.filter((s) => s.status === "approved").length,
      pending: subs.filter((s) => s.status === "pending").length,
      last_note: reviewed.length
        ? reviewed[reviewed.length - 1].review.note
        : null,
    };
  });
  return {
    project: { id: p.id, title: p.title },
    scope: leaderView ? "all" : "self",
    members: rows,
    review_summary,
    point_rules: POINTS,
    disclaimer: DISCLAIMER,
  };
}

const routes = [];
const route = (method, re, fn) => routes.push({ method, re, fn });
const num = (s) => Number(s);

// ---- Auth
route("POST", /^\/auth\/register$/, (_, b) => {
  validateErr({
    name: !b.name ? "Nama wajib diisi." : "",
    email: !b.email ? "Email wajib diisi." : "",
    password:
      (b.password || "").length < 8 ? "Password minimal 8 karakter." : "",
  });
  if (b.password !== b.password_confirmation)
    throw fail(422, "Konfirmasi password tidak sama.", {
      password: ["Konfirmasi password tidak sama."],
    });
  if (db.users.some((u) => u.email === b.email))
    throw fail(422, "Email sudah terdaftar.", {
      email: ["Email sudah terdaftar."],
    });
  const u = {
    id: nextId(),
    name: b.name,
    email: b.email,
    password: b.password,
    role: "user",
    is_active: true,
  };
  db.users.push(u);
  save();
  return { status: 201, data: { token: `mock-${u.id}`, user: pub(u) } };
});
route("POST", /^\/auth\/login$/, (_, b) => {
  const u = db.users.find(
    (x) => x.email === b.email && x.password === b.password,
  );
  if (!u) throw fail(401, "Email atau password salah.");
  if (!u.is_active) throw fail(403, "Akun dinonaktifkan. Hubungi admin.");
  return { token: `mock-${u.id}`, user: pub(u) };
});
route("POST", /^\/auth\/logout$/, () => null);
route("GET", /^\/auth\/me$/, (_, __, ___, me) => ({ user: pub(me) }));

// ---- Dashboard
route("GET", /^\/dashboard$/, (_, __, ___, me) => {
  const pids = db.members
    .filter((m) => m.user_id === me.id)
    .map((m) => m.project_id);

  const mine = db.tasks.filter(
    (t) => pids.includes(t.project_id) && t.assignee_ids.includes(me.id),
  );

  const open = sortTasks(mine).filter((t) => t.status !== "done");

  const leaderOf = db.members
    .filter((m) => m.user_id === me.id && m.role === "leader")
    .map((m) => m.project_id);

  const projectsProgress = db.projects
    .filter((p) => pids.includes(p.id))
    .map((p) => {
      const tasks = db.tasks.filter((t) => t.project_id === p.id);
      const done = tasks.filter((t) => t.status === "done").length;

      return {
        id: p.id,
        title: p.title,
        tasks_count: tasks.length,
        done_count: done,
        progress:
          tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
      };
    });

  return {
    stats: {
      projects: pids.length,
      tasks_open: open.length,
      tasks_overdue: open.filter(isLate).length,
      tasks_review: db.tasks.filter(
        (t) => leaderOf.includes(t.project_id) && t.status === "submitted",
      ).length,
      unread_notifications: db.notifications.filter(
        (n) => n.user_id === me.id && !n.read_at,
      ).length,
    },
    projects_progress: projectsProgress,
    pinned_tasks: open
      .filter((t) => pinOf(t)[0])
      .slice(0, 5)
      .map(taskApi),
    recent_activity: db.activity
      .filter((a) => pids.includes(a.project_id))
      .slice(0, 8)
      .map((a) => ({
        ...a,
        user: a.user_id ? { id: a.user_id, name: userName(a.user_id) } : null,
      })),
  };
});

// ---- Projects
route("GET", /^\/projects$/, (_, __, ___, me) => {
  const list = db.projects.filter(
    (p) => me.role === "admin" || roleIn(p.id, me.id),
  );
  return {
    data: [...list]
      .sort((a, b) => b.id - a.id)
      .map((p) => projectApi(p, me.id)),
  };
});
route("POST", /^\/projects$/, (_, b, __, me) => {
  validateErr({ title: !b.title ? "Judul proyek wajib diisi." : "" });
  const p = {
    id: nextId(),
    title: b.title,
    description: b.description || null,
    deadline: b.deadline || null,
    status: "active",
    created_by: me.id,
  };
  db.projects.push(p);
  db.members.push({ project_id: p.id, user_id: me.id, role: "leader" });
  logAct(p.id, me.id, "project.created", p.title);
  save();
  return { status: 201, data: projectApi(p, me.id) };
});
route("GET", /^\/projects\/(\d+)$/, ([, id], __, ___, me) => {
  const p = projectOf(id);
  requireMember(me.id, p.id);
  return { data: projectApi(p, me.id) };
});
route("PUT", /^\/projects\/(\d+)$/, ([, id], b, __, me) => {
  const p = projectOf(id);
  requireLeader(me.id, p.id);
  requireActive(p.id);
  Object.assign(p, {
    title: b.title ?? p.title,
    description: b.description ?? p.description,
    deadline: b.deadline ?? p.deadline,
  });
  logAct(p.id, me.id, "project.updated", p.title);
  save();
  return { data: projectApi(p, me.id) };
});
const setStatus =
  (status) =>
  ([, id], __, ___, me) => {
    const p = projectOf(id);
    requireLeader(me.id, p.id);
    p.status = status;
    logAct(p.id, me.id, "project." + status, p.title);
    save();
    return { data: projectApi(p, me.id) };
  };
route("POST", /^\/projects\/(\d+)\/archive$/, setStatus("archived"));
route("POST", /^\/projects\/(\d+)\/unarchive$/, setStatus("active"));
route("DELETE", /^\/projects\/(\d+)$/, ([, id], __, ___, me) => {
  const p = projectOf(id);
  requireLeader(me.id, p.id);
  db.tasks = db.tasks.filter((t) => t.project_id !== p.id);
  db.members = db.members.filter((m) => m.project_id !== p.id);
  db.projects = db.projects.filter((x) => x.id !== p.id);
  save();
  return null;
});

// ---- Anggota
route("GET", /^\/users\/search$/, (_, __, query) => {
  const q = (query.get("q") || "").trim().toLowerCase();
  if (q.length < 2) return { data: [] };
  return {
    data: db.users
      .filter(
        (u) =>
          u.is_active &&
          (u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q)),
      )
      .slice(0, 10)
      .map(pub),
  };
});
route("POST", /^\/projects\/(\d+)\/members$/, ([, id], b, __, me) => {
  const p = projectOf(id);
  requireLeader(me.id, p.id);
  requireActive(p.id);
  if (roleIn(p.id, b.user_id))
    throw fail(409, "User sudah menjadi anggota proyek.");
  if (!db.users.some((u) => u.id === b.user_id))
    throw fail(422, "User tidak ditemukan.", {
      user_id: ["User tidak ditemukan."],
    });
  db.members.push({ project_id: p.id, user_id: b.user_id, role: "member" });
  logAct(p.id, me.id, "member.added", userName(b.user_id));
  notify(
    [b.user_id],
    "Kamu ditambahkan ke proyek",
    p.title,
    `/proyek/${p.id}`,
    me.id,
  );
  save();
  return { status: 201, data: projectApi(p, me.id) };
});
route(
  "PATCH",
  /^\/projects\/(\d+)\/members\/(\d+)$/,
  ([, id, uid], b, __, me) => {
    const p = projectOf(id);
    requireLeader(me.id, p.id);
    requireActive(p.id);
    const target = db.members.find(
      (m) => m.project_id === p.id && m.user_id === Number(uid),
    );
    if (!target) throw fail(404, "Anggota tidak ditemukan.");
    if (b.role === "leader" && target.user_id !== me.id) {
      db.members.forEach((m) => {
        if (m.project_id === p.id && m.role === "leader") m.role = "member";
      });
      target.role = "leader";
      logAct(p.id, me.id, "leader.transferred", userName(target.user_id));
      notify(
        [target.user_id],
        "Kamu menjadi leader proyek",
        p.title,
        `/proyek/${p.id}`,
        me.id,
      );
    } else if (b.role === "member" && target.user_id === me.id) {
      throw fail(
        409,
        "Leader tidak bisa menurunkan diri sendiri. Pindahkan kepemimpinan ke anggota lain.",
      );
    }
    save();
    return { data: projectApi(p, me.id) };
  },
);
route(
  "DELETE",
  /^\/projects\/(\d+)\/members\/(\d+)$/,
  ([, id, uid], __, ___, me) => {
    const p = projectOf(id);
    requireLeader(me.id, p.id);
    requireActive(p.id);
    const target = db.members.find(
      (m) => m.project_id === p.id && m.user_id === Number(uid),
    );
    if (!target) throw fail(404, "Anggota tidak ditemukan.");
    if (target.role === "leader")
      throw fail(409, "Leader tidak bisa dikeluarkan.");
    db.tasks
      .filter((t) => t.project_id === p.id)
      .forEach((t) => {
        t.assignee_ids = t.assignee_ids.filter((x) => x !== target.user_id);
      });
    db.members = db.members.filter((m) => m !== target);
    logAct(p.id, me.id, "member.removed", userName(target.user_id));
    save();
    return null;
  },
);

// ---- Tugas
route("GET", /^\/tasks$/, (_, __, query, me) => {
  const pids = db.members
    .filter((m) => m.user_id === me.id)
    .map((m) => m.project_id);
  let list = db.tasks.filter((t) => pids.includes(t.project_id));
  if (query.get("mine") === "1")
    list = list.filter((t) => t.assignee_ids.includes(me.id));
  if (query.get("status"))
    list = list.filter((t) => t.status === query.get("status"));
  return { data: sortTasks(list).map(taskApi) };
});
route("GET", /^\/projects\/(\d+)\/tasks$/, ([, id], __, ___, me) => {
  const p = projectOf(id);
  requireMember(me.id, p.id);
  return {
    data: sortTasks(db.tasks.filter((t) => t.project_id === p.id)).map(taskApi),
  };
});
route("POST", /^\/projects\/(\d+)\/tasks$/, ([, id], b, __, me) => {
  const p = projectOf(id);
  requireLeader(me.id, p.id);
  requireActive(p.id);
  validateErr({ title: !b.title ? "Judul tugas wajib diisi." : "" });
  const ids = [...new Set(b.assignee_ids || [])];
  const members = memberIds(p.id);
  if (ids.some((x) => !members.includes(x)))
    throw fail(422, "Penerima tugas harus anggota proyek.", {
      assignee_ids: ["Penerima tugas harus anggota proyek."],
    });
  const t = {
    id: nextId(),
    project_id: p.id,
    title: b.title,
    description: b.description || "",
    deadline: b.deadline || null,
    status: "todo",
    completed_at: null,
    created_by: me.id,
    assignee_ids: ids,
  };
  db.tasks.push(t);
  logAct(p.id, me.id, "task.created", t.title);
  notify(ids, "Kamu mendapat tugas baru", t.title, `/tugas/${t.id}`, me.id);
  save();
  return { status: 201, data: taskApi(t) };
});
route("GET", /^\/tasks\/(\d+)$/, ([, id], __, ___, me) => {
  const t = taskOf(id);
  requireMember(me.id, t.project_id);
  return {
    data: {
      ...taskApi(t),
      submissions: db.submissions
        .filter((s) => s.task_id === t.id)
        .sort((a, b) => b.version - a.version)
        .map(submissionApi),
    },
  };
});
route("PUT", /^\/tasks\/(\d+)$/, ([, id], b, __, me) => {
  const t = taskOf(id);
  requireLeader(me.id, t.project_id);
  requireActive(t.project_id);
  if (b.title !== undefined) t.title = b.title;
  if (b.description !== undefined) t.description = b.description;
  if (b.deadline !== undefined) t.deadline = b.deadline || null;
  if (b.assignee_ids) {
    const members = memberIds(t.project_id);
    if (b.assignee_ids.some((x) => !members.includes(x)))
      throw fail(422, "Penerima tugas harus anggota proyek.");
    const added = b.assignee_ids.filter((x) => !t.assignee_ids.includes(x));
    t.assignee_ids = [...new Set(b.assignee_ids)];
    notify(added, "Kamu mendapat tugas baru", t.title, `/tugas/${t.id}`, me.id);
  }
  logAct(t.project_id, me.id, "task.updated", t.title);
  save();
  return { data: taskApi(t) };
});
route("DELETE", /^\/tasks\/(\d+)$/, ([, id], __, ___, me) => {
  const t = taskOf(id);
  requireLeader(me.id, t.project_id);
  requireActive(t.project_id);
  logAct(t.project_id, me.id, "task.deleted", t.title);
  db.tasks = db.tasks.filter((x) => x !== t);
  db.submissions = db.submissions.filter((s) => s.task_id !== t.id);
  save();
  return null;
});
route("PATCH", /^\/tasks\/(\d+)\/status$/, ([, id], b, __, me) => {
  const t = taskOf(id);
  const role = requireMember(me.id, t.project_id);
  requireActive(t.project_id);
  if (!t.assignee_ids.includes(me.id) && role !== "leader")
    throw fail(
      403,
      "Hanya penerima tugas atau leader yang boleh mengubah status.",
    );
  if (!["todo", "in_progress"].includes(b.status))
    throw fail(422, "Status tidak valid.", { status: ["Status tidak valid."] });
  if (["submitted", "done"].includes(t.status))
    throw fail(
      409,
      "Status tidak bisa diubah saat tugas menunggu review atau sudah selesai.",
    );
  t.status = b.status;
  logAct(t.project_id, me.id, "task.status", `${t.title} → ${b.status}`);
  save();
  return { data: taskApi(t) };
});

// ---- Pengumpulan & review
route("POST", /^\/tasks\/(\d+)\/submissions$/, ([, id], b, __, me) => {
  const t = taskOf(id);
  const role = requireMember(me.id, t.project_id);
  requireActive(t.project_id);
  if (!t.assignee_ids.includes(me.id))
    throw fail(403, "Hanya penerima tugas yang boleh mengumpulkan.");
  if (t.status === "done") throw fail(409, "Tugas sudah selesai.");
  if (t.status === "submitted")
    throw fail(409, "Pengumpulan sebelumnya masih menunggu review.");
  const isFile = b.type === "file";
  if (isFile && !b.file_name)
    throw fail(422, "File wajib diunggah.", { file: ["File wajib diunggah."] });
  if (!isFile && !/^https?:\/\/.+/.test(b.link_url || ""))
    throw fail(422, "Link tidak valid.", { link_url: ["Link tidak valid."] });
  const version =
    Math.max(
      0,
      ...db.submissions.filter((s) => s.task_id === t.id).map((s) => s.version),
    ) + 1;
  const s = {
    id: nextId(),
    task_id: t.id,
    user_id: me.id,
    version,
    type: isFile ? "file" : "link",
    link_url: isFile ? null : b.link_url,
    file_name: isFile ? b.file_name : null,
    note: b.note || null,
    status: "pending",
    created_at: nowIso(),
    review: null,
  };
  db.submissions.push(s);
  t.status = "submitted";
  logAct(t.project_id, me.id, "submission.created", `${t.title} v${version}`);
  notify(
    db.members
      .filter((m) => m.project_id === t.project_id && m.role === "leader")
      .map((m) => m.user_id),
    "Pengumpulan baru perlu direview",
    t.title,
    `/tugas/${t.id}`,
    me.id,
  );
  save();
  return { status: 201, data: submissionApi(s) };
});
route("POST", /^\/submissions\/(\d+)\/review$/, ([, id], b, __, me) => {
  const s = db.submissions.find((x) => x.id === Number(id));
  if (!s) throw fail(404, "Pengumpulan tidak ditemukan.");
  const t = taskOf(s.task_id);
  requireLeader(me.id, t.project_id);
  requireActive(t.project_id);
  if (s.user_id === me.id)
    throw fail(403, "Leader tidak boleh mereview pengumpulannya sendiri.");
  if (!["approved", "revision"].includes(b.decision))
    throw fail(422, "Keputusan tidak valid.", {
      decision: ["Keputusan tidak valid."],
    });
  if (b.decision === "revision" && !(b.note || "").trim())
    throw fail(422, "Catatan revisi wajib diisi.", {
      note: ["Catatan revisi wajib diisi."],
    });
  if (s.status !== "pending")
    throw fail(409, "Pengumpulan ini sudah direview.");
  s.status = b.decision;
  s.review = {
    decision: b.decision,
    note: b.note || null,
    reviewer_id: me.id,
    created_at: nowIso(),
  };
  if (b.decision === "approved") {
    t.status = "done";
    t.completed_at = nowIso();
  } else {
    t.status = "revision";
    t.completed_at = null;
  }
  logAct(
    t.project_id,
    me.id,
    "submission.reviewed",
    `${t.title}: ${b.decision}`,
  );
  notify(
    [s.user_id],
    b.decision === "approved" ? "Tugas disetujui" : "Tugas perlu revisi",
    t.title + (b.note ? " — " + b.note : ""),
    `/tugas/${t.id}`,
    me.id,
  );
  save();
  return { data: submissionApi(s) };
});

// ---- Komentar
route("GET", /^\/tasks\/(\d+)\/comments$/, ([, id], __, ___, me) => {
  const t = taskOf(id);
  const role = requireMember(me.id, t.project_id);
  return {
    data: db.comments
      .filter((c) => c.commentable_type === "task" && c.commentable_id === t.id)
      .map((c) => commentApi(c, me.id, role)),
  };
});
route("POST", /^\/tasks\/(\d+)\/comments$/, ([, id], b, __, me) => {
  const t = taskOf(id);
  requireMember(me.id, t.project_id);
  requireActive(t.project_id);
  validateErr({
    body: !(b.body || "").trim() ? "Komentar tidak boleh kosong." : "",
  });
  const c = {
    id: nextId(),
    commentable_type: "task",
    commentable_id: t.id,
    user_id: me.id,
    body: b.body.trim(),
    created_at: nowIso(),
  };
  db.comments.push(c);
  const targets = [
    ...t.assignee_ids,
    ...db.members
      .filter((m) => m.project_id === t.project_id && m.role === "leader")
      .map((m) => m.user_id),
  ];
  notify(targets, "Komentar baru di tugas", t.title, `/tugas/${t.id}`, me.id);
  save();
  return { status: 201, data: commentApi(c, me.id, "member") };
});
route("GET", /^\/projects\/(\d+)\/comments$/, ([, id], __, ___, me) => {
  const p = projectOf(id);
  const role = requireMember(me.id, p.id);
  return {
    data: db.comments
      .filter(
        (c) => c.commentable_type === "project" && c.commentable_id === p.id,
      )
      .map((c) => commentApi(c, me.id, role)),
  };
});
route("POST", /^\/projects\/(\d+)\/comments$/, ([, id], b, __, me) => {
  const p = projectOf(id);
  requireLeader(me.id, p.id);
  requireActive(p.id);
  validateErr({
    body: !(b.body || "").trim() ? "Komentar tidak boleh kosong." : "",
  });
  const c = {
    id: nextId(),
    commentable_type: "project",
    commentable_id: p.id,
    user_id: me.id,
    body: b.body.trim(),
    created_at: nowIso(),
  };
  db.comments.push(c);
  notify(
    memberIds(p.id),
    "Pengumuman baru dari leader",
    p.title,
    `/proyek/${p.id}`,
    me.id,
  );
  save();
  return { status: 201, data: commentApi(c, me.id, "leader") };
});
route("DELETE", /^\/comments\/(\d+)$/, ([, id], __, ___, me) => {
  const c = db.comments.find((x) => x.id === Number(id));
  if (!c) throw fail(404, "Komentar tidak ditemukan.");
  const pid =
    c.commentable_type === "task"
      ? taskOf(c.commentable_id).project_id
      : c.commentable_id;
  const role = requireMember(me.id, pid);
  if (c.user_id !== me.id && role !== "leader")
    throw fail(403, "Tidak berhak menghapus komentar ini.");
  db.comments = db.comments.filter((x) => x !== c);
  save();
  return null;
});

// ---- Chat
route("GET", /^\/projects\/(\d+)\/messages$/, ([, id], __, query, me) => {
  const p = projectOf(id);
  requireMember(me.id, p.id);
  const after = Number(query.get("after_id") || 0);
  const limit = Math.min(100, Number(query.get("limit") || 50));
  let list = db.messages.filter((m) => m.project_id === p.id);
  if (after > 0) list = list.filter((m) => m.id > after).slice(0, limit);
  else list = list.slice(-limit);
  return {
    data: list.map((m) => ({
      id: m.id,
      body: m.body,
      created_at: m.created_at,
      user: { id: m.user_id, name: userName(m.user_id) },
    })),
  };
});
route("POST", /^\/projects\/(\d+)\/messages$/, ([, id], b, __, me) => {
  const p = projectOf(id);
  requireMember(me.id, p.id);
  requireActive(p.id);
  const body = (b.body || "").trim();
  validateErr({
    body: !body
      ? "Pesan tidak boleh kosong."
      : body.length > 1000
        ? "Pesan maksimal 1000 karakter."
        : "",
  });
  const m = {
    id: nextId(),
    project_id: p.id,
    user_id: me.id,
    body,
    created_at: nowIso(),
  };
  db.messages.push(m);
  save();
  return {
    status: 201,
    data: {
      id: m.id,
      body,
      created_at: m.created_at,
      user: { id: me.id, name: me.name },
    },
  };
});

// ---- Notifikasi
route("GET", /^\/notifications$/, (_, __, ___, me) => {
  const list = db.notifications.filter((n) => n.user_id === me.id).slice(0, 50);
  return {
    data: list.map(({ user_id, ...n }) => n),
    unread: list.filter((n) => !n.read_at).length,
  };
});
route("POST", /^\/notifications\/read-all$/, (_, __, ___, me) => {
  db.notifications.forEach((n) => {
    if (n.user_id === me.id && !n.read_at) n.read_at = nowIso();
  });
  save();
  return null;
});
route("POST", /^\/notifications\/([^/]+)\/read$/, ([, id], __, ___, me) => {
  const n = db.notifications.find((x) => x.id === id && x.user_id === me.id);
  if (!n) throw fail(404, "Notifikasi tidak ditemukan.");
  n.read_at = n.read_at || nowIso();
  save();
  return null;
});

// ---- Laporan & aktivitas
route("GET", /^\/projects\/(\d+)\/report$/, ([, id], __, ___, me) => {
  const p = projectOf(id);
  const role = requireMember(me.id, p.id);
  return reportFor(p, me.id, role === "leader");
});
route("GET", /^\/projects\/(\d+)\/activity$/, ([, id], __, ___, me) => {
  const p = projectOf(id);
  requireMember(me.id, p.id);
  return {
    data: db.activity
      .filter((a) => a.project_id === p.id)
      .slice(0, 50)
      .map((a) => ({
        ...a,
        user: a.user_id ? { id: a.user_id, name: userName(a.user_id) } : null,
      })),
  };
});

// ---- Admin
const adminOnly = (me) => {
  if (me.role !== "admin") throw fail(403, "Khusus admin.");
};
route("GET", /^\/admin\/users$/, (_, __, ___, me) => {
  adminOnly(me);
  return {
    data: [...db.users].sort((a, b) => a.name.localeCompare(b.name)).map(pub),
  };
});
route("PATCH", /^\/admin\/users\/(\d+)$/, ([, id], b, __, me) => {
  adminOnly(me);
  const u = db.users.find((x) => x.id === Number(id));
  if (!u) throw fail(404, "User tidak ditemukan.");
  if (
    u.id === me.id &&
    (b.is_active === false || (b.role && b.role !== "admin"))
  ) {
    throw fail(
      409,
      "Tidak boleh menonaktifkan atau menurunkan akun admin sendiri.",
    );
  }
  if (b.role) u.role = b.role;
  if (typeof b.is_active === "boolean") u.is_active = b.is_active;
  save();
  return { data: pub(u) };
});
route("GET", /^\/admin\/projects$/, (_, __, ___, me) => {
  adminOnly(me);
  return { data: db.projects.map((p) => projectApi(p, null)) };
});

/** Entry point mock: meniru fetch ke /api. */
export async function handle(method, path, body, token) {
  const url = new URL(path, "http://mock.local");
  const p = url.pathname;
  const found = routes.find((r) => r.method === method && r.re.test(p));
  if (!found) throw fail(404, "Endpoint tidak ditemukan.");

  const isAuthPublic = /^\/auth\/(login|register)$/.test(p);
  const me = userOf(token);
  if (!isAuthPublic && !me) throw fail(401, "Belum login.");

  const m = found.re.exec(p);
  const res = found.fn(m, body ?? {}, url.searchParams, me);
  if (res && res.status) {
    const { status, ...rest } = res;
    return rest.data !== undefined ? rest : rest;
  }
  return res === undefined ? null : res;
}
