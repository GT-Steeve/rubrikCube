/**
 * solver.js
 * Résout le cube avec la méthode débutant, étape par étape, à partir de
 * N'IMPORTE QUEL état. Sert aux boutons « Résoudre » et « Guide ».
 *
 *   1. Croix blanche     → recherche des coups les plus courts (IDDFS)
 *   2 à 7.               → les règles de la méthode, comme dans le guide
 *
 * Couleurs : 'U' = blanc, 'D' = jaune (couleur d'origine de chaque face).
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { CubeModel, rotateVec } = RC;
const { parseAlgorithm, moveToTurn } = RC;
const { stepStatuses } = RC;

const AXIS_INDEX = { x: 0, y: 1, z: 2 };
const FACES = ['U', 'D', 'R', 'L', 'F', 'B'];
const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
const WHITE = 'U';
const YELLOW = 'D';

const key = (p, n) => `${p}|${n}`;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// ---------------------------------------------------------------------------
// Représentation rapide pour la recherche : 54 stickers (« facelets ») et,
// pour chaque mouvement, la permutation qu'il leur applique.
// ---------------------------------------------------------------------------

const FACELETS = [];
const FACELET_INDEX = new Map();
for (const cubie of new CubeModel().cubies) {
  for (const s of cubie.stickers) {
    FACELET_INDEX.set(key(cubie.pos, s.n), FACELETS.length);
    FACELETS.push({ p: cubie.pos.slice(), n: s.n.slice() });
  }
}

function permutationOf(move) {
  const turn = moveToTurn(move);
  const idx = AXIS_INDEX[turn.axis];
  return FACELETS.map(({ p, n }) => {
    if (!turn.layers.includes(p[idx])) return FACELET_INDEX.get(key(p, n));
    return FACELET_INDEX.get(key(rotateVec(p, turn.axis, turn.angle), rotateVec(n, turn.axis, turn.angle)));
  });
}

const SEARCH_MOVES = [];
for (const face of FACES) {
  for (const amount of [1, -1, 2]) {
    const move = { name: face, amount };
    SEARCH_MOVES.push({ face, move, perm: permutationOf(move) });
  }
}

// U^0, U^1, U^2, U^3 : pour accepter une croix « juste à un tour de U près »
const IDENTITY = FACELETS.map((_, i) => i);
const U_POWERS = [IDENTITY, permutationOf({ name: 'U', amount: 1 }), permutationOf({ name: 'U', amount: 2 }), permutationOf({ name: 'U', amount: -1 })];

// ---------------------------------------------------------------------------
// Outils sur le modèle
// ---------------------------------------------------------------------------

function findPiece(m, colors) {
  return m.cubies.find((c) => sameSet(c.stickers.map((s) => s.c), colors));
}

function faceletOf(cubie, color) {
  const s = cubie.stickers.find((st) => st.c === color);
  return FACELET_INDEX.get(key(cubie.pos, s.n));
}

/** Position cible d'une pièce : la somme des directions des centres de ses couleurs. */
function targetPos(m, colors) {
  return colors.reduce((pos, c) => add(pos, m.faceOfColor(c)), [0, 0, 0]);
}

function targetFacelet(m, colors, color) {
  return FACELET_INDEX.get(key(targetPos(m, colors), m.faceOfColor(color)));
}

function faceLetterOf(normal) {
  const letters = { '0,1,0': 'U', '0,-1,0': 'D', '1,0,0': 'R', '-1,0,0': 'L', '0,0,1': 'F', '0,0,-1': 'B' };
  return letters[normal.join(',')];
}

/** Réécrit un algorithme « vu depuis » une autre face avant (rotation autour de U). */
const RIGHT_OF = { F: 'R', R: 'B', B: 'L', L: 'F' };
const LEFT_OF = { F: 'L', L: 'B', B: 'R', R: 'F' };
function fromFront(alg, front) {
  const map = { F: front, R: RIGHT_OF[front], L: LEFT_OF[front], B: RIGHT_OF[RIGHT_OF[front]], U: 'U', D: 'D' };
  return alg.replace(/[FRBLUD]/g, (ch) => map[ch]);
}

