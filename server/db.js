// Sadə fayl bazası: bütün məlumat yaddaşdadır, hər dəyişiklikdən sonra JSON faylına atomik yazılır
// (əvvəlcə müvəqqəti fayla, sonra adı dəyişdirilir — yazı yarımçıq qalsa, köhnə fayl zədələnmir).
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDb(file) {
  mkdirSync(dirname(file), { recursive: true });
  let data = {};
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    // Fayl yoxdursa — yeni baza. Fayl zədəlidirsə, üstünə yazmırıq: xəta ilə dayanırıq.
    if (e.code !== 'ENOENT') throw new Error(`${file} oxunmadı: ${e.message}`);
  }
  data.users ||= {}; // id → hesab
  data.sessions ||= {}; // token → { userId, created, seen }
  data.games ||= {}; // jetonu ortada olan (hələ bitməmiş) onlayn oyunlar

  let timer = null;
  const flush = () => {
    clearTimeout(timer);
    timer = null;
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(data));
    renameSync(tmp, file);
  };

  return {
    data,
    // Bir hadisədə edilən bir neçə dəyişiklik bir yazıda birləşir
    save() {
      if (!timer) timer = setTimeout(flush, 50);
    },
    flush,
  };
}
