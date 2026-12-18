/**
 * main.js
 * Point d'entrée : crée le modèle, la vue, le lecteur, et gère les modes.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { CubeModel } = RC;
const { CubeView } = RC;
const { Player } = RC;
const { invertMove, formatMove, randomScramble } = RC;
const { setupPointer, setupKeyboard } = RC;
const { mountLearn } = RC;
const { mountPatterns } = RC;
const { Guide } = RC;
const { mountAbout } = RC;
const { mountScan } = RC;
const { VERSION, REPO_URL } = RC;

const $ = (sel) => document.querySelector(sel);

const SPEEDS = [800, 500, 300, 180, 90]; // durée d'un quart de tour (ms)
const model = new CubeModel();
const view = new CubeView($('#scene'), model);
const player = new Player(view);

// ------------------------------------------------------------------ App
// Objet partagé avec les modes : ils ne touchent jamais directement au DOM du cube.

let toastTimer = null;
let scrambling = false;
const scrambleListeners = new Set();

const app = {
  model,
  view,
  player,
  history: [],

  /** Vrai pendant une démonstration : on peut tourner la vue, pas les faces. */
  locked: false,

  setLocked(value) {
    app.locked = value;
    document.body.classList.toggle('demo-lock', value);
    $('#btn-scramble').disabled = value || scrambling;
    $('#btn-view').disabled = value;
  },

  /** Mouvement manuel (glisser, clavier) : enregistré pour pouvoir l'annuler (Ctrl+Z). */
  move(move) {
    if (app.locked) return Promise.resolve();
    app.history.push(move);
    return view.turn(move);
  },

  undo() {
    if (app.locked) return Promise.resolve();
    const last = app.history.pop();
    if (!last) return Promise.resolve();
    return view.turn(invertMove(last));
  },

  clearHistory() {
    app.history.length = 0;
  },

  async reset() {
    app.guide.stop();
    player.restartIndex();
    app.clearHistory();
    await view.reset();
  },

  /**
   * Met le cube en désordre (20 mouvements aléatoires).
   * @param {{instant?: boolean}} options  instant : sans animation (au démarrage)
   */
  async scramble({ instant = false } = {}) {
    if (scrambling) return;
    scrambling = true;
    $('#btn-scramble').disabled = true;
    try {
      const moves = randomScramble(20);
      player.clear();
      await app.reset();
      if (instant) await view.applyInstant(moves);
      else for (const m of moves) await view.turn(m, 60);
      for (const cb of scrambleListeners) cb();
    } finally {
      scrambling = false;
      $('#btn-scramble').disabled = false;
    }
  },

  /** Prévient quand un nouveau mélange est terminé (le guide revient à l'étape 1). */
  onScramble(callback) {
    scrambleListeners.add(callback);
    return () => scrambleListeners.delete(callback);
  },

  /**
   * Charge un algorithme dans le lecteur.
   * @param {object} options  reset : repartir d'un cube résolu ; setup : mouvements appliqués avant
   */
  async loadAlgorithm(moves, title, { reset = false, setup = null } = {}) {
    app.guide.stop();
    player.load(moves, title);
    if (reset || setup) {
      app.clearHistory();
      await view.reset();
    }
    if (setup && setup.length) await view.applyInstant(setup);
  },

  /** Change d'onglet (le mode Scanner envoie vers Apprendre pour résoudre). */
  setMode(name) {
    setMode(name);
  },

  toast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  },
};

app.guide = new Guide(app);

// --------------------------------------------------------- État du cube

// Petit message de félicitation quand le cube redevient résolu par un mouvement
// (pas quand une page remet elle-même le cube résolu : reset, retour au départ...)
let wasSolved = true;
view.onChange((event) => {
  const solved = model.isSolved();
  if (solved && !wasSolved && event.type === 'move') app.toast('🎉 Cube résolu !');
  wasSolved = solved;
});

// ---------------------------------------------------------------- Lecteur

const playerEl = $('#player');

function renderPlayer() {
  playerEl.classList.toggle('empty', !player.loaded);
  $('#player-title').textContent = player.title || 'Lecture pas à pas';
  $('#player-count').textContent = player.loaded ? `${player.index} / ${player.moves.length}` : '';

  const list = $('#player-moves');
  list.innerHTML = '';
  player.moves.forEach((m, i) => {
    const span = document.createElement('span');
    span.className = 'token';
    if (i < player.index) span.classList.add('done');
    if (i === player.index) span.classList.add('current');
    span.textContent = formatMove(m);
    list.appendChild(span);
  });

  const toggle = playerEl.querySelector('[data-act="toggle"]');
  toggle.textContent = player.playing ? '⏸ Pause' : '▶ Lecture';
  playerEl.querySelector('[data-act="prev"]').disabled = player.index === 0;
  playerEl.querySelector('[data-act="rewind"]').disabled = player.index === 0;
  playerEl.querySelector('[data-act="next"]').disabled = player.done;
  playerEl.querySelector('[data-act="finish"]').disabled = player.done;
  toggle.disabled = player.done && !player.playing;
}

