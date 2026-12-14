/**
 * scan.js
 * Lire l'état d'un VRAI Rubik's Cube à partir de photos, sans aucun lien
 * avec l'affichage. Deux façons de photographier :
 *   - 2 photos en vue isométrique (un coin vers l'objectif, 3 faces visibles) ;
 *   - 6 photos, une par face (si les couleurs du cube ne sont pas les habituelles).
 *
 *   1. samplePoints → la couleur de chaque case, lue sur la photo
 *   2. classify     → chaque case reçoit la couleur du centre le plus proche
 *                     (9 cases par couleur au maximum)
 *   3. analyze      → l'état est-il possible ? (pièces, torsion, parité)
 *                     puis construction du CubeModel et de sa solution
 *
 * Les couleurs sont désignées comme dans le reste du projet par la face
 * d'origine : U = blanc, D = jaune, F = vert, B = bleu, R = rouge, L = orange.
 * On demande de tenir le cube blanc en haut et vert devant : la couleur du
 * centre de chaque face est alors connue d'avance.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { CubeModel, FACE_NORMALS, COLOR_NAMES } = RC;
const { solveUpTo } = RC;
const { moveToTurn } = RC;

/** Ordre de prise des photos. */
const SCAN_ORDER = ['U', 'F', 'R', 'B', 'L', 'D'];

/** Face qui doit se trouver EN HAUT de chaque photo. */
const ABOVE = { U: 'B', D: 'F', F: 'U', R: 'U', B: 'U', L: 'U' };

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
const neg = (v) => scale(v, -1);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const det = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

const stickerKey = (pos, normal) => `${pos.join(',')}|${normal.join(',')}`;

/**
 * Les 9 cases d'une face, dans l'ordre de lecture de la photo
 * (ligne par ligne, de gauche à droite).
 * @returns {string[]} clés « pos|normale » comprises par CubeModel
 */
function faceKeys(face) {
  const n = FACE_NORMALS[face];
  const up = FACE_NORMALS[ABOVE[face]];
  const right = cross(neg(n), up); // on regarde la face de face : on vise -n
  const keys = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const pos = add(add(n, scale(right, col - 1)), scale(up, 1 - row));
      keys.push(stickerKey(pos, n));
    }
  }
  return keys;
}

/** Les 9 cases d'une face photographiée de face, dans le carré (x, y, size). */
function faceStickers(face, { x, y, size }) {
  const cell = size / 3;
  return faceKeys(face).map((key, i) => ({
    key,
    point: [x + cell * ((i % 3) + 0.5), y + cell * (Math.floor(i / 3) + 0.5)],
  }));
}

// ---------------------------------------------------------------------------
// Vue isométrique : un coin pointe vers l'objectif, on voit 3 faces.
//
//            l ╲   haut   ╱ r        o : le coin le plus proche (au centre)
//                ╲      ╱            l, r, d : les 3 sommets extérieurs,
//      gauche      o      droite     au bout des 3 arêtes qui partent de o
//                  │
//                  d
//
// Chaque arête est un axe du cube : on retrouve donc la case (et le sticker)
// sous chaque point de la photo. Le sens des deux photos a été choisi pour
// correspondre à un vrai cube (blanc opposé au jaune, vert au bleu, rouge à l'orange).
// ---------------------------------------------------------------------------

function faceLetter(n) {
  return Object.keys(FACE_NORMALS).find((f) => same(FACE_NORMALS[f], n));
}

/** Normale de la face qui contient le coin et les deux arêtes e1, e2. */
function normalOfPair(corner, e1, e2) {
  return [0, 1, 2].map((i) => (e1[i] === 0 && e2[i] === 0 ? corner[i] : 0));
}