/** Fusionne les mouvements successifs d'une même face : U U → U2, R R' → rien. */
function simplify(moves) {
  const out = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.name === m.name) {
      const q = (((last.amount + m.amount) % 4) + 4) % 4;
      out.pop();
      if (q === 1) out.push({ name: m.name, amount: 1 });
      else if (q === 2) out.push({ name: m.name, amount: 2 });
      else if (q === 3) out.push({ name: m.name, amount: -1 });
    } else {
      out.push({ ...m });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Orientation : amener le centre d'une couleur en haut
// ---------------------------------------------------------------------------

function orient(m, color, apply) {
  for (const rot of ['', 'z2', 'x', "x'", 'z', "z'"]) {
    const probe = m.clone();
    for (const mv of parseAlgorithm(rot)) probe.applyTurn(moveToTurn(mv));
    if (probe.centerColor([0, 1, 0]) === color) {
      if (rot) apply(rot);
      return;
    }
  }
}

// ---------------------------------------------------------------------------
// Étape 1 : croix blanche (recherche)
// ---------------------------------------------------------------------------

function dfs(cur, goals, depth, lastFace, path) {
  if (depth === 0) return goals.some((g) => g.every((v, i) => v === cur[i]));
  for (const mv of SEARCH_MOVES) {
    if (mv.face === lastFace) continue;
    if (OPPOSITE[mv.face] === lastFace && mv.face < lastFace) continue; // un seul ordre pour R L / L R
    const next = cur.map((i) => mv.perm[i]);
    path.push(mv.move);
    if (dfs(next, goals, depth - 1, mv.face, path)) return true;
    path.pop();
  }
  return false;
}

function solveCross(m, apply) {
  const remaining = ['F', 'R', 'B', 'L'].map((c) => [WHITE, c]);
  const placed = [];

  while (remaining.length) {
    let found = null;
    for (let depth = 0; depth <= 8 && !found; depth++) {
      for (const piece of remaining) {
        const group = [...placed, piece];
        const cur = [];
        const target = [];
        for (const colors of group) {
          const cubie = findPiece(m, colors);
          for (const c of colors) {
            cur.push(faceletOf(cubie, c));
            target.push(targetFacelet(m, colors, c));
          }
        }
        const goals = U_POWERS.map((perm) => target.map((i) => perm[i]));
        const path = [];
        if (dfs(cur, goals, depth, null, path)) {
          found = { piece, path };
          break;
        }
      }
    }
    if (!found) throw new Error('Croix : aucune solution trouvée');
    apply(found.path);
    placed.push(found.piece);
    remaining.splice(remaining.indexOf(found.piece), 1);
  }
  for (let k = 0; k < 4 && !m.isCrossDone(WHITE); k++) apply('U');
}

// ---------------------------------------------------------------------------
// Étape 2 : coins blancs (blanc en haut) — répéter R' D' R D
// ---------------------------------------------------------------------------

const CORNER_MACRO = {
  '1,1': "R' D' R D",
  '-1,1': "F' D' F D",
  '-1,-1': "L' D' L D",
  '1,-1': "B' D' B D",
};

function solveWhiteCorners(m, apply) {
  const corners = [['F', 'R'], ['R', 'B'], ['B', 'L'], ['L', 'F']].map((pair) => [WHITE, ...pair]);
  for (let guard = 0; guard < 30; guard++) {
    const unsolved = corners.filter((colors) => !m.cubieSolved(findPiece(m, colors)));
    if (!unsolved.length) return;
    // De préférence un coin déjà en bas
    const colors = unsolved.find((cs) => findPiece(m, cs).pos[1] === -1) || unsolved[0];
    const cubie = findPiece(m, colors);
    const target = targetPos(m, colors);
    const slot = `${target[0]},${target[2]}`;

    if (cubie.pos[1] === 1) {
      const here = `${cubie.pos[0]},${cubie.pos[2]}`;
      if (here === slot) {
        // Bon emplacement mais mal tourné : on répète la formule
        for (let i = 0; i < 6 && !m.cubieSolved(cubie); i++) apply(CORNER_MACRO[slot]);
      } else {
        apply(CORNER_MACRO[here]); // on le fait descendre
      }
      continue;
    }
    // En bas : tourner D jusqu'à être sous son emplacement, puis répéter la formule
    for (let k = 0; k < 4 && !(cubie.pos[0] === target[0] && cubie.pos[2] === target[2]); k++) apply('D');
    for (let i = 0; i < 6 && !m.cubieSolved(cubie); i++) apply(CORNER_MACRO[slot]);
  }
  throw new Error('Coins blancs : échec');
}

// ---------------------------------------------------------------------------
// Étape 3 : deuxième couronne (jaune en haut)
// ---------------------------------------------------------------------------

const EDGE_RIGHT = "U R U' R' U' F' U F";
const EDGE_LEFT = "U' L' U L U F U' F'";

function solveSecondLayer(m, apply) {
  const sides = ['F', 'R', 'B', 'L'];
  const edges = [['F', 'R'], ['R', 'B'], ['B', 'L'], ['L', 'F']];
  for (let guard = 0; guard < 30; guard++) {
    const unsolved = edges.filter((colors) => !m.cubieSolved(findPiece(m, colors)));
    if (!unsolved.length) return;
    const inTop = unsolved.find((colors) => findPiece(m, colors).pos[1] === 1);

    if (inTop) {
      const cubie = findPiece(m, inTop);
      const sideColor = () => cubie.stickers.find((s) => s.n[1] === 0);
      // Tourner U jusqu'à aligner la couleur de côté avec son centre (le « T »)
      for (let k = 0; k < 4; k++) {
        const s = sideColor();
        if (m.centerColor(s.n) === s.c) break;
        apply('U');
      }
      const side = sideColor();
      const topColor = cubie.stickers.find((s) => s.n[1] === 1).c;
      const front = faceLetterOf(side.n);
      // Couleur du dessus = centre de droite → formule « vers la droite »
      const rightCenter = m.centerColor(rightNormal(front));
      apply(fromFront(topColor === rightCenter ? EDGE_RIGHT : EDGE_LEFT, front));
    } else {
      // Arête coincée au milieu, mal placée : on la fait remonter
      const cubie = findPiece(m, unsolved[0]);
      const front = sides.find((f) => {
        const pos = add(normalOf(f), normalOf(RIGHT_OF[f]));
        return pos[0] === cubie.pos[0] && pos[2] === cubie.pos[2];
      });
      apply(fromFront(EDGE_RIGHT, front));
    }
  }
  throw new Error('Deuxième couronne : échec');
}

function normalOf(letter) {
  return { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] }[letter];
}

