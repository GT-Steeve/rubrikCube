/**
 * controls.js
 * Entrées utilisateur :
 *   - glisser un sticker (souris ou doigt) → tourne la couche correspondante
 *   - glisser le fond                      → tourne la vue
 *   - clavier (bonus sur ordinateur)
 */
import { moveFromTurn } from './notation.js';

const DRAG_THRESHOLD = 12; // pixels avant de décider du mouvement
const AXES = ['x', 'y', 'z'];

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Les 4 directions possibles d'un glissement sur une face de normale n. */
function tangents(n) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    if (n[i] !== 0) continue;
    for (const sign of [1, -1]) {
      const d = [0, 0, 0];
      d[i] = sign;
      out.push(d);
    }
  }
  return out;
}

/**
 * Transforme un glissement sur un sticker en mouvement.
 * On cherche, parmi les 4 directions de la face, celle qui ressemble le plus
 * au geste à l'écran. La rotation qui pousse le sticker dans cette direction
 * a pour axe  normale × direction.
 */
function dragToMove(hit, dragX, dragY, view) {
  const length = Math.hypot(dragX, dragY);
  let best = null;
  let bestScore = -Infinity;
  for (const d of tangents(hit.normal)) {
    const [sx, sy] = view.projectDirection(d);
    const sLen = Math.hypot(sx, sy);
    if (sLen < 1e-3) continue;
    const score = (sx * dragX + sy * dragY) / (sLen * length);
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  if (!best) return null;

  const axisVec = cross(hit.normal, best);
  const idx = axisVec.findIndex((v) => v !== 0);
  const angle = axisVec[idx] > 0 ? 90 : -90;
  return moveFromTurn(AXES[idx], hit.pos[idx], angle);
}

/** Souris et tactile sur la scène. */
export function setupPointer(element, view, onMove) {
  let drag = null;

  element.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (drag) return; // un seul doigt à la fois
    drag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      hit: view.hitTest(e.target), // null → on tourne la vue
      done: false,
    };
    try {
      element.setPointerCapture(e.pointerId);
    } catch {
      // certains navigateurs refusent la capture : le geste marche quand même
    }
    element.classList.add(drag.hit ? 'turning' : 'dragging');
  });

  element.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;

    if (!drag.hit) {
      view.rotateView((e.clientX - drag.lastX) * 0.5, (e.clientY - drag.lastY) * 0.5);
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      return;
    }

    if (drag.done) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    drag.done = true; // un geste = un quart de tour
    const move = dragToMove(drag.hit, dx, dy, view);
    if (move) onMove(move);
  });

  const stop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    element.classList.remove('dragging', 'turning');
  };
  element.addEventListener('pointerup', stop);
  element.addEventListener('pointercancel', stop);
}

const KEY_MOVES = {
  KeyR: 'R', KeyL: 'L', KeyU: 'U', KeyD: 'D', KeyF: 'F', KeyB: 'B',
  KeyM: 'M', KeyE: 'E', KeyS: 'S', KeyX: 'x', KeyY: 'y', KeyZ: 'z',
};

/**
 * Raccourcis clavier.
 *   lettre        → quart de tour horaire
 *   Maj + lettre  → antihoraire
 *   Espace        → lecture / pause
 *   ← / →         → mouvement précédent / suivant
 *   Ctrl + Z      → annuler
 */
export function setupKeyboard({ onMove, onToggle, onNext, onPrev, onUndo }) {
  document.addEventListener('keydown', (e) => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;

    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      onUndo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === 'Space') {
      e.preventDefault();
      onToggle();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      onNext();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      onPrev();
    } else if (KEY_MOVES[e.code]) {
      e.preventDefault();
      onMove({ name: KEY_MOVES[e.code], amount: e.shiftKey ? -1 : 1 });
    }
  });
}
