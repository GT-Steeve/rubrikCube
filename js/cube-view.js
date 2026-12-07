/**
 * cube-view.js
 * Rendu du cube en CSS 3D + animation des mouvements.
 *
 * C'est le SEUL fichier qui dépend du DOM pour le cube :
 * en V2, il sera remplacé par une version three.js exposant la même API
 * (turn, applyInstant, reset, rotateView, resetView, setZoom, hitTest,
 * projectDirection, onChange).
 */
import { moveToTurn } from './notation.js';

/** Les 6 directions d'un cubie : classe CSS et normale. */
const DIRS = [
  { cls: 'px', n: [1, 0, 0] },
  { cls: 'nx', n: [-1, 0, 0] },
  { cls: 'py', n: [0, 1, 0] },
  { cls: 'ny', n: [0, -1, 0] },
  { cls: 'pz', n: [0, 0, 1] },
  { cls: 'nz', n: [0, 0, -1] },
];

const CSS_ROTATE = { x: 'rotateX', y: 'rotateY', z: 'rotateZ' };

// --- Petites matrices 3×3 (mêmes conventions que rotateX / rotateY en CSS)
const rad = (deg) => (deg * Math.PI) / 180;

function rotX(deg) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [[1, 0, 0], [0, c, -s], [0, s, c]];
}

function rotY(deg) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
}

function matMul(a, b) {
  return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
}

/** Orientation de départ (repère CSS) : haut, avant et droite visibles. */
const DEFAULT_ORIENTATION = () => matMul(rotX(-25), rotY(-35));

/** Corrige les petites erreurs d'arrondi accumulées au fil des rotations. */
function orthonormalize(m) {
  const norm = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return v.map((x) => x / l);
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const r0 = norm(m[0]);
  const r1 = norm(m[1].map((v, i) => v - dot(m[1], r0) * r0[i]));
  const r2 = [
    r0[1] * r1[2] - r0[2] * r1[1],
    r0[2] * r1[0] - r0[0] * r1[2],
    r0[0] * r1[1] - r0[1] * r1[0],
  ];
  return [r0, r1, r2];
}

const sameVec = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