const ISO_GEOMETRY = [
  // Blanc en haut, vert à gauche, rouge à droite
  { corner: [1, 1, 1], left: [-1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
  // Jaune en haut, orange à gauche, bleu à droite
  { corner: [-1, -1, -1], left: [0, 0, 1], right: [1, 0, 0], down: [0, 1, 0] },
];

/** Les 2 photos isométriques ; faces = [haut, gauche, droite]. */
const ISO_SHOTS = ISO_GEOMETRY.map((g) => ({
  ...g,
  faces: [
    faceLetter(normalOfPair(g.corner, g.left, g.right)),
    faceLetter(normalOfPair(g.corner, g.left, g.down)),
    faceLetter(normalOfPair(g.corner, g.right, g.down)),
  ],
}));

/**
 * Transformation perspective qui envoie le carré unité sur un quadrilatère
 * quelconque : (0,0) → p0, (1,0) → p1, (1,1) → p2, (0,1) → p3.
 * Une face vue en perspective n'est pas un parallélogramme : ses cases du
 * fond sont plus petites. Cette transformation en tient compte.
 */
function squareToQuad(p0, p1, p2, p3) {
  const dx1 = p1[0] - p2[0];
  const dx2 = p3[0] - p2[0];
  const dx3 = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1];
  const dy2 = p3[1] - p2[1];
  const dy3 = p0[1] - p1[1] + p2[1] - p3[1];
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1[0] - p0[0] + g * p1[0];
  const b = p3[0] - p0[0] + h * p3[0];
  const d = p1[1] - p0[1] + g * p1[1];
  const e = p3[1] - p0[1] + h * p3[1];
  return (u, v) => {
    const w = g * u + h * v + 1;
    return [(a * u + b * v + p0[0]) / w, (d * u + e * v + p0[1]) / w];
  };
}

/** Sommet opposé à o d'une face, si la personne ne l'a pas placé : parallélogramme. */
const farCorner = (o, a, b) => [a[0] + b[0] - o[0], a[1] + b[1] - o[1]];

/**
 * Les 7 coins visibles d'une photo isométrique, complétés si besoin :
 * o (coin proche), l, r, d (bouts des 3 arêtes), t (sommet du haut),
 * bl et br (sommets bas gauche et bas droit).
 */
function isoCorners(h) {
  return {
    o: h.o, l: h.l, r: h.r, d: h.d,
    t: h.t || farCorner(h.o, h.l, h.r),
    bl: h.bl || farCorner(h.o, h.l, h.d),
    br: h.br || farCorner(h.o, h.r, h.d),
  };
}

/** Les 3 faces visibles : arêtes du cube, et leurs 4 coins sur la photo (o, bout 1, opposé, bout 2). */
function isoFaces(shot, c) {
  return [
    [shot.left, shot.right, [c.o, c.l, c.t, c.r]],
    [shot.left, shot.down, [c.o, c.l, c.bl, c.d]],
    [shot.right, shot.down, [c.o, c.r, c.br, c.d]],
  ];
}

/**
 * Les 27 cases visibles sur une photo isométrique.
 * @param {object} shot  une entrée de ISO_SHOTS
 * @param {object} h     coins placés sur la photo (voir isoCorners)
 * @returns {{key: string, point: number[], face: string}[]}
 */
function isoStickers(shot, h) {
  const out = [];
  for (const [e1, e2, quad] of isoFaces(shot, isoCorners(h))) {
    const n = normalOfPair(shot.corner, e1, e2);
    const map = squareToQuad(...quad);
    for (let k1 = 0; k1 < 3; k1++) {
      for (let k2 = 0; k2 < 3; k2++) {
        const pos = add(add(shot.corner, scale(e1, k1)), scale(e2, k2));
        out.push({ key: stickerKey(pos, n), point: map((k1 + 0.5) / 3, (k2 + 0.5) / 3), face: faceLetter(n) });
      }
    }
  }
  return out;
}

/**
 * Point (u, v) de chacune des 3 faces (u, v de 0 à 1 depuis le coin proche) :
 * sert à dessiner la grille en perspective.
 * @returns {Function[]} une fonction (u, v) → point par face : haut, gauche, droite
 */
function isoFaceMaps(shot, h) {
  return isoFaces(shot, isoCorners(h)).map(([, , quad]) => squareToQuad(...quad));
}

/** Longueur de la plus courte des 3 arêtes qui partent du coin proche. */
const isoSize = (h) => Math.min(...[h.l, h.r, h.d].map((p) => Math.hypot(p[0] - h.o[0], p[1] - h.o[1])));

const ISO_NAMES = ['o', 'l', 't', 'r', 'br', 'd', 'bl'];

/**
 * Cale automatiquement la grille sur le cube de la photo.
 * Une bonne position, c'est : les ronds sur des cases de couleur unie, et les
 * lignes de la grille sur le plastique noir qui sépare les cases. On cherche
 * d'abord en déplaçant et en agrandissant toute la grille (au plus une
 * demi-case : la personne a déjà aligné le cube dans la silhouette), puis on
 * affine chaque coin séparément.
 * @param {ImageData} img    la photo
 * @param {object} shot      une entrée de ISO_SHOTS
 * @param {object} start     les 7 coins de départ
 * @returns {object} les 7 coins ajustés
 */
function refineIsoCorners(img, shot, start) {
  const { data, width, height } = img;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < lum.length; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const at = (p) => {
    const x = Math.round(p[0]);
    const y = Math.round(p[1]);
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    return lum[y * width + x];
  };
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
  const patch = [-0.07, 0, 0.07];

  const score = (h) => {
    let lines = 0;
    let lineCount = 0;
    let bright = 0;
    let spread = 0;
    const maps = isoFaces(shot, isoCorners(h)).map(([, , quad]) => squareToQuad(...quad));
    for (const [f, map] of maps.entries()) {
      // Lignes intérieures de la face, plus les arêtes partagées avec les autres faces
      const segments = [[1 / 3, 'u'], [2 / 3, 'u'], [1 / 3, 'v'], [2 / 3, 'v']];
      if (f === 0) segments.push([0, 'u'], [0, 'v']); // arêtes o → l et o → r
      if (f === 1) segments.push([0, 'v']); // arête o → d
      for (const [t, axis] of segments) {
        for (const w of steps) {
          const value = at(axis === 'u' ? map(t, w) : map(w, t));
          lines += value === null ? 255 : value;
          lineCount++;
        }
      }
      // Milieu des 9 cases : clair et uni
      for (let k1 = 0; k1 < 3; k1++) {
        for (let k2 = 0; k2 < 3; k2++) {
          const values = [];
          for (const du of patch) for (const dv of patch) values.push(at(map((k1 + 0.5) / 3 + du, (k2 + 0.5) / 3 + dv)));
          if (values.includes(null)) {
            spread += 255;
            continue;
          }
          const mean = values.reduce((a, b) => a + b, 0) / values.length;
          bright += mean;
          spread += Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
        }
      }
    }
    return bright / 27 - lines / lineCount - 0.7 * (spread / 27);
  };

  const size = isoSize(start);
  const cell = size / 3;
  let best = isoCorners(start);
  let bestScore = score(best);

  // 1. Toute la grille : déplacement et taille
  const cx = ISO_NAMES.reduce((sum, n) => sum + best[n][0], 0) / ISO_NAMES.length;
  const cy = ISO_NAMES.reduce((sum, n) => sum + best[n][1], 0) / ISO_NAMES.length;
  const base = best;
  for (let k = 0.88; k <= 1.121; k += 0.04) {
    for (let dx = -0.6; dx <= 0.601; dx += 0.15) {
      for (let dy = -0.6; dy <= 0.601; dy += 0.15) {
        const h = Object.fromEntries(ISO_NAMES.map((n) => [n, [cx + (base[n][0] - cx) * k + dx * cell, cy + (base[n][1] - cy) * k + dy * cell]]));
        const value = score(h);
        if (value > bestScore) {
          bestScore = value;
          best = h;
        }
      }
    }
  }

  // 2. Chaque coin, par pas de plus en plus fins
  for (const step of [0.3, 0.15, 0.08, 0.04]) {
    for (let round = 0; round < 2; round++) {
      for (const n of ISO_NAMES) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const h = { ...best, [n]: [best[n][0] + dx * step * cell, best[n][1] + dy * step * cell] };
          const value = score(h);
          if (value > bestScore) {
            bestScore = value;
            best = h;
          }
        }
      }
    }
  }
  return best;
}

