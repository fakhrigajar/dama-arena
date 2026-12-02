// Dama arena — oyun mühərriki
// Lövhə: 64 elementli massiv, indeks = sətir * 8 + sütun (sətir 0 — yuxarı, qaraların tərəfi).
// Daşlar: 1 = ağ sadə daş, 2 = ağ dama, -1 = qara sadə daş, -2 = qara dama, 0 = boş.

export const WHITE = 1;
export const BLACK = -1;

export const VARIANTS = {
  russian: {
    id: 'russian',
    name: 'Rus daması',
    short: 'Rus',
    menCaptureBackward: true, // sadə daş geriyə də vura bilər
    flyingKings: true, // dama uzaq məsafəyə gedir və vurur
    promoteContinues: true, // vurma zamanı dama olan daş vurmağa davam edir
    firstPlayer: WHITE,
    drawPlies: 30, // 15 gediş (hər tərəfdən) yalnız dama gedişi, vurma yoxdursa — heç-heçə
    kingValue: 330,
  },
  english: {
    id: 'english',
    name: 'Klassik dama',
    short: 'Klassik',
    menCaptureBackward: false,
    flyingKings: false,
    promoteContinues: false,
    firstPlayer: BLACK,
    drawPlies: 80, // 40 gediş
    kingValue: 165,
  },
};

const DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export const sideOf = (p) => (p > 0 ? 1 : p < 0 ? -1 : 0);
export const isKing = (p) => p === 2 || p === -2;
export const isDark = (r, c) => (r + c) % 2 === 1;
export const rowOf = (i) => i >> 3;
export const colOf = (i) => i & 7;
const promotionRow = (side) => (side === WHITE ? 0 : 7);

// Hər xana və istiqamət üçün diaqonal şüalar əvvəlcədən hesablanır
const RAYS = [];
for (let i = 0; i < 64; i++) {
  const r = rowOf(i);
  const c = colOf(i);
  RAYS.push(
    DIRS.map(([dr, dc]) => {
      const ray = [];
      let rr = r + dr;
      let cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        ray.push(rr * 8 + cc);
        rr += dr;
        cc += dc;
      }
      return ray;
    }),
  );
}

export function initialBoard() {
  const b = new Array(64).fill(0);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!isDark(r, c)) continue;
      if (r < 3) b[r * 8 + c] = BLACK;
      else if (r > 4) b[r * 8 + c] = WHITE;
    }
  }
  return b;
}

// İstiqamətin həmin tərəf üçün "irəli" olub-olmaması (DIRS indeksi üzrə)
const isForward = (side, d) => (side === WHITE ? d < 2 : d >= 2);

function quietMovesFor(board, from, side, v, out) {
  const p = board[from];
  const king = isKing(p);
  for (let d = 0; d < 4; d++) {
    if (!king && !isForward(side, d)) continue;
    const ray = RAYS[from][d];
    if (king && v.flyingKings) {
      for (let k = 0; k < ray.length && board[ray[k]] === 0; k++) {
        out.push({ from, to: ray[k], path: [from, ray[k]], captures: [], promotes: false });
      }
    } else if (ray.length && board[ray[0]] === 0) {
      const to = ray[0];
      out.push({
        from,
        to,
        path: [from, to],
        captures: [],
        promotes: !king && rowOf(to) === promotionRow(side),
      });
    }
  }
}

