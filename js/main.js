/**
 * main.js
 * Point d'entrée : crée le modèle, la vue, le lecteur, et gère les modes.
 */
import { CubeModel } from './cube-model.js';
import { CubeView } from './cube-view.js';
import { Player } from './player.js';
import { invertMove, formatMove, randomScramble } from './notation.js';
import { setupPointer, setupKeyboard } from './controls.js';
import { mountLearn } from './modes/learn.js';
import { mountPatterns } from './modes/patterns.js';

const $ = (sel) => document.querySelector(sel);

const SPEEDS = [800, 500, 300, 180, 90]; // durée d'un quart de tour (ms)
const model = new CubeModel();
const view = new CubeView($('#scene'), model);
const player = new Player(view);

// ------------------------------------------------------------------ App
// Objet partagé avec les modes : ils ne touchent jamais directement au DOM du cube.

let toastTimer = null;
let scrambling = false;

const app = {
  model,
  view,
  player,
  history: [],

  /** Mouvement manuel (glisser, clavier) : enregistré pour pouvoir l'annuler (Ctrl+Z). */
  move(move) {
    app.history.push(move);
    return view.turn(move);
  },

  undo() {
    const last = app.history.pop();
    if (!last) return Promise.resolve();
    return view.turn(invertMove(last));
  },

  clearHistory() {
    app.history.length = 0;
  },

  async reset() {
    player.restartIndex();
    app.clearHistory();
    await view.reset();
  },

  /** Met le cube en désordre (20 mouvements aléatoires, animés rapidement). */
  async scramble() {
    if (scrambling) return;
    scrambling = true;
    $('#btn-scramble').disabled = true;
    try {
      const moves = randomScramble(20);
      player.clear();
      await app.reset();
      for (const m of moves) await view.turn(m, 60);
    } finally {
      scrambling = false;
      $('#btn-scramble').disabled = false;
    }
  },

  /**
   * Charge un algorithme dans le lecteur.
   * @param {object} options  reset : repartir d'un cube résolu ; setup : mouvements appliqués avant
   */
  async loadAlgorithm(moves, title, { reset = false, setup = null } = {}) {
    player.load(moves, title);
    if (reset || setup) {
      app.clearHistory();
      await view.reset();
    }
    if (setup && setup.length) await view.applyInstant(setup);
  },

  toast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  },
};

// --------------------------------------------------------- État du cube

// Petit message de félicitation quand le cube redevient résolu
let wasSolved = true;
view.onChange((event) => {
  const solved = model.isSolved();
  if (solved && !wasSolved && event.type !== 'reset') app.toast('🎉 Cube résolu !');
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
const applyZoom = () => {
  view.setZoom(Number(zoomInput.value) / 100);
  $('#zoom-value').textContent = `${zoomInput.value} %`;
};
zoomInput.addEventListener('input', applyZoom);
applyZoom();

$('#btn-scramble').addEventListener('click', () => app.scramble());
$('#btn-view').addEventListener('click', () => view.resetView());

setupPointer($('#scene'), view, (m) => app.move(m));
setupKeyboard({
  onMove: (m) => app.move(m),
  onToggle: () => player.loaded && player.toggle(),
  onNext: () => player.next(),
  onPrev: () => player.prev(),
  onUndo: () => app.undo(),
});

// ------------------------------------------------------------------ Modes

const MODES = { learn: mountLearn, patterns: mountPatterns };
let unmount = null;

function setMode(name) {
  if (!MODES[name]) name = 'learn';
  if (unmount) unmount();
  player.clear();
  document.querySelectorAll('.tab').forEach((tab) => {
    const active = tab.dataset.mode === name;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  const panel = $('#panel');
  panel.innerHTML = '';
  panel.scrollTop = 0;
  unmount = MODES[name](panel, app) || null;
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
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

setMode(location.hash.slice(1));
