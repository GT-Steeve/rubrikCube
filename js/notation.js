/**
 * notation.js
 * Analyse de la notation officielle (Singmaster) :
 *   "R U R' U'"  →  [{ name: 'R', amount: 1 }, { name: 'U', amount: 1 }, ...]
 *
 * amount : 1 = quart de tour horaire, -1 = antihoraire ('), 2 = demi-tour, -2 = 2'
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

/** Pour chaque mouvement : axe, couches concernées et angle d'un quart de tour horaire. */
const MOVES = {
  R: { axis: 'x', layers: [1], angle: -90 },
  L: { axis: 'x', layers: [-1], angle: 90 },
  M: { axis: 'x', layers: [0], angle: 90 }, // suit L
  U: { axis: 'y', layers: [1], angle: -90 },
  D: { axis: 'y', layers: [-1], angle: 90 },
  E: { axis: 'y', layers: [0], angle: 90 }, // suit D
  F: { axis: 'z', layers: [1], angle: -90 },
  B: { axis: 'z', layers: [-1], angle: 90 },
  S: { axis: 'z', layers: [0], angle: -90 }, // suit F
  // Mouvements larges (deux couches)
  r: { axis: 'x', layers: [0, 1], angle: -90 },
  l: { axis: 'x', layers: [-1, 0], angle: 90 },
  u: { axis: 'y', layers: [0, 1], angle: -90 },
  d: { axis: 'y', layers: [-1, 0], angle: 90 },
  f: { axis: 'z', layers: [0, 1], angle: -90 },
  b: { axis: 'z', layers: [-1, 0], angle: 90 },
  // Rotations du cube entier
  x: { axis: 'x', layers: [-1, 0, 1], angle: -90 },
  y: { axis: 'y', layers: [-1, 0, 1], angle: -90 },
  z: { axis: 'z', layers: [-1, 0, 1], angle: -90 },
};

const MOVE_NAMES = Object.keys(MOVES);

const TOKEN = /^([RLUDFB]w|[RLUDFBMESrludfbxyz])(2'|'2|2|')?$/;

/** "R'" → { name: 'R', amount: -1 } */
function parseMove(token) {
  const m = TOKEN.exec(token);
  if (!m) throw new Error(`Mouvement inconnu : « ${token} »`);
  let name = m[1];
  if (name.length === 2) name = name[0].toLowerCase(); // Rw → r
  const suffix = m[2] || '';
  let amount = 1;
  if (suffix === "'") amount = -1;
  else if (suffix === '2') amount = 2;
  else if (suffix === "2'" || suffix === "'2") amount = -2;
  return { name, amount };
}

/** Découpe une chaîne en mouvements. Les parenthèses sont ignorées. */
function parseAlgorithm(text) {
  const clean = text
    .replace(/[’‘`´]/g, "'")
    .replace(/[()[\]]/g, ' ')
    .trim();
  if (!clean) return [];
  // Sépare aussi les mouvements collés : "RUR'U'" → R U R' U'
  const tokens = clean.match(/([RLUDFB]w|[RLUDFBMESrludfbxyz])(2'|'2|2|')?|\S/g) || [];
  return tokens.map(parseMove);
}

function formatMove(move) {
  const suffix = { 1: '', [-1]: "'", 2: '2', [-2]: "2'" }[move.amount];
  return move.name + suffix;
}

function formatAlgorithm(moves) {
  return moves.map(formatMove).join(' ');
}

const MOVE_LABELS = {
  R: 'face de droite', L: 'face de gauche', U: 'face du haut', D: 'face du bas',
  F: 'face avant', B: 'face arrière',
  M: 'tranche du milieu (verticale)', E: 'tranche du milieu (horizontale)', S: 'tranche du milieu (de face)',
  r: 'deux couches de droite', l: 'deux couches de gauche', u: 'deux couches du haut',
  d: 'deux couches du bas', f: 'deux couches avant', b: 'deux couches arrière',
  x: 'cube entier (comme R)', y: 'cube entier (comme U)', z: 'cube entier (comme F)',
};

/** "R'" → "face de droite, sens antihoraire" */
function describeMove(move) {
  const sens = Math.abs(move.amount) === 2 ? 'demi-tour' : move.amount > 0 ? 'sens horaire' : 'sens antihoraire';
  return `${MOVE_LABELS[move.name]}, ${sens}`;
}

const isRotation = (move) => move.name === 'x' || move.name === 'y' || move.name === 'z';

function invertMove(move) {
  return { name: move.name, amount: -move.amount };
}

function invertAlgorithm(moves) {
  return moves.slice().reverse().map(invertMove);
}

/** Convertit un mouvement en rotation concrète pour le modèle et la vue. */
function moveToTurn(move) {
  const base = MOVES[move.name];
  return { axis: base.axis, layers: base.layers, angle: base.angle * move.amount };
}

/**
 * Retrouve le mouvement correspondant à une rotation d'une seule couche.
 * @param {'x'|'y'|'z'} axis  @param {number} layer  -1, 0 ou 1
 * @param {number} angle  +90 ou -90, autour de l'axe positif
 */
function moveFromTurn(axis, layer, angle) {
  for (const [name, def] of Object.entries(MOVES)) {
    if (def.axis === axis && def.layers.length === 1 && def.layers[0] === layer) {
      return { name, amount: angle / def.angle };
    }
  }
  return null;
}

/** Mélange aléatoire : jamais deux fois le même axe d'affilée. */
function randomScramble(length = 20) {
  const faces = ['R', 'L', 'U', 'D', 'F', 'B'];
  const amounts = [1, -1, 2];
  const moves = [];
  let lastAxis = null;
  while (moves.length < length) {
    const name = faces[Math.floor(Math.random() * faces.length)];
    const axis = MOVES[name].axis;
    if (axis === lastAxis) continue;
    lastAxis = axis;
    moves.push({ name, amount: amounts[Math.floor(Math.random() * amounts.length)] });
  }
  return moves;
}

Object.assign(RC, { MOVE_NAMES, parseMove, parseAlgorithm, formatMove, formatAlgorithm, describeMove, isRotation, invertMove, invertAlgorithm, moveToTurn, moveFromTurn, randomScramble });
})();