function capturesFor(board, from, side, v, out) {
  const startPiece = board[from];
  const path = [from];
  const captured = [];
  board[from] = 0; // gedən daş öz xanasından keçə bilsin

  const record = (pc) => {
    out.push({
      from,
      to: path[path.length - 1],
      path: path.slice(),
      captures: captured.slice(),
      promotes: !isKing(startPiece) && isKing(pc),
    });
  };

  // Bu mövqedən ən azı bir vurma tapılıbsa true qaytarır (tamamlanmış ardıcıllıqlar out-a yazılır)
  const dfs = (pos, pc) => {
    let found = false;
    const king = isKing(pc);
    for (let d = 0; d < 4; d++) {
      if (!king && !v.menCaptureBackward && !isForward(side, d)) continue;
      const ray = RAYS[pos][d];

      if (king && v.flyingKings) {
        let k = 0;
        while (k < ray.length && board[ray[k]] === 0) k++;
        if (k >= ray.length) continue;
        const victim = ray[k];
        if (sideOf(board[victim]) !== -side || captured.includes(victim)) continue;
        const landings = [];
        for (let m = k + 1; m < ray.length && board[ray[m]] === 0; m++) landings.push(ray[m]);
        if (!landings.length) continue;

        found = true;
        captured.push(victim);
        // Vurmağa davam etmək mümkün olan xanalar varsa, yalnız onlara düşmək olar
        let anyContinuation = false;
        const terminal = [];
        for (const land of landings) {
          path.push(land);
          if (dfs(land, pc)) anyContinuation = true;
          else terminal.push(land);
          path.pop();
        }
        if (!anyContinuation) {
          for (const land of terminal) {
            path.push(land);
            record(pc);
            path.pop();
          }
        }
        captured.pop();
      } else {
        if (ray.length < 2) continue;
        const victim = ray[0];
        const land = ray[1];
        if (sideOf(board[victim]) !== -side || captured.includes(victim) || board[land] !== 0) continue;

        found = true;
        captured.push(victim);
        path.push(land);
        const promotesHere = !king && rowOf(land) === promotionRow(side);
        const npc = promotesHere ? side * 2 : pc;
        if (promotesHere && !v.promoteContinues) {
          record(npc);
        } else if (!dfs(land, npc)) {
          record(npc);
        }
        path.pop();
        captured.pop();
      }
    }
    return found;
  };

  dfs(from, startPiece);
  board[from] = startPiece;
}

export function generateCaptures(board, side, v) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    if (sideOf(board[i]) === side) capturesFor(board, i, side, v, out);
  }
  return out;
}

// Qanuni gedişlər: vurma varsa, yalnız vurmalar (vurmaq məcburidir)
export function generateMoves(board, side, v) {
  const caps = generateCaptures(board, side, v);
  if (caps.length) return caps;
  const out = [];
  for (let i = 0; i < 64; i++) {
    if (sideOf(board[i]) === side) quietMovesFor(board, i, side, v, out);
  }
  return out;
}

export function applyMove(board, move) {
  const b = board.slice();
  const p = b[move.from];
  b[move.from] = 0;
  for (const c of move.captures) b[c] = 0;
  b[move.to] = move.promotes ? sideOf(p) * 2 : p;
  return b;
}

// AI üçün yerində dəyişmə (sürət üçün)
export function makeMove(board, move) {
  const p = board[move.from];
  const undo = { p, caps: move.captures.map((c) => board[c]) };
  board[move.from] = 0;
  for (const c of move.captures) board[c] = 0;
  board[move.to] = move.promotes ? sideOf(p) * 2 : p;
  return undo;
}

export function unmakeMove(board, move, undo) {
  board[move.to] = 0;
  board[move.from] = undo.p;
  for (let k = 0; k < move.captures.length; k++) board[move.captures[k]] = undo.caps[k];
}

// İki xana arasındakı (bir diaqonal üzərində) xanalar
export function between(a, b) {
  const dr = Math.sign(rowOf(b) - rowOf(a));
  const dc = Math.sign(colOf(b) - colOf(a));
  const out = [];
  let r = rowOf(a) + dr;
  let c = colOf(a) + dc;
  while (r !== rowOf(b) || c !== colOf(b)) {
    out.push(r * 8 + c);
    r += dr;
    c += dc;
    if (r < 0 || r > 7 || c < 0 || c > 7) break;
  }
  return out;
}

export const sqName = (i) => 'abcdefgh'[colOf(i)] + (8 - rowOf(i));

export const moveNotation = (move) =>
  move.captures.length ? move.path.map(sqName).join(':') : `${sqName(move.from)}-${sqName(move.to)}`;

export const positionKey = (board, turn) => turn + ':' + board.join(',');

export function countPieces(board, side) {
  let n = 0;
  for (let i = 0; i < 64; i++) if (sideOf(board[i]) === side) n++;
  return n;
}

export const samePath = (a, b) => a && b && a.length === b.length && a.every((x, i) => x === b[i]);