player.onChange(renderPlayer);
renderPlayer();

playerEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const actions = {
    rewind: () => player.rewind(),
    prev: () => player.prev(),
    toggle: () => player.toggle(),
    next: () => player.next(),
    finish: () => player.finish(),
  };
  actions[btn.dataset.act]();
});

// ------------------------------------------------------- Outils de scène

const speedInput = $('#speed');
const applySpeed = () => {
  view.duration = SPEEDS[Number(speedInput.value) - 1];
};
speedInput.addEventListener('input', applySpeed);
applySpeed();

const zoomInput = $('#zoom');
let zoomValue = Number(zoomInput.value); // en %, sans arrondi (pour le pincement)
const applyZoom = () => {
  zoomValue = Number(zoomInput.value);
  view.setZoom(zoomValue / 100);
};
zoomInput.addEventListener('input', applyZoom);
applyZoom();

/** Pincement à deux doigts : multiplie le zoom et déplace la barre. */
function pinchZoom(ratio) {
  const min = Number(zoomInput.min);
  const max = Number(zoomInput.max);
  zoomValue = Math.max(min, Math.min(max, zoomValue * ratio));
  zoomInput.value = String(zoomValue);
  view.setZoom(zoomValue / 100);
}

$('#btn-scramble').addEventListener('click', () => app.scramble());
$('#btn-view').addEventListener('click', () => view.resetView());

setupPointer($('#scene'), view, (m) => app.move(m), {
  onZoom: pinchZoom,
  canTurn: () => !app.locked, // pendant une démonstration, glisser un sticker tourne la vue
});
setupKeyboard({
  onMove: (m) => app.move(m),
  onToggle: () => player.loaded && player.toggle(),
  onNext: () => player.next(),
  onPrev: () => player.prev(),
  onUndo: () => app.undo(),
});

// ------------------------------------------------------------------ Modes

const MODES = { learn: mountLearn, patterns: mountPatterns, scan: mountScan, about: mountAbout };

// Version affichée dans le pied de page
$('#app-version').textContent = VERSION;
$('#repo-link').href = REPO_URL;
let unmount = null;
let currentMode = null;

function setMode(name) {
  if (!MODES[name]) name = 'learn';
  const previous = currentMode;
  currentMode = name;
  if (unmount) unmount();
  app.guide.stop();
  player.clear();
  document.querySelectorAll('.tab').forEach((tab) => {
    const active = tab.dataset.mode === name;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  // Le mode est noté sur <body> : la page « À propos » masque le cube via le CSS
  document.body.dataset.mode = name;
  const panel = $('#panel');
  panel.innerHTML = '';
  panel.scrollTop = 0;
  unmount = MODES[name](panel, app) || null;
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);

  // Apprendre part toujours d'un cube mélangé : on mélange s'il est résolu ou s'il
  // montre une figure. Un cube scanné (mode Scanner) est gardé tel quel.
  if (name === 'learn' && previous !== null && (previous === 'patterns' || app.model.isSolved())) {
    app.scramble({ instant: true });
  }
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    setMode(tab.dataset.mode);
    closeMenu();
  });
});

// ------------------------------------------------------- Menu hamburger

const burger = $('#burger');
const menu = $('#menu');

function openMenu() {
  menu.classList.add('open');
  burger.setAttribute('aria-expanded', 'true');
  burger.setAttribute('aria-label', 'Fermer le menu');
}

function closeMenu() {
  menu.classList.remove('open');
  burger.setAttribute('aria-expanded', 'false');
  burger.setAttribute('aria-label', 'Ouvrir le menu');
}

burger.addEventListener('click', () => {
  if (menu.classList.contains('open')) closeMenu();
  else openMenu();
});

// Fermer en touchant ailleurs ou avec Échap
document.addEventListener('pointerdown', (e) => {
  if (menu.classList.contains('open') && !menu.contains(e.target) && !burger.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
});

// ------------------------------------------------------------- Thème

const themeButtons = document.querySelectorAll('[data-theme-choice]');

function renderThemeButtons() {
  const current = document.documentElement.dataset.theme;
  themeButtons.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.themeChoice === current));
  });
}

themeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const theme = btn.dataset.themeChoice;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // stockage indisponible (navigation privée...) : le thème reste pour cette visite
    }
    renderThemeButtons();
    closeMenu();
  });
});

renderThemeButtons();

// Au démarrage, le cube est mélangé : prêt à être résolu
app.scramble({ instant: true });
setMode(location.hash.slice(1));
})();
