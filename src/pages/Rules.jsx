import Board from '../components/Board.jsx';
import { initialBoard } from '../game/engine.js';
import { ACCOUNTS } from '../config.js';

const sq = (n) => (8 - Number(n[1])) * 8 + 'abcdefgh'.indexOf(n[0]);
function pos({ w = [], W = [], b = [], B = [] }) {
  const board = new Array(64).fill(0);
  w.forEach((n) => (board[sq(n)] = 1));
  W.forEach((n) => (board[sq(n)] = 2));
  b.forEach((n) => (board[sq(n)] = -1));
  B.forEach((n) => (board[sq(n)] = -2));
  return board;
}
const set = (...names) => new Set(names.map(sq));
const line = (...names) => names.map(sq);

const DIAGRAMS = [
  {
    title: 'Lövhə və başlanğıc',
    text: 'Lövhə 8×8-dir, oyun yalnız tünd xanalarda gedir. Hər tərəfin 12 daşı üç sırada düzülür. Lövhə elə qoyulur ki, oyunçunun sol alt küncündə tünd xana (a1) olsun.',
    board: initialBoard(),
  },
  {
    title: 'Sadə gediş',
    text: 'Sadə daş diaqonal üzrə bir xana irəli, boş xanaya gedir. Geri getmək olmaz.',
    board: pos({ w: ['c3'], b: ['f6'] }),
    marks: { hops: set('b4', 'd4') },
    arrows: [{ path: line('c3', 'd4') }, { path: line('c3', 'b4') }],
  },
  {
    title: 'Vurma məcburidir',
    text: 'Rəqib daşının arxasındakı xana boşdursa, üstündən tullanıb onu vurursan. Vurmaq imkanı varsa, adi gediş etmək olmaz.',
    board: pos({ w: ['c3', 'g3'], b: ['d4'] }),
    marks: { highlight: set('d4') },
    arrows: [{ path: line('c3', 'e5') }],
  },
  {
    title: 'Zəncirvari vurma',
    text: 'Vurduqdan sonra yenə vurmaq mümkündürsə, gediş davam edir — bir gedişdə bir neçə daş götürülür. Vurulan daşlar gediş bitəndən sonra çıxarılır, eyni daşı iki dəfə vurmaq olmaz.',
    board: pos({ w: ['a1'], b: ['b2', 'd4', 'f6'] }),
    marks: { highlight: set('b2', 'd4', 'f6') },
    arrows: [{ path: line('a1', 'c3', 'e5', 'g7') }],
  },
  {
    title: 'Geriyə vurma',
    text: 'Rus damasında sadə daş həm irəli, həm də geri vura bilər. Klassik damada sadə daş yalnız irəli vurur.',
    board: pos({ w: ['e5'], b: ['d4', 'h8'] }),
    marks: { highlight: set('d4') },
    arrows: [{ path: line('e5', 'c3') }],
    tag: 'Rus daması',
  },
  {
    title: 'Dama olmaq',
    text: 'Rəqibin son sırasına çatan daş dama olur. Rus damasında vurma zamanı dama olan daş vurmağa dama kimi davam edir; klassik damada isə gediş orada bitir.',
    board: pos({ w: ['d6'], b: ['e7', 'g7'] }),
    marks: { highlight: set('e7', 'g7') },
    arrows: [{ path: line('d6', 'f8', 'h6') }],
  },
  {
    title: 'Uçan dama',
    text: 'Rus damasında dama diaqonal üzrə istənilən sayda boş xana gedir. Klassik damada dama bir xana gedir, amma istənilən istiqamətdə — irəli və geri.',
    board: pos({ W: ['c1'], b: ['g7'] }),
    marks: { hops: set('d2', 'e3', 'f4', 'g5', 'h6', 'b2', 'a3') },
    arrows: [{ path: line('c1', 'h6') }, { path: line('c1', 'a3') }],
    tag: 'Rus daması',
  },
  {
    title: 'Dama uzaqdan vurur',
    text: 'Dama vurduğu daşdan sonrakı istənilən boş xanaya düşə bilər. Amma xanalardan birindən vurmağa davam etmək mümkündürsə, məhz o xananı seçməlisən.',
    board: pos({ W: ['a1'], b: ['c3', 'f4'] }),
    marks: { highlight: set('c3', 'f4'), hops: set('e5') },
    arrows: [{ path: line('a1', 'e5', 'g3') }],
    tag: 'Rus daması',
  },
];

const COMPARE = [
  ['İlk gedişi edən', 'Ağlar', 'Qaralar'],
  ['Sadə daş geriyə vurur', 'Bəli', 'Xeyr'],
  ['Dama necə gedir', 'İstənilən sayda xana', 'Bir xana, istənilən istiqamətdə'],
  ['Vurma zamanı dama olmaq', 'Dama kimi vurmağa davam edir', 'Gediş bitir'],
  ['Vurmaq məcburidir', 'Bəli', 'Bəli'],
  ['Ən çox daş vurmaq məcburidir', 'Xeyr, istənilən vurma seçilir', 'Xeyr, istənilən vurma seçilir'],
  ['Uzun sakit oyunda heç-heçə', '15 gediş yalnız dama ilə, vurmasız', '40 gediş yalnız dama ilə, vurmasız'],
];