function rightNormal(front) {
  return normalOf(RIGHT_OF[front]);
}

// ---------------------------------------------------------------------------
// Étape 4 : croix jaune
// ---------------------------------------------------------------------------

const UP = [0, 1, 0];
const TOP_EDGES = { F: [0, 1, 1], R: [1, 1, 0], B: [0, 1, -1], L: [-1, 1, 0] };
const LINE_ALG = "F R U R' U' F'";
const L_ALG = "F U R U' R' F'";

function solveYellowCross(m, apply) {
  for (let guard = 0; guard < 8; guard++) {
    const o = {};
    for (const [face, pos] of Object.entries(TOP_EDGES)) o[face] = m.colorAt(pos, UP) === YELLOW;
    const count = Object.values(o).filter(Boolean).length;
    if (count === 4) return;
    if (count === 0) {
      apply(LINE_ALG); // point → « L »
    } else if ((o.R && o.L) || (o.F && o.B)) {
      if (o.F) apply('U'); // ligne à l'horizontale
      apply(LINE_ALG);
    } else {
      // « L » : le placer derrière et à gauche
      for (let k = 0; k < 4; k++) {
        if (m.colorAt(TOP_EDGES.B, UP) === YELLOW && m.colorAt(TOP_EDGES.L, UP) === YELLOW) break;
        apply('U');
      }
      apply(L_ALG);
    }
  }
  throw new Error('Croix jaune : échec');
}

// ---------------------------------------------------------------------------
// Étape 5 : face jaune (Sune)
// ---------------------------------------------------------------------------