/**
 * Prise de vue habituelle au téléphone : à environ 25 cm d'un cube de 5,7 cm
 * (12 fois la taille d'une case), le coin vers l'objectif, un peu au-dessus.
 * On en tire la forme de la silhouette et de la grille de départ : elle
 * ressemble ainsi à ce que montre vraiment la caméra (le dessus paraît plus
 * grand, les côtés se resserrent vers le bas).
 */
const ISO_VIEW = { distance: 12, elevation: 0.5 };

/**
 * Les 7 coins visibles d'un cube vu en perspective, pour une photo donnée.
 * @returns {{o, l, r, d, t, bl, br}} points dans le repère de l'image (y vers le bas), non cadrés
 */
function projectIsoCorners(shot, { distance, elevation } = ISO_VIEW) {
  const top = normalOfPair(shot.corner, shot.left, shot.right);
  const length = (v) => Math.hypot(v[0], v[1], v[2]);
  const unit = (v) => scale(v, 1 / length(v));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const dir = unit(add(shot.corner, scale(top, elevation)));
  const eye = scale(dir, distance);
  const fwd = neg(dir);
  const right = unit(cross(fwd, top));
  const up = cross(right, fwd);
  const project = (X) => {
    const v = add(X, neg(eye));
    const z = dot(v, fwd);
    return [dot(v, right) / z, -dot(v, up) / z];
  };
  const C = scale(shot.corner, 1.5); // le cube va de -1,5 à 1,5
  const L = scale(shot.left, 3);
  const R = scale(shot.right, 3);
  const D = scale(shot.down, 3);
  return {
    o: project(C), l: project(add(C, L)), r: project(add(C, R)), d: project(add(C, D)),
    t: project(add(add(C, L), R)), bl: project(add(add(C, L), D)), br: project(add(add(C, R), D)),
  };
}