export default function Rules({ theme, onStart }) {
  return (
    <main className="px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <div className="mx-auto max-w-[1240px]">
        <h1 className="text-[36px] font-medium sm:text-[52px]">Dama qaydaları</h1>
        <p className="mt-3 max-w-[680px] text-[17px] text-maple/80">
          Dama iki nəfərlik strategiya oyunudur. Məqsəd rəqibin bütün daşlarını vurmaq və ya onu gediş edə bilməyəcəyi
          vəziyyətə salmaqdır. Dama arenada iki qayda dəsti var: <b className="text-ivory">Rus daması</b> və{' '}
          <b className="text-ivory">klassik (ingilis) dama</b>.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {DIAGRAMS.map((d) => (
            <article key={d.title} className="card flex flex-col overflow-hidden">
              <div className="p-3 pb-0">
                <Board
                  board={d.board}
                  theme={theme}
                  small
                  marks={d.marks}
                  arrows={d.arrows}
                  ariaLabel={`Diaqram: ${d.title}`}
                />
              </div>
              <div className="flex-1 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[17px] font-medium">{d.title}</h2>
                  {d.tag && (
                    <span className="rounded-full bg-nar/15 px-2 py-0.5 text-[12px] font-extrabold text-nar-light">{d.tag}</span>
                  )}
                </div>
                <p className="mt-2 text-[15px] text-maple/75">{d.text}</p>
              </div>
            </article>
          ))}
        </div>

        <section className="mt-14 grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="card overflow-hidden">
            <h2 className="px-5 pt-5 text-[24px] font-medium sm:text-[28px]">Rus və klassik dama: fərqlər</h2>
            <div className="overflow-x-auto p-2 sm:p-3">
              <table className="w-full min-w-[520px] text-[15px]">
                <thead>
                  <tr className="text-left text-[13px] text-maple/60">
                    <th className="px-3 py-2 font-semibold">Qayda</th>
                    <th className="px-3 py-2 font-semibold">Rus daması</th>
                    <th className="px-3 py-2 font-semibold">Klassik dama</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map(([k, a, b]) => (
                    <tr key={k} className="border-t border-white/[0.06]">
                      <td className="px-3 py-2.5 font-semibold">{k}</td>
                      <td className="px-3 py-2.5 text-maple/85">{a}</td>
                      <td className="px-3 py-2.5 text-maple/85">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-5">
            <div className="card p-5 sm:p-6">
              <h2 className="text-[22px] font-medium">Oyunun sonu</h2>
              <ul className="mt-3 space-y-2 text-[15px] text-maple/80">
                <li>
                  <b className="text-ivory">Qələbə</b> — rəqibin bütün daşları vurulanda və ya onun gediş etməyə yeri
                  qalmayanda. Saatlı oyunda vaxtı bitən, ya da təslim olan uduzur.
                </li>
                <li>
                  <b className="text-ivory">Heç-heçə</b> — eyni mövqe üç dəfə təkrarlananda, yaxud uzun müddət yalnız
                  damalarla oynanılıb heç bir daş vurulmayanda. Onlayn oyunda oyunçular heç-heçəyə razılaşa da bilər.
                </li>
                <li>
                  <b className="text-ivory">Onlayn oyun</b> — saat ilk iki gedişdən sonra işə düşür. İlk gedişlər 30 saniyədə
                  edilməsə, oyun ləğv olunur{ACCOUNTS && ' və jetonlar qaytarılır'}. Bağlantısı kəsilən oyunçu bir dəqiqəyə
                  qayıtmasa, uduzur.
                </li>
              </ul>
            </div>
            <div className="card p-5 sm:p-6">
              <h2 className="text-[22px] font-medium">Gedişlərin yazılışı</h2>
              <p className="mt-3 text-[15px] text-maple/80">
                Sütunlar a–h hərfləri, sıralar 1–8 rəqəmləri ilə işarələnir (ağların tərəfindən).{' '}
                <b className="text-ivory">c3-d4</b> — adi gediş, <b className="text-nar-light">c3:e5:g7</b> — vurma
                (iki nöqtə hər tullanmanı ayırır).
              </p>
            </div>
          </div>
        </section>

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="text-[17px] text-maple/80">Qaydalar aydındır? Lövhə səni gözləyir.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn-primary" onClick={() => onStart({ mode: 'ai', variant: 'russian' })}>
              Rus daması oyna
            </button>
            <button className="btn-ghost" onClick={() => onStart({ mode: 'ai', variant: 'english' })}>
              Klassik dama oyna
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
