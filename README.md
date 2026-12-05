# Dama arena

Onlayn dama (checkers): real rəqiblərlə jetonlu oyun, 10 səviyyəli bot və dostla bir ekranda oyun.

> **Hazırda giriş və mağaza müvəqqəti bağlıdır**: onlayn oyun hesabsız və jetonsuz oynanılır. Bax: «[Giriş və mağaza (müvəqqəti bağlı)](#giriş-və-mağaza-müvəqqəti-bağlı)».

**Texnologiyalar:** React 18 (JavaScript) · Tailwind CSS 3.4 · Vite 5 · Node.js server (`node:http` + [`ws`](https://github.com/websockets/ws))

## İşə salmaq

Node.js 20 və ya daha yeni versiya lazımdır.

```bash
npm install
npm run dev        # http://localhost:5173 — server + sayt (Vite ilə, dəyişikliklər dərhal görünür)
```

Digər əmrlər:

```bash
npm test           # mühərrik testləri + serverin inteqrasiya testləri
npm run build      # saytı dist/ qovluğuna yığır
npm start          # istehsal serveri: dist/ + API + onlayn oyun, http://localhost:3000
npm run preview    # build + start
npm run levels     # bot səviyyələrinin bir-birinə qarşı yoxlanması (bax: «Botun səviyyələri»)
```

### Mühit dəyişənləri

| Dəyişən | Mənası | Standart |
| --- | --- | --- |
| `PORT` | serverin portu | `3000` (dev: `5173`) |
| `HOST` | dinlənilən ünvan | bütün ünvanlar (dev: `localhost`) |
| `DATA_DIR` | bazanın (`db.json`) qovluğu | `./data` |
| `TRUST_PROXY` | `1` — nginx və s. arxasında: müştərinin IP-si `X-Forwarded-For`-dan götürülür | — |

## Giriş və mağaza (müvəqqəti bağlı)

Hesablar (qeydiyyat, giriş, jeton balansı) və mağaza `src/config.js` faylında söndürülüb. Bu faylı həm sayt, həm server oxuyur:

```js
export const FEATURES = Object.freeze({
  accounts: false, // qeydiyyat, giriş, jetonlar
  store: false,    // mağaza (yalnız hesablar açıq olanda işləyir)
});
```

Bağlı olanda:

- başlıqda «Daxil ol» düyməsi, menyuda «Mağaza» yoxdur; `#magaza` ünvanı ana səhifəni açır;
- onlayn oyun hesabsız oynanılır: brauzer özü üçün təsadüfi açar yaradıb saxlayır (`server/guests.js`), rəqib oyunçunu
  «Qonaq 1234» adı ilə görür. Jeton qoyulmur, revanş və «Yeni rəqib» balans yoxlamadan işləyir;
- dəvət linkini açan dost hesaba daxil olmadan dərhal oyuna qoşulur;
- bütün nəticələr (onlayn da) oyunçunun brauzerində saxlanılır;
- `POST /api/register`, `POST /api/login`, `GET /api/me`, `POST /api/stats` və `POST /api/purchase` 403 qaytarır.

Yenidən açmaq üçün `accounts: true` (mağaza üçün həm də `store: true`) yazın, saytı yenidən yığın (`npm run build`) və
serveri yenidən başladın. Bazadakı köhnə hesablar və balanslar bu müddətdə toxunulmaz qalır. Mağazanı açmazdan əvvəl ödəniş
provayderini qoşmaq lazımdır (bax: «Mağaza və ödəniş»).

## Yerləşdirmə (deploy)

Sayt artıq tam statik deyil: hesablar, jeton balansı və onlayn oyun serverdə işləyir. Ona görə yalnız statik hostinq
(Netlify, GitHub Pages) kifayət etmir — Node.js və WebSocket dəstəkləyən host lazımdır (VPS, Render, Railway, Fly.io və s.).

```bash
npm ci && npm run build
PORT=3000 DATA_DIR=/var/lib/dama-arena node server/index.js
```

- Baza bir JSON faylıdır (`DATA_DIR/db.json`) — hostda **daimi disk** olmalıdır, yoxsa hər yenidən başlamada hesablar silinər.
- Onlayn oyunların vəziyyəti serverin yaddaşındadır: server **bir proses** kimi işləməlidir (bir neçə nüsxəyə bölmək olmaz).
  Server dayananda davam edən oyunların jetonları növbəti başlanğıcda sahiblərinə qaytarılır.
- HTTPS üçün serveri nginx/Caddy arxasına qoyun və `TRUST_PROXY=1` verin; brauzer `wss://` ilə avtomatik qoşulur.

## Jetonlar

Jetonlar yalnız hesablar açıq olanda işləyir.

| | |
| --- | --- |
| Yeni hesaba hədiyyə | 100 |
| Onlayn oyunda hər oyunçunun qoyduğu | 10 |
| Qalibin aldığı | 20 |
| Heç-heçə və ya ləğv olunan oyun | hər kəsə 10 qaytarılır |
| Botla və dostla bir ekranda oyun | pulsuz |

Bütün hərəkətlər hesabın tarixçəsinə yazılır (hesab menyusunda «Son əməliyyatlar»).

### Mağaza və ödəniş

Mağazanın paketləri `src/lib/economy.js`-dədir. `POST /api/purchase` hazırda jetonları **dərhal** hesaba yazır — real ödəniş
sistemi qoşulmayıb. Satışa başlamazdan əvvəl ödəniş provayderini qoşmaq lazımdır:

1. Brauzer provayderin ödəniş səhifəsini açır (sessiyanı serverdə yaradın, paket və hesab id-si ilə).
2. Provayder ödənişi təsdiqləyəndə serverin webhook ünvanına bildiriş göndərir.
3. Webhook imzanı yoxlayır və `accounts.purchase(userId, packId)` funksiyasını çağırır (`server/accounts.js`).
4. `POST /api/purchase` marşrutu ya silinir, ya da yalnız ödəniş sessiyası yaradır.

## Onlayn oyun

- **Rəqib tap:** eyni qaydalar və saatla axtaran iki oyunçu cütləşir, rənglər təsadüfi seçilir.
- **Dostu dəvət et:** `#oyna/KOD` linki yaradılır (30 dəqiqə keçərli). Dost linki açıb hesabına daxil olan kimi (hesablar
  bağlı olanda — dərhal) oyun başlayır.
- Saat 3+2, 5+3 və ya 10+5; saat serverdədir və ilk iki gedişdən sonra işə düşür.
- İlk iki gediş 30 saniyədə edilməsə, oyun ləğv olunur (jetonlar qaytarılır, statistikaya düşmür).
- Bağlantısı kəsilən oyunçu 60 saniyəyə qayıtmasa, uduzur. Səhifəni yeniləmək oyunu pozmur.
- Heç-heçə təklifi, təslim olmaq, revanş (rənglər dəyişir), «Yeni rəqib».
- Hər gediş serverdə brauzerdəki eyni mühərriklə (`src/game`) yoxlanılır; qəbul olunmayan gediş geri qaytarılır.

WebSocket protokolu (`/ws`, JSON mesajlar):

- brauzer → server: `hello {token}`, `seek {variant, clock}`, `invite {variant, clock}`, `join {code}`, `cancel`,
  `move {gameId, ply, path}`, `resign`, `draw`, `drawDecline`, `rematch`, `rematchDecline`, `leave`
- server → brauzer: `welcome {user}`, `user {user}`, `lobby {lobby}`, `game {game}`, `error {message}`, `auth`
- hesablar bağlı olanda `hello`-dakı `token` sessiya tokeni deyil, brauzerin qonaq açarıdır (48 simvollu hex);
  oyunun vəziyyətində `stake: 0`, `pot: null` olur

HTTP API: `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/me`, `POST /api/stats`, `POST /api/purchase`
(sessiya tokeni `Authorization: Bearer …` başlığında). Parollar `scrypt` ilə həşlənir; giriş və qeydiyyat cəhdləri IP üzrə məhdudlaşdırılır.

## Botun səviyyələri

Reytinqlər chess.com-dakı kompüter səviyyələri kimi Elo şkalasındadır (250-dən 2200-ə qədər).

| Səviyyə | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Elo | 250 | 400 | 550 | 700 | 850 | 1000 | 1200 | 1500 | 1800 | 2200 |

Botun gücü üç parametrlə tənzimlənir (`src/game/levels.js`): axtarışın dərinliyi, dərinlik bitəndən sonra məcburi vurma
zəncirinin izlənməsi və mövqeni qiymətləndirmə xətası — zəif bot gedişləri insan kimi «səhv qiymətləndirir», ən güclüsü
xətasız hesablayır. Qonşu səviyyələr arasındakı fərq bir-birinə qarşı oyunlarla yoxlanılıb (`npm run levels`): hər addım
140–380 Elo-ya uyğun nəticə verir. Mütləq rəqəmlər insanlara qarşı ölçülməyib — bu, chess.com şkalasına uyğunlaşdırılmış
təxmini reytinqdir.

## İmkanlar

- **İki qayda dəsti:** Rus daması (uçan dama, geriyə vurma, vurma zamanı dama olub davam etmək) və klassik ingilis daması
- Vurmaq məcburidir, zəncirvari vurma addım-addım seçilir, mümkün gedişlər lövhədə göstərilir; daşı sürükləmək də olur
- Gedişlərin tarixçəsi (notasiya: `c3-d4`, `c3:e5:g7`); botla oyunda geri alma və ipucu (lövhədə ox ilə)
- Heç-heçə: mövqenin üçqat təkrarı, uzun müddət yalnız dama gedişləri (Rus — 15, klassik — 40 gediş), onlayn razılaşma
- Telefonda oyun ekranı: yalnız rəqibin saatı, lövhə və sənin saatın (saatsız oyunda yalnız lövhə); qalan idarəetmə menyudadır
- Statistika: onlayn və botun hər səviyyəsi üzrə (hesabda — serverdə, qonaqda — brauzerdə)
- Lövhə və daş mövzuları, Web Audio ilə sintez olunan səslər, `prefers-reduced-motion` dəstəyi

## Layihənin quruluşu

```
server/
  index.js           HTTP server: API, WebSocket, sayt (dev: Vite, istehsal: dist/)
  api.js             qeydiyyat, giriş, hesab, statistika, mağaza
  accounts.js        hesablar, sessiyalar, jeton balansı, tarixçə
  online.js          rəqib axtarışı, dəvətlər, oyun otaqları, saat, nəticə və ödəniş
  guests.js          hesablar bağlı olanda onlayn oyunçular: qonaq açarından id və ad
  db.js              JSON baza (atomik yazma)
src/
  config.js          müvəqqəti bağlı imkanlar: giriş, mağaza (server də oxuyur)
  game/
    engine.js        qaydalar: gediş generasiyası, vurmalar, dama olmaq
    game.js          oyun vəziyyəti: növbə, saat, tarixçə, nəticə (brauzer də, server də işlədir)
    levels.js        botun 10 səviyyəsi
    ai.js            bot: negamax + alfa-beta, iterativ dərinləşmə, transpozisiya cədvəli
    ai.worker.js     botu fon axınında işə salır
  hooks/
    useDamaGame.js   bu cihazda oyun (botla, dostla)
    useOnline.js     serverlə WebSocket bağlantısı, lobbi
    useOnlineGame.js onlayn oyunun lövhəsi (serverin vəziyyəti ilə uzlaşdırma)
    useSelection.js  daşın seçilməsi və gedişin qurulması
  components/        Board, Clock, ClockColumn, GameControls, LobbyCard, LevelPicker, SetupModal, ResultModal, ...
  pages/             Home, Play, Rules, Store, Settings
  context/           AuthContext (hesab), PrefsContext (ayarlar)
  lib/               api.js, socket.js, economy.js, storage.js, sound.js
scripts/
  engine.test.js     mühərrik və bot testləri
  server.test.js     serverin inteqrasiya testləri (hesablar, onlayn oyun, jetonlar)
  levels.js          bot səviyyələrinin turniri
```

## Marşrutlar

- `#` — ana səhifə
- `#oyna` — oyun; `#oyna/KOD` — dostun dəvət linki
- `#qaydalar`, `#magaza` (mağaza bağlı olanda ana səhifəyə gedir), `#ayarlar`

## Lövhənin təsviri

Lövhə 64 elementli massivdir (`indeks = sətir × 8 + sütun`, sətir 0 — yuxarı).
Daşlar: `1` ağ daş, `2` ağ dama, `-1` qara daş, `-2` qara dama, `0` boş xana.
Yeni qayda variantı əlavə etmək üçün `engine.js`-dəki `VARIANTS` obyektinə yeni yazı əlavə etmək kifayətdir.
