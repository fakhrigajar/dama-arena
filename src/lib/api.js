// Serverin HTTP API-si ilə əlaqə. Sessiya tokeni localStorage-də saxlanılır.
import { load, remove, save } from './storage.js';

const TOKEN = 'token';
export const getToken = () => load(TOKEN, null);
export const setToken = (token) => (token ? save(TOKEN, token) : remove(TOKEN));
export const TOKEN_STORAGE_KEY = `dama-arena:${TOKEN}`;

// Hesablar bağlı olanda (src/config.js) onlayn oyunçunun açarı: bu brauzerdə bir dəfə yaradılıb saxlanılır,
// ona görə səhifəni yeniləmək davam edən oyunu pozmur
let guest = null;
export function guestToken() {
  if (guest) return guest;
  const saved = load('guest', null);
  if (typeof saved === 'string' && /^[0-9a-f]{48}$/.test(saved)) return (guest = saved);
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  guest = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  save('guest', guest);
  return guest;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Serverlə əlaqə qurulmadı. İnternet bağlantını yoxla.', 0);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* cavab JSON deyil */
  }
  if (!res.ok) throw new ApiError(data?.error || 'Serverlə əlaqə qurulmadı. Bir az sonra yenidən yoxla.', res.status);
  return data;
}