const SUNE = "R U R' U R U2 R'";
const TOP_CORNERS = [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]];
const UFL = [-1, 1, 1];

function solveYellowFace(m, apply) {
  for (let guard = 0; guard < 8; guard++) {
    const count = TOP_CORNERS.filter((p) => m.colorAt(p, UP) === YELLOW).length;
    if (count === 4) return;
    let ready;
    if (count === 1) ready = () => m.colorAt(UFL, UP) === YELLOW;
    else if (count === 0) ready = () => m.colorAt(UFL, [-1, 0, 0]) === YELLOW;
    else ready = () => m.colorAt(UFL, [0, 0, 1]) === YELLOW;
    for (let k = 0; k < 4 && !ready(); k++) apply('U');
    apply(SUNE);
  }
  throw new Error('Face jaune : échec');
}

// ---------------------------------------------------------------------------
// Étapes 6 et 7 : permutations de la dernière couche
// ---------------------------------------------------------------------------

const CORNER_PERM = "R' F R' B2 R F' R' B2 R2";
const EDGE_PERM = "R U' R U R U R U' R' U' R2";
const BACK = [0, 0, -1];

/** Plus petit nombre de U (0 à 3) qui rend `test` vrai, ou -1. */
function findU(m, test) {
  for (let k = 0; k < 4; k++) {
    const probe = m.clone();
    for (let i = 0; i < k; i++) probe.applyTurn(moveToTurn({ name: 'U', amount: 1 }));
    if (test(probe)) return k;
  }
  return -1;
}

function applyU(k, apply) {
  if (k === 1) apply('U');
  else if (k === 2) apply('U2');
  else if (k === 3) apply("U'");
}

function solveYellowCorners(m, apply) {
  for (let guard = 0; guard < 6; guard++) {
    const k = findU(m, (p) => p.areCornersPermuted(YELLOW));
    if (k >= 0) {
      applyU(k, apply);
      return;
    }
    // Des « phares » : deux coins de même couleur sur un côté → à l'arrière
    const h = findU(m, (p) => p.colorAt([-1, 1, -1], BACK) === p.colorAt([1, 1, -1], BACK));
    if (h >= 0) applyU(h, apply);
    apply(CORNER_PERM);
  }
  throw new Error('Coins jaunes : échec');
}

function solveYellowEdges(m, apply) {
  for (let guard = 0; guard < 6; guard++) {
    const k = findU(m, (p) => p.isSolved());
    if (k >= 0) {
      applyU(k, apply);
      return;
    }
    // Une face complète (la « barre ») → à l'arrière
    const bar = findU(m, (p) => {
      const cols = [[-1, 1, -1], [0, 1, -1], [1, 1, -1]].map((pos) => p.colorAt(pos, BACK));
      return cols.every((c) => c === cols[0]);
    });
    if (bar >= 0) applyU(bar, apply);
    apply(EDGE_PERM);
  }
  throw new Error('Arêtes jaunes : échec');
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

const SOLVERS = [solveCross, solveWhiteCorners, solveSecondLayer, solveYellowCross, solveYellowFace, solveYellowCorners, solveYellowEdges];

/**
 * Mouvements qui terminent les étapes 1 à `stepIndex + 1` (les étapes déjà
 * faites sont sautées). Le modèle passé n'est pas modifié.
 * @returns {{name: string, amount: number}[]}
 */
function solveUpTo(model, stepIndex) {
  const m = model.clone();
  const out = [];
  const apply = (alg) => {
    const moves = typeof alg === 'string' ? parseAlgorithm(alg) : alg;
    for (const mv of moves) {
      m.applyTurn(moveToTurn(mv));
      out.push(mv);
    }
  };

  for (let s = 0; s <= stepIndex; s++) {
    if (stepStatuses(m)[s]) continue;
    orient(m, s <= 1 ? WHITE : YELLOW, apply);
    SOLVERS[s](m, apply);
    if (!stepStatuses(m)[s]) throw new Error(`Étape ${s + 1} : le solveur n'a pas abouti`);
  }
  return simplify(out);
}

Object.assign(RC, { simplify, solveUpTo });
})();