/**
 * Position de départ de la grille (et forme de la silhouette) dans un carré
 * (x, y, side) : le cube vu comme au téléphone, centré, sur 80 % du carré.
 */
function isoTemplate(x, y, side) {
  const raw = projectIsoCorners(ISO_SHOTS[0]); // les 2 photos ont la même forme
  const pts = Object.values(raw);
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const k = (side * 0.8) / Math.max(maxX - minX, maxY - minY);
  const cx = x + side / 2 - ((minX + maxX) / 2) * k;
  const cy = y + side / 2 - ((minY + maxY) / 2) * k;
  return Object.fromEntries(Object.entries(raw).map(([name, p]) => [name, [cx + p[0] * k, cy + p[1] * k]]));
}

const centerKey = (face) => stickerKey(FACE_NORMALS[face], FACE_NORMALS[face]);


// ---------------------------------------------------------------------------
// Couleurs : RGB → Lab (espace où les distances ressemblent à ce que voit l'œil)
// ---------------------------------------------------------------------------

function toLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function rgbToLab([r, g, b]) {
  const R = toLinear(r);
  const G = toLinear(g);
  const B = toLinear(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X);
  const fy = f(Y);
  const fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Distance entre deux couleurs Lab. La luminosité compte moins : elle varie avec l'éclairage. */
function distance(a, b) {
  const dL = (a[0] - b[0]) * 0.6;
  return Math.hypot(dL, a[1] - b[1], a[2] - b[2]);
}

/** Couleurs typiques des stickers, quand le centre n'a pas encore été photographié. */
const TYPICAL_RGB = {
  U: [235, 235, 235],
  D: [240, 210, 20],
  F: [20, 160, 75],
  B: [25, 90, 210],
  R: [200, 20, 40],
  L: [255, 110, 15],
};
const TYPICAL_LAB = Object.fromEntries(Object.entries(TYPICAL_RGB).map(([c, rgb]) => [c, rgbToLab(rgb)]));

// ---------------------------------------------------------------------------
// 1. Lecture d'une photo
// ---------------------------------------------------------------------------

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Couleur autour de chaque point d'un canvas (le milieu d'une case).
 * On ne lit qu'un petit carré de côté 2 × `half` (les bords noirs sont écartés)
 * et on prend la médiane, peu sensible aux reflets.
 * @returns {number[][]} une couleur Lab par point
 */
function samplePoints(ctx, points, half) {
  half = Math.max(1, Math.round(half));
  const out = [];
  for (const [px, py] of points) {
    const { data } = ctx.getImageData(Math.round(px) - half, Math.round(py) - half, half * 2, half * 2);
    const r = [];
    const g = [];
    const b = [];
    for (let i = 0; i < data.length; i += 4) {
      r.push(data[i]);
      g.push(data[i + 1]);
      b.push(data[i + 2]);
    }
    out.push(rgbToLab([median(r), median(g), median(b)]));
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Attribution des couleurs
// ---------------------------------------------------------------------------

/**
 * Donne une couleur à chaque case photographiée.
 * Référence de chaque couleur : son centre s'il a été photographié, sinon une
 * couleur typique. Puis on affine deux fois avec la moyenne des cases trouvées.
 *
 * @param {Map<string, number[]>} samples  clé → Lab des cases à classer
 * @param {Map<string, number[]>} centers  couleur → Lab de son centre photographié
 * @param {Record<string, number>} taken   cases déjà occupées par couleur (centres, retouches)
 * @returns {Map<string, string>} clé → couleur
 */
function classify(samples, centers, taken = {}) {
  const colors = Object.keys(FACE_NORMALS);
  let refs = Object.fromEntries(colors.map((c) => [c, centers.get(c) || TYPICAL_LAB[c]]));
  let result = new Map();

  for (let round = 0; round < 3; round++) {
    // Les paires (case, couleur) les plus proches d'abord, 9 cases par couleur au plus
    const pairs = [];
    for (const [key, lab] of samples) {
      for (const c of colors) pairs.push({ key, c, d: distance(lab, refs[c]) });
    }
    pairs.sort((a, b) => a.d - b.d);
    const room = Object.fromEntries(colors.map((c) => [c, 9 - (taken[c] || 0)]));
    result = new Map();
    for (const { key, c } of pairs) {
      if (result.has(key) || room[c] <= 0) continue;
      result.set(key, c);
      room[c]--;
    }
    // Trop de retouches à la main : les cases restantes prennent la couleur la plus proche
    for (const [key, lab] of samples) {
      if (!result.has(key)) result.set(key, colors.reduce((best, c) => (distance(lab, refs[c]) < distance(lab, refs[best]) ? c : best)));
    }

    // Nouvelle référence : moyenne du centre et des cases trouvées
    refs = Object.fromEntries(colors.map((c) => {
      const members = [...result].filter(([, col]) => col === c).map(([key]) => samples.get(key));
      if (centers.has(c)) members.push(centers.get(c), centers.get(c));
      if (!members.length) return [c, refs[c]];
      const mean = [0, 1, 2].map((i) => members.reduce((s, m) => s + m[i], 0) / members.length);
      return [c, mean];
    }));
  }
  return result;
}

const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((p) => [x, ...p]));
}

