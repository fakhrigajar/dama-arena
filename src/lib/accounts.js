// Hesablar və jetonlar — hamısı yalnız bu brauzerin localStorage-ində saxlanılır.
// Parol açıq mətn kimi yazılmır: duz (salt) + SHA-256 həşi saxlanılır.
import { load, save, remove } from './storage.js';

export const GIFT = 100; // ilk girişdə hədiyyə
export const STAKE = 10; // hər oyunçunun ortaya qoyduğu jeton
export const HOUSE = 'house'; // kompüterin payını arena bankı qoyur

const ACCOUNTS = 'accounts';
const SESSION = 'session';
const SETTLED = 'settled'; // nəticəsi artıq ödənmiş oyunlar (iki dəfə ödənməsin)
const LEDGER_MAX = 50;

export const loadAccounts = () => load(ACCOUNTS, {});
export const saveAccounts = (a) => save(ACCOUNTS, a);
export const loadSession = () => load(SESSION, null);
export const saveSession = (id) => (id ? save(SESSION, id) : remove(SESSION));
export const loadSettled = () => load(SETTLED, []);
export const markSettled = (id) => save(SETTLED, [...loadSettled(), id].slice(-500));

export const normName = (u) => u.trim().toLocaleLowerCase('az');
export const USERNAME_RE = /^[\p{L}\p{N}_]{3,20}$/u;

export function findByName(accounts, username) {
  const key = normName(username);
  return Object.values(accounts).find((a) => a.key === key) || null;
}

const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export function makeSalt() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return toHex(b);
}

export const newId = () =>
  crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${makeSalt().slice(0, 12)}`;

// crypto.subtle yalnız təhlükəsiz kontekstdə (https, localhost) var — olmasa, sadə FNV həşinə düşürük
export async function hashPassword(password, salt) {
  const text = `${salt}:${password}`;
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return toHex(new Uint8Array(buf));
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `fnv-${h.toString(16)}`;
}

/**
 * Jeton əməliyyatlarını tətbiq edir. Həmişə localStorage-dəki son vəziyyətdən başlayır,
 * ona görə bir hadisədə bir neçə çağırış (məs. iki oyunçudan stavka) bir-birini əzmir.
 * tx: [{ id, delta, type, label, gameId }]
 */
export function applyTransactions(tx) {
  const accounts = loadAccounts();
  const t = Date.now();
  for (const { id, delta, type, label, gameId } of tx) {
    const a = accounts[id];
    if (!a) continue;
    a.balance += delta;
    a.ledger = [{ t, delta, type, label, gameId: gameId || null, balance: a.balance }, ...(a.ledger || [])].slice(0, LEDGER_MAX);
  }
  saveAccounts(accounts);
  return accounts;
}
