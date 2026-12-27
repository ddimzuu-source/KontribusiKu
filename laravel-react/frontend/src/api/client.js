import * as mock from './mock.js';

export class ApiError extends Error {
  constructor(status, message, errors = null) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Default: mock (tanpa backend). Set VITE_USE_MOCK=false untuk memakai Laravel.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'kk_token';

// Pada endpoint ini 401 berarti password salah, bukan sesi yang habis.
const AUTH_ENTRY_PATHS = ['/auth/login', '/auth/register'];

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* penyimpanan diblokir: sesi hanya berlaku di memori */
  }
}

/**
 * Token tidak valid lagi (mis. database di-reset atau akun dinonaktifkan):
 * hapus token dan muat ulang supaya aplikasi kembali ke halaman login.
 * Dicek getToken() agar tidak reload berulang saat memang belum login.
 */
function handleExpiredSession(path, status) {
  if (status !== 401 || AUTH_ENTRY_PATHS.includes(path) || !getToken()) return;
  setToken(null);
  window.location.reload();
}

/** Satu pintu untuk semua pemanggilan API. body: objek biasa atau FormData. */
export async function api(method, path, body) {
  if (USE_MOCK) {
    // Mock hanya menyimpan nama file, jadi FormData diubah menjadi objek biasa.
    let payload = body;
    if (body instanceof FormData) {
      const f = body.get('file');
      payload = {
        type: body.get('type'),
        link_url: body.get('link_url') || null,
        note: body.get('note') || '',
        file_name: f && f.name ? f.name : null,
      };
    }
    try {
      return await mock.handle(method, path, payload, getToken());
    } catch (e) {
      if (e && e.status) throw new ApiError(e.status, e.message, e.errors);
      throw e;
    }
  }

  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(BASE + path, { method, headers, body: payload });
  handleExpiredSession(path, res.status);
  if (res.status === 204) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, json.message || `Error ${res.status}`, json.errors || null);
  return json;
}

/** Unduh file dengan token Bearer (link biasa tidak bisa membawa header). */
export async function download(path, filename) {
  if (USE_MOCK) throw new ApiError(0, 'Unduh file hanya tersedia saat terhubung ke backend.');
  const token = getToken();
  const headers = { Accept: '*/*' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { headers });
  handleExpiredSession(path, res.status);
  if (!res.ok) throw new ApiError(res.status, 'Gagal mengunduh file.');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'file';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
