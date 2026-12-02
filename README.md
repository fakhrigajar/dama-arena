# Dama arena

Brauzerdə dama (checkers) oyunu: kompüterə qarşı üç səviyyədə və ya dostunla eyni ekranda.

**Texnologiyalar:** React 18 (JavaScript, TypeScript yoxdur) · Tailwind CSS 3.4 · Vite 5

## İşə salmaq

```bash
npm install
npm run dev        # http://localhost:5173
```

Digər əmrlər:

```bash
npm run build      # istehsal versiyası → dist/ qovluğu
npm run preview    # build-i yerli serverdə yoxlamaq
npm test           # oyun mühərrikinin testləri (qaydalar + kompüter)
```

`dist/` qovluğu tam statikdir (yollar nisbidir), istənilən hostinqə yükləmək olar: Netlify, Vercel, GitHub Pages və s.

## İmkanlar

- **İki qayda dəsti:** Rus daması (uçan dama, geriyə vurma, vurma zamanı dama olub davam etmək) və klassik ingilis daması
- **Kompüter rəqib:** Asan / Orta / Çətin — alfa-beta kəsimli negamax, iterativ dərinləşmə; hesablama Web Worker-də aparılır, interfeys donmur
- **Dostla bir ekranda** oyun, lövhəni çevirmək
- **Saat:** 3+2, 5+3, 10+5 (dəqiqə + hər gedişə saniyə)
- Vurmaq məcburidir, zəncirvari vurma addım-addım seçilir, mümkün gedişlər lövhədə göstərilir
- Gedişlərin tarixçəsi (notasiya: `c3-d4`, `c3:e5:g7`), geri alma, ipucu (lövhədə ox ilə)
- Heç-heçə: mövqenin üçqat təkrarı, uzun müddət yalnız dama gedişləri (Rus — 15, klassik — 40 gediş)
- Oyun və parametrlər `localStorage`-da saxlanılır — səhifə yenilənəndə oyun davam edir
- Statistika (səviyyəyə görə qələbə / heç-heçə / məğlubiyyət)
- Üç lövhə mövzusu (Qoz, Nar, Mərmər), Web Audio ilə sintez olunan səs effektləri
- Ana səhifədə canlı nümayiş: kompüter özü ilə oynayır
- Mobil uyğun dizayn, klaviatura ilə idarə, `prefers-reduced-motion` dəstəyi

## Layihənin quruluşu

```
src/
  game/
    engine.js        qaydalar: gediş generasiyası, vurmalar, dama olmaq
    ai.js            kompüter rəqib (negamax + alfa-beta)
    ai.worker.js     AI-ni fon axınında işə salır
    aiClient.js      Worker ilə əlaqə (Worker olmasa — əsas axında hesablayır)
    game.js          oyun vəziyyəti: növbə, saat, tarixçə, nəticə, yadda saxlama
  hooks/
    useDamaGame.js   oyunun bütün məntiqi (seçim, kompüter, saat, geri alma, ipucu)
    useAnimator.js   daşların xana-xana animasiyası
  components/        Board, PlayerBar, MoveList, SetupModal, ResultModal, DemoStage, ui
  pages/             Home, Play, Rules
  context/           PrefsContext (mövzu, səs, son oyun parametrləri)
  lib/               storage.js (localStorage), sound.js (səslər)
scripts/
  engine.test.js     mühərrik testləri
```

## Marşrutlar

Sadə hash-marşrutlaşdırma istifadə olunur (əlavə kitabxana yoxdur), ona görə sayt istənilən statik hostda işləyir:

- `#` — ana səhifə
- `#oyna` — oyun
- `#qaydalar` — qaydalar

## Lövhənin təsviri

Lövhə 64 elementli massivdir (`indeks = sətir × 8 + sütun`, sətir 0 — yuxarı).
Daşlar: `1` ağ daş, `2` ağ dama, `-1` qara daş, `-2` qara dama, `0` boş xana.
Yeni qayda variantı əlavə etmək üçün `engine.js`-dəki `VARIANTS` obyektinə yeni yazı əlavə etmək kifayətdir.