/**
 * Le cube était-il bien tenu blanc en haut et vert devant ?
 * On cherche quelle vraie couleur ressemble le plus à chaque centre photographié.
 * @param {Map<string, number[]>} centers  face → Lab de son centre (les 6)
 * @returns {Record<string, string> | null} face → vraie couleur, si elle diffère
 *   de la couleur attendue et forme un cube possible ; sinon null
 */
function detectCenterColors(centers) {
  if (centers.size < 6) return null;
  const faces = Object.keys(FACE_NORMALS);
  let best = null;
  let bestScore = Infinity;
  for (const perm of permutations(faces)) {
    const score = faces.reduce((s, f, i) => s + distance(centers.get(f), TYPICAL_LAB[perm[i]]), 0);
    if (score < bestScore) {
      bestScore = score;
      best = Object.fromEntries(faces.map((f, i) => [f, perm[i]]));
    }
  }
  if (faces.every((f) => best[f] === f)) return null; // tenu comme demandé
  // Les couleurs opposées doivent être sur des faces opposées…
  if (!faces.every((f) => best[OPPOSITE[f]] === OPPOSITE[best[f]])) return null;
  // … et dans le même sens que sur un vrai cube (sinon c'est une erreur de lecture)
  const where = (color) => FACE_NORMALS[faces.find((f) => best[f] === color)];
  if (det(where('U'), where('F'), where('R')) !== det(FACE_NORMALS.U, FACE_NORMALS.F, FACE_NORMALS.R)) return null;
  return best;
}

// ---------------------------------------------------------------------------
// 3. Vérification de l'état
// ---------------------------------------------------------------------------

const nameOf = (c) => COLOR_NAMES[c];
const piecesName = (colors) => colors.map(nameOf).join('-');

/** Parité d'une permutation (0 = paire, 1 = impaire). */
function parity(perm) {
  const seen = new Array(perm.length).fill(false);
  let swaps = 0;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let j = i;
    let length = 0;
    while (!seen[j]) {
      seen[j] = true;
      j = perm[j];
      length++;
    }
    swaps += length - 1;
  }
  return swaps % 2;
}

/**
 * Vérifie un état saisi et le transforme en CubeModel.
 * @param {Map<string, string|null>} facelets  clé → couleur (null : inconnue)
 * @returns {{ok: boolean, errors: string[], model: CubeModel|null}}
 */