export class CubeView {
  /**
   * @param {HTMLElement} root  conteneur (la "scène")
   * @param {import('./cube-model.js').CubeModel} model
   */
  constructor(root, model) {
    this.root = root;
    this.model = model;
    this.duration = 300; // ms par quart de tour
    this.zoom = 1;
    this.fit = 1; // réduction automatique si la scène manque de place
    this.orientation = DEFAULT_ORIENTATION();
    this.queue = Promise.resolve();
    this.pending = 0;
    this.listeners = new Set();
    this.build();
    this.render();
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => this.updateFit()).observe(this.root);
    }
    this.updateFit();
  }

  // ---------------------------------------------------------------- DOM

  build() {
    this.root.innerHTML = '';
    this.cubeEl = el('div', 'cube');
    this.root.appendChild(this.cubeEl);
    this.cubieEls = new Map();

    for (const cubie of this.model.cubies) {
      const node = el('div', 'cubie');
      const stickers = {};
      DIRS.forEach((d, i) => {
        const face = el('div', `face face-${d.cls}`);
        face.dataset.id = cubie.id;
        face.dataset.dir = i;
        const sticker = el('div', 'sticker');
        face.appendChild(sticker);
        node.appendChild(face);
        stickers[d.cls] = sticker;
      });
      this.cubeEl.appendChild(node);
      this.cubieEls.set(cubie.id, { node, stickers });
    }
    this.updateView();
  }

  /** Synchronise le DOM avec l'état du modèle. */
  render() {
    for (const cubie of this.model.cubies) {
      const { node, stickers } = this.cubieEls.get(cubie.id);
      node.style.setProperty('--x', cubie.pos[0]);
      node.style.setProperty('--y', cubie.pos[1]);
      node.style.setProperty('--z', cubie.pos[2]);
      node.style.removeProperty('--rot');

      for (const d of DIRS) {
        const s = cubie.stickers.find((st) => sameVec(st.n, d.n));
        stickers[d.cls].dataset.c = s ? s.c : '';
      }
    }
  }

  // --------------------------------------------------------------- Vue

  updateView() {
    const m = this.orientation;
    // matrix3d attend les colonnes les unes après les autres
    const cols = [
      m[0][0], m[1][0], m[2][0], 0,
      m[0][1], m[1][1], m[2][1], 0,
      m[0][2], m[1][2], m[2][2], 0,
      0, 0, 0, 1,
    ].map((v) => v.toFixed(6));
    const scale = this.zoom * this.fit;
    this.cubeEl.style.transform = `scale(${scale.toFixed(4)}) matrix3d(${cols.join(',')})`;
  }

  /**
   * Adapte la taille du cube à la place disponible : si la scène devient plus
   * petite que prévu (écran de téléphone, lecteur affiché...), le cube rétrécit
   * pour ne jamais déborder. Le zoom choisi s'applique par-dessus.
   */
  updateFit() {
    const size = parseFloat(getComputedStyle(this.root).getPropertyValue('--s')) || 58;
    const { width, height } = this.root.getBoundingClientRect();
    if (!width || !height) return;
    const ideal = size * 8.4; // hauteur de scène prévue pour le zoom par défaut
    this.fit = Math.min(1, Math.min(width, height) / ideal);
    this.updateView();
  }

  /** @param {number} value  1 = taille normale */
  setZoom(value) {
    this.zoom = value;
    this.updateView();
  }

  /**
   * Rotation libre (trackball) : le geste tourne le cube par rapport à l'ÉCRAN,
   * sans aucune limite. Glisser à droite → rotation autour de l'axe vertical
   * de l'écran ; glisser vers le bas → autour de l'axe horizontal.
   */
  rotateView(dx, dy) {
    const screenRotation = matMul(rotX(-dy), rotY(dx));
    this.orientation = orthonormalize(matMul(screenRotation, this.orientation));
    this.updateView();
  }

  /** Remet le cube dans sa position de départ (le zoom n'est pas modifié). */
  resetView() {
    this.orientation = DEFAULT_ORIENTATION();
    this.updateView();
  }

  /**
   * Quel sticker se trouve sous le pointeur ?
   * @returns {{pos: number[], normal: number[]} | null}  null si ce n'est pas un sticker extérieur
   */
  hitTest(target) {
    const face = target instanceof Element ? target.closest('.face') : null;
    if (!face || !this.cubeEl.contains(face)) return null;
    const cubie = this.model.cubies.find((c) => c.id === Number(face.dataset.id));
    const normal = DIRS[Number(face.dataset.dir)].n;
    const onSurface = cubie.pos[0] * normal[0] + cubie.pos[1] * normal[1] + cubie.pos[2] * normal[2] === 1;
    return onSurface ? { pos: cubie.pos.slice(), normal } : null;
  }

  /** Direction 3D du modèle → direction à l'écran [x, y] (y vers le bas). */
  projectDirection([x, y, z]) {
    // Modèle (y vers le haut) → CSS (y vers le bas), puis orientation de la vue
    const v = [x, -y, z];
    const m = this.orientation;
    return [
      m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
      m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    ];
  }

  // ---------------------------------------------------------- Mouvements

  /** Les actions sont mises en file : jamais deux animations en même temps. */
  enqueue(action) {
    this.pending++;
    const run = this.queue.then(action).finally(() => {
      this.pending--;
    });
    this.queue = run.catch(() => {});
    return run;
  }

  get busy() {
    return this.pending > 0;
  }

  /** Joue un mouvement animé. @returns {Promise<void>} */
  turn(move, duration = this.duration) {
    return this.enqueue(async () => {
      await this.animate(moveToTurn(move), duration);
      this.emit({ type: 'move', move });
    });
  }

  /** Applique une suite de mouvements sans animation. */
  applyInstant(moves) {
    return this.enqueue(() => {
      for (const m of moves) this.model.applyTurn(moveToTurn(m));
      this.render();
      this.emit({ type: 'instant', moves });
    });
  }

  /** Remet le cube résolu (sans animation). */
  reset() {
    return this.enqueue(() => {
      this.model.reset();
      this.render();
      this.emit({ type: 'reset' });
    });
  }

  animate(turn, duration) {
    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        this.model.applyTurn(turn);
        this.render();
        resolve();
      };
      if (duration <= 0 || document.hidden) {
        finish();
        return;
      }

      const nodes = this.model.cubiesInTurn(turn).map((c) => this.cubieEls.get(c.id).node);
      const fn = CSS_ROTATE[turn.axis];
      // En CSS, l'axe Y pointe vers le bas : X et Z gardent le sens inverse du modèle.
      const target = turn.axis === 'y' ? turn.angle : -turn.angle;
      const total = Math.abs(turn.angle) > 90 ? duration * 1.5 : duration;
      const start = performance.now();

      // Filet de sécurité : si requestAnimationFrame est suspendu (onglet en
      // arrière-plan...), le mouvement se termine quand même.
      setTimeout(finish, total + 250);

      const frame = (now) => {
        if (finished) return;
        const t = Math.min(1, (now - start) / total);
        const angle = target * easeInOut(t);
        for (const node of nodes) node.style.setProperty('--rot', `${fn}(${angle}deg)`);
        if (t < 1) requestAnimationFrame(frame);
        else finish();
      };
      requestAnimationFrame(frame);
    });
  }

  // ------------------------------------------------------------ Événements

  onChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  emit(event) {
    for (const cb of this.listeners) cb(event);
  }
}
