// Hesablar bağlı olanda onlayn oyunçular qonaqdır. Brauzer təsadüfi açar yaradıb saxlayır, server ondan
// dəyişməz id və «Qonaq 1234» adı çıxarır. Açarın özü heç kimə göstərilmir, bazaya heç nə yazılmır.
import { createHash } from 'node:crypto';

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const ID_RE = /^guest:[0-9a-f]{32}$/;

const guest = (id) => ({ id, username: `Qonaq ${1000 + (parseInt(id.slice(6, 14), 16) % 9000)}`, guest: true });

export function createGuests() {
  return {
    userByToken(token) {
      if (typeof token !== 'string' || !TOKEN_RE.test(token)) return null;
      return guest(`guest:${createHash('sha256').update(token).digest('hex').slice(0, 32)}`);
    },
    get: (id) => (typeof id === 'string' && ID_RE.test(id) ? guest(id) : null),
    publicUser: (u) => u && { id: u.id, username: u.username, guest: true },
  };
}