function analyze(facelets) {
  const errors = [];

  // Toutes les cases connues, 9 de chaque couleur
  const missing = [...facelets.values()].filter((c) => !c).length;
  if (missing) return { ok: false, errors: [`${missing} case${missing > 1 ? 's' : ''} sans couleur.`], model: null };
  const counts = {};
  for (const c of facelets.values()) counts[c] = (counts[c] || 0) + 1;
  for (const c of Object.keys(FACE_NORMALS)) {
    const n = counts[c] || 0;
    const name = nameOf(c).charAt(0).toUpperCase() + nameOf(c).slice(1);
    if (n !== 9) errors.push(`${name} : ${n} case${n > 1 ? 's' : ''} au lieu de 9.`);
  }
  if (errors.length) return { ok: false, errors, model: null };

  // Construction du modèle : chaque sticker reçoit la couleur lue
  const model = new CubeModel();
  for (const cubie of model.cubies) {
    for (const s of cubie.stickers) s.c = facelets.get(stickerKey(cubie.pos, s.n));
  }

  const centers = Object.keys(FACE_NORMALS).map((f) => model.centerColor(FACE_NORMALS[f]));
  if (new Set(centers).size !== 6) return { ok: false, errors: ['Deux centres ont la même couleur.'], model: null };
  const opposite = (c) => model.centerColor(neg(model.faceOfColor(c)));

  // Chaque coin et chaque arête doit exister, une seule fois
  const pieces = model.cubies.filter((c) => c.stickers.length >= 2);
  const seen = new Set();
  for (const cubie of pieces) {
    const colors = cubie.stickers.map((s) => s.c);
    const impossible = colors.some((c, i) => colors.some((d, j) => i !== j && (c === d || opposite(c) === d)));
    const id = colors.slice().sort().join('');
    if (impossible) errors.push(`Pièce impossible : ${piecesName(colors)}.`);
    else if (seen.has(id)) errors.push(`La pièce ${piecesName(colors)} apparaît deux fois.`);
    seen.add(id);
  }
  if (errors.length) return { ok: false, errors, model: null };

  const up = model.centerColor([0, 1, 0]);
  const down = model.centerColor([0, -1, 0]);
  const front = model.centerColor([0, 0, 1]);
  const back = model.centerColor([0, 0, -1]);
  const isUD = (c) => c === up || c === down;
  const isFB = (c) => c === front || c === back;

  // Torsion des coins : la somme doit être un multiple de 3
  const corners = pieces.filter((c) => c.stickers.length === 3);
  let twist = 0;
  for (const cubie of corners) {
    const p = cubie.pos;
    const ny = [0, p[1], 0];
    let n1 = [p[0], 0, 0];
    let n2 = [0, 0, p[2]];
    if (det(ny, n1, n2) !== -1) [n1, n2] = [n2, n1]; // sens des aiguilles d'une montre
    const s = cubie.stickers.find((st) => isUD(st.c));
    twist += same(s.n, ny) ? 0 : same(s.n, n1) ? 1 : 2;
  }
  if (twist % 3) errors.push('Un coin est tourné sur lui-même : vérifie les coins (couleurs dans le bon sens ?).');

  // Orientation des arêtes : le nombre d'arêtes retournées doit être pair
  const edges = pieces.filter((c) => c.stickers.length === 2);
  let flips = 0;
  for (const cubie of edges) {
    const primary = cubie.stickers.find((s) => isUD(s.c)) || cubie.stickers.find((s) => isFB(s.c));
    const good = cubie.pos[1] !== 0 ? primary.n[1] !== 0 : primary.n[2] !== 0;
    if (!good) flips++;
  }
  if (flips % 2) errors.push('Une arête est retournée : vérifie les arêtes (les deux couleurs inversées ?).');

  // Parité : coins et arêtes doivent être permutés de la même façon
  const slotIndex = (list, pos) => list.findIndex((c) => same(c.pos, pos));
  const target = (cubie) => cubie.stickers.reduce((pos, s) => add(pos, model.faceOfColor(s.c)), [0, 0, 0]);
  const cornerPerm = corners.map((c) => slotIndex(corners, target(c)));
  const edgePerm = edges.map((c) => slotIndex(edges, target(c)));
  if (parity(cornerPerm) !== parity(edgePerm)) errors.push('Deux pièces sont échangées : une couleur a sans doute été mal lue.');

  if (errors.length) return { ok: false, errors, model: null };
  return { ok: true, errors: [], model };
}

/**
 * Solution complète (méthode débutant) d'un état valide.
 * @returns {{name: string, amount: number}[] | null}  null si le solveur échoue
 */
function solveScanned(model) {
  try {
    const moves = solveUpTo(model, 6);
    const check = model.clone();
    for (const m of moves) check.applyTurn(moveToTurn(m));
    return check.isSolved() ? moves : null;
  } catch (err) {
    console.error(err);
    return null;
  }
}

Object.assign(RC, { SCAN_ORDER, stickerKey, faceKeys, faceStickers, ISO_SHOTS, isoCorners, isoStickers, isoFaceMaps, isoSize, refineIsoCorners, ISO_VIEW, projectIsoCorners, isoTemplate, centerKey, rgbToLab, samplePoints, classify, detectCenterColors, analyze, solveScanned });
})();
