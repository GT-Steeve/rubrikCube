/**
 * cube-view.js
 * Rendu du cube en CSS 3D + animation des mouvements.
 *
 * C'est le SEUL fichier qui dépend du DOM pour le cube :
 * en V2, il sera remplacé par une version three.js exposant la même API
 * (turn, applyInstant, reset, rotateView, resetView, setZoom, hitTest,
 * projectDirection, onChange).
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { moveToTurn } = RC;

/**
 * Les 6 directions d'un cubie : classe CSS, normale, et repère 2D de la face
 * (X = vers la droite du sticker, Y = vers le bas du sticker), en coordonnées
 * du modèle. Sert à orienter les flèches du guide dans le plan de chaque face.
 */
const DIRS = [
  { cls: 'px', n: [1, 0, 0], X: [0, 0, -1], Y: [0, -1, 0] },
  { cls: 'nx', n: [-1, 0, 0], X: [0, 0, 1], Y: [0, -1, 0] },
  { cls: 'py', n: [0, 1, 0], X: [1, 0, 0], Y: [0, 0, 1] },
  { cls: 'ny', n: [0, -1, 0], X: [1, 0, 0], Y: [0, 0, -1] },
  { cls: 'pz', n: [0, 0, 1], X: [1, 0, 0], Y: [0, -1, 0] },
  { cls: 'nz', n: [0, 0, -1], X: [-1, 0, 0], Y: [0, -1, 0] },
];

const AXIS_VEC = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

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

function rotZ(deg) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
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

class CubeView {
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
    this.fade = 1; // petit rétrécissement pendant la transition de « Revenir »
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
        sticker.appendChild(el('span', 'arrow')); // flèche du guide (vide sinon)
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
    this.renderGuide();
  }

  // -------------------------------------------------------------- Guide

  /** Affiche (ou efface avec null) les flèches du mouvement à faire. */
  setGuide(move) {
    this.guideMove = move;
    this.renderGuide();
  }

  /**
   * Surligne la couche qui doit tourner et place sur chacun de ses stickers
   * une flèche dans le sens du mouvement. Sur le centre de la face qui tourne,
   * un ↻ / ↺ indique le sens (vu en face de cette face).
   */
  renderGuide() {
    for (const { stickers } of this.cubieEls.values()) {
      for (const sticker of Object.values(stickers)) {
        sticker.classList.remove('guided');
        sticker.firstChild.textContent = '';
      }
    }
    if (!this.guideMove) return;

    const turn = moveToTurn(this.guideMove);
    const axis = AXIS_VEC[turn.axis];
    const sign = Math.sign(turn.angle);
    const half = Math.abs(turn.angle) === 180;

    for (const cubie of this.model.cubiesInTurn(turn)) {
      const { stickers } = this.cubieEls.get(cubie.id);
      for (const s of cubie.stickers) {
        const d = DIRS.find((dir) => sameVec(dir.n, s.n));
        const sticker = stickers[d.cls];
        const arrow = sticker.firstChild;
        sticker.classList.add('guided');

        // Vitesse du sticker pendant la rotation : axe × position
        const v = cross3(axis, cubie.pos).map((c) => c * sign);
        const dx = dot3(v, d.X);
        const dy = dot3(v, d.Y);
        if (Math.abs(dx) + Math.abs(dy) < 1e-6) {
          // Centre de la face qui tourne : sens de rotation vu de face
          const clockwise = dot3(axis, s.n) * sign < 0;
          arrow.textContent = half ? '2×' : clockwise ? '↻' : '↺';
          arrow.style.transform = 'none';
          arrow.classList.add('spin');
        } else {
          arrow.textContent = half ? '⇉' : '➜';
          arrow.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
          arrow.classList.remove('spin');
        }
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
    const scale = this.zoom * this.fit * this.fade;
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

  /** Fait pivoter le cube dans le plan de l'écran (torsion à deux doigts). Positif = sens horaire. */
  rotateViewZ(deg) {
    this.orientation = orthonormalize(matMul(rotZ(deg), this.orientation));
    this.updateView();
  }

  /** Remet le cube dans sa position de départ, en douceur (le zoom n'est pas modifié). */
  resetView() {
    this.cubeEl.classList.add('smooth');
    this.orientation = DEFAULT_ORIENTATION();
    this.updateView();
    clearTimeout(this.smoothTimer);
    this.smoothTimer = setTimeout(() => this.cubeEl.classList.remove('smooth'), 500);
  }

  /** Orientation actuelle de la vue (copie), pour pouvoir y revenir plus tard. */
  getOrientation() {
    return this.orientation.map((row) => row.slice());
  }

  /**
   * Remet le cube dans un état sauvegardé (modèle cloné) avec une transition :
   * le cube s'estompe, reprend l'état sauvegardé, puis revient en douceur dans
   * l'orientation donnée (par défaut : la vue de départ, bien centrée).
   */
  restore(saved, orientation = DEFAULT_ORIENTATION()) {
    return this.enqueue(async () => {
      const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      this.setGuide(null);
      // Le fondu se fait sur la SCÈNE et non sur le cube : une opacité posée
      // sur un élément en preserve-3d aplatit la 3D et peut faire disparaître
      // les faces avec l'accélération graphique.
      this.root.classList.add('fading');
      this.cubeEl.classList.add('smooth');
      this.fade = 0.8;
      this.updateView();
      try {
        await pause(220);
        this.model.copyFrom(saved);
        this.render();
        this.orientation = orientation.map((row) => row.slice());
        this.fade = 1;
        this.updateView();
        this.root.classList.remove('fading');
        await pause(450);
      } finally {
        // Toujours rendre le cube visible, quoi qu'il arrive
        this.fade = 1;
        this.root.classList.remove('fading');
        this.cubeEl.classList.remove('smooth');
        this.updateView();
      }
      this.emit({ type: 'restore' });
    });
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

Object.assign(RC, { CubeView });
})();
