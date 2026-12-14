/**
 * cube-model.js
 * État logique d'un Rubik's Cube 3×3, sans aucun lien avec l'affichage.
 *
 * Repère : x vers la droite (R), y vers le haut (U), z vers l'avant (F).
 * Le cube est une liste de 26 "cubies". Chacun a :
 *   - une position  pos = [x, y, z] avec x, y, z ∈ {-1, 0, 1}
 *   - des stickers  { n: [nx, ny, nz], c: 'U' | 'D' | 'R' | 'L' | 'F' | 'B' }
 *     n = direction vers laquelle le sticker regarde, c = sa couleur
 *     (désignée par la face d'origine : U = blanc, D = jaune, F = vert...).
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const FACE_NORMALS = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

const COLOR_NAMES = {
  U: 'blanc',
  D: 'jaune',
  F: 'vert',
  B: 'bleu',
  R: 'rouge',
  L: 'orange',
};

const AXIS_INDEX = { x: 0, y: 1, z: 2 };

const vecKey = (v) => v.join(',');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nonZeroCount = (v) => v.filter((c) => c !== 0).length;

/** Rotation de +90° (règle de la main droite) autour d'un axe. */
function rot90(v, axis) {
  const [x, y, z] = v;
  if (axis === 'x') return [x, -z, y];
  if (axis === 'y') return [z, y, -x];
  return [-y, x, z]; // axe z
}

/** Rotation d'un vecteur d'un angle multiple de 90°. */
function rotateVec(v, axis, angle) {
  const quarters = (((Math.round(angle / 90)) % 4) + 4) % 4;
  let out = v.slice();
  for (let i = 0; i < quarters; i++) out = rot90(out, axis);
  return out;
}

class CubeModel {
  constructor() {
    this.reset();
  }

  /** Remet le cube à l'état résolu (blanc en haut, vert devant). */
  reset() {
    this.cubies = [];
    let id = 0;
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue;
          const stickers = [];
          for (const [face, n] of Object.entries(FACE_NORMALS)) {
            const pos = [x, y, z];
            if (dot(pos, n) === 1) stickers.push({ n: n.slice(), c: face });
          }
          this.cubies.push({ id: id++, pos: [x, y, z], stickers });
        }
      }
    }
  }

  clone() {
    const copy = Object.create(CubeModel.prototype);
    copy.cubies = this.cubies.map((c) => ({
      id: c.id,
      pos: c.pos.slice(),
      stickers: c.stickers.map((s) => ({ n: s.n.slice(), c: s.c })),
    }));
    return copy;
  }

  /** Reprend l'état d'un autre modèle (par exemple une sauvegarde faite avec clone()). */
  copyFrom(other) {
    this.cubies = other.clone().cubies;
  }

  /**
   * Applique un quart (ou demi) tour.
   * @param {{axis: 'x'|'y'|'z', layers: number[], angle: number}} turn
   */
  applyTurn(turn) {
    const idx = AXIS_INDEX[turn.axis];
    for (const cubie of this.cubies) {
      if (!turn.layers.includes(cubie.pos[idx])) continue;
      cubie.pos = rotateVec(cubie.pos, turn.axis, turn.angle);
      for (const s of cubie.stickers) s.n = rotateVec(s.n, turn.axis, turn.angle);
    }
  }

  /** Cubies dont la couche correspond à un tour donné (utile pour l'animation). */
  cubiesInTurn(turn) {
    const idx = AXIS_INDEX[turn.axis];
    return this.cubies.filter((c) => turn.layers.includes(c.pos[idx]));
  }

  cubieAt(pos) {
    const k = vecKey(pos);
    return this.cubies.find((c) => vecKey(c.pos) === k);
  }

  /** Couleur du sticker situé en `pos` et regardant vers `normal`. */
  colorAt(pos, normal) {
    const cubie = this.cubieAt(pos);
    if (!cubie) return null;
    const k = vecKey(normal);
    const s = cubie.stickers.find((st) => vecKey(st.n) === k);
    return s ? s.c : null;
  }

  /** Couleur du centre de la face qui regarde vers `normal`. */
  centerColor(normal) {
    return this.colorAt(normal, normal);
  }

  /** Direction de la face dont le centre a la couleur `color`. */
  faceOfColor(color) {
    return Object.values(FACE_NORMALS).find((n) => this.centerColor(n) === color);
  }

  /** Un sticker est "à sa place" s'il a la même couleur que le centre de sa face. */
  stickerMatches(s) {
    return s.c === this.centerColor(s.n);
  }

  cubieSolved(cubie) {
    return cubie.stickers.every((s) => this.stickerMatches(s));
  }

  /** Les 9 couleurs d'une face (ordre non garanti). */
  faceColors(normal) {
    return this.cubies
      .filter((c) => dot(c.pos, normal) === 1)
      .map((c) => this.colorAt(c.pos, normal));
  }

  // ------------------------------------------------------------------
  // Vérifications utilisées par le mode « Apprendre ».
  // Elles se basent sur les couleurs des centres : peu importe comment
  // le cube est tenu.
  // ------------------------------------------------------------------

  layerOf(color, depth = 1) {
    const n = this.faceOfColor(color);
    return this.cubies.filter((c) => dot(c.pos, n) === depth);
  }

  /** Croix : les 4 arêtes de la face `color` sont placées et orientées. */
  isCrossDone(color) {
    return this.layerOf(color)
      .filter((c) => nonZeroCount(c.pos) === 2)
      .every((c) => this.cubieSolved(c));
  }

  /** Première couronne complète (face + bandes latérales). */
  isLayerDone(color) {
    return this.layerOf(color).every((c) => this.cubieSolved(c));
  }

  /** Deux premières couronnes. */
  isTwoLayersDone(color) {
    return this.isLayerDone(color) && this.layerOf(color, 0).every((c) => this.cubieSolved(c));
  }

  /** Croix de couleur `color` sur sa face (orientation seulement). */
  isTopCrossOriented(color) {
    const n = this.faceOfColor(color);
    return this.layerOf(color)
      .filter((c) => nonZeroCount(c.pos) === 2)
      .every((c) => this.colorAt(c.pos, n) === color);
  }

  /** Face `color` entièrement de la même couleur. */
  isFaceDone(color) {
    return this.faceColors(this.faceOfColor(color)).every((c) => c === color);
  }

  /** Les coins de la face `color` sont à la bonne position (orientation ignorée). */
  areCornersPermuted(color) {
    return this.layerOf(color)
      .filter((c) => nonZeroCount(c.pos) === 3)
      .every((c) => {
        const expected = [
          [c.pos[0], 0, 0],
          [0, c.pos[1], 0],
          [0, 0, c.pos[2]],
        ].map((n) => this.centerColor(n));
        const actual = c.stickers.map((s) => s.c);
        return expected.every((col) => actual.includes(col));
      });
  }

  isSolved() {
    return this.cubies.every((c) => this.cubieSolved(c));
  }
}

Object.assign(RC, { FACE_NORMALS, COLOR_NAMES, rotateVec, CubeModel });
})();
