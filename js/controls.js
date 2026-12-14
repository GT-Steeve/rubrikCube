/**
 * controls.js
 * Entrées utilisateur :
 *   - glisser un sticker (souris ou doigt) → tourne la couche correspondante
 *   - glisser le fond                      → tourne la vue
 *   - clavier (bonus sur ordinateur)
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { moveFromTurn } = RC;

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

// Au doigt, on attend un court instant avant de tourner une face : si un
// deuxième doigt se pose entre-temps, c'est un geste à deux doigts.
const TOUCH_DELAY = 90; // ms

/** Angle ramené dans ]-π, π] */
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Souris et tactile sur la scène.
 *   1 doigt / souris sur un sticker → tourne la face
 *   1 doigt / souris sur le fond    → tourne la vue
 *   2 doigts, n'importe où          → glisser : tourne la vue
 *                                     pincer  : zoom (onZoom)
 *                                     torsion : fait pivoter le cube à l'écran
 */
function setupPointer(element, view, onMove, { onZoom, canTurn = () => true } = {}) {
  const pointers = new Map(); // doigts posés : id → { x, y }
  let drag = null; // geste à un doigt
  let multi = null; // geste à deux doigts : { mid, dist, angle }

  /** Milieu, écart et angle entre les deux premiers doigts. */
  function twoFingers() {
    const [a, b] = [...pointers.values()];
    return {
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      dist: Math.hypot(b.x - a.x, b.y - a.y),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  element.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      element.setPointerCapture(e.pointerId);
    } catch {
      // certains navigateurs refusent la capture : le geste marche quand même
    }

    if (pointers.size === 1) {
      drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        time: performance.now(),
        touch: e.pointerType === 'touch',
        hit: canTurn() ? view.hitTest(e.target) : null, // null → on tourne la vue
        done: false,
      };
      element.classList.add(drag.hit ? 'turning' : 'dragging');
    } else if (pointers.size === 2) {
      // Deuxième doigt : on abandonne le geste à un doigt (s'il n'a rien fait)
      drag = null;
      multi = twoFingers();
      element.classList.remove('turning');
      element.classList.add('dragging');
    }
  });

  element.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // --- Deux doigts : rotation de la vue, zoom, torsion
    if (multi && pointers.size >= 2) {
      const now = twoFingers();
      view.rotateView((now.mid.x - multi.mid.x) * 0.5, (now.mid.y - multi.mid.y) * 0.5);
      const twist = wrapAngle(now.angle - multi.angle);
      if (Math.abs(twist) > 0.002) view.rotateViewZ((twist * 180) / Math.PI);
      if (onZoom && multi.dist > 0) onZoom(now.dist / multi.dist);
      multi = now;
      return;
    }

    // --- Un doigt / souris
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
    if (drag.touch && performance.now() - drag.time < TOUCH_DELAY) return;
    drag.done = true; // un geste = un quart de tour
    const move = dragToMove(drag.hit, dx, dy, view);
    if (move) onMove(move);
  });

  const stop = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    // Glissé très rapide à un doigt (levé avant le délai) : on tourne quand même la face
    if (e.type === 'pointerup' && drag && drag.id === e.pointerId && drag.hit && !drag.done && pointers.size === 0) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
        drag.done = true;
        const move = dragToMove(drag.hit, dx, dy, view);
        if (move) onMove(move);
      }
    }
    if (pointers.size < 2) multi = null;
    // Après un geste à deux doigts, le doigt restant ne fait plus rien
    if (drag && drag.id === e.pointerId) drag = null;
    if (pointers.size === 0) {
      drag = null;
      element.classList.remove('dragging', 'turning');
    }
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
function setupKeyboard({ onMove, onToggle, onNext, onPrev, onUndo }) {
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

Object.assign(RC, { setupPointer, setupKeyboard });
})();
