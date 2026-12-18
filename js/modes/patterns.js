/**
 * patterns.js — Mode « Figures » : réaliser des motifs (damier, fleur...).
 *
 * Même présentation que « Apprendre » : une figure par page, son objectif, sa
 * formule et trois boutons qui agissent sur le cube :
 *   Pas à pas         → des flèches montrent chaque mouvement à faire soi-même
 *                       (en tournant le cube, ou avec ‹ Revenir / Suivant › qui le font)
 *   Aperçu            → montre le patron du cube une fois la figure faite
 *   Démo              → le cube fait la figure tout seul, flèches à l'appui
 *                       (⏸ Pause / ▶ Reprendre, ⏹ Arrêter pour l'interrompre)
 *
 * Toutes les figures sont accessibles dans n'importe quel ordre (flèches ‹ ›
 * autour de « Figure X / N »). Chacune part d'un cube résolu. Dès qu'une figure
 * est réalisée sur le cube, on passe tout seul à la suivante.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { PATTERNS } = RC;
const { parseAlgorithm, invertAlgorithm, moveToTurn, formatMove, describeMove, isRotation } = RC;
const { CubeModel } = RC;
const { faceKeys } = RC;

const DEMO_HOLD = 10000; // durée du minuteur après une démonstration (ms)

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Patron debout (comme dans Apprendre et le Scanner) d'un cube donné. */
function buildNet(container, model) {
  container.innerHTML = '';
  for (const face of ['U', 'L', 'F', 'R', 'D', 'B']) {
    const grid = document.createElement('div');
    grid.className = `scan-net-face face-${face}`;
    const keys = face === 'B' ? [...faceKeys(face)].reverse() : faceKeys(face);
    for (const key of keys) {
      const [pos, normal] = key.split('|').map((part) => part.split(',').map(Number));
      const cell = document.createElement('span');
      cell.className = 'scan-cell';
      cell.dataset.c = model.colorAt(pos, normal);
      grid.appendChild(cell);
    }
    container.appendChild(grid);
  }
}

function mountPatterns(panel, app) {
  const figures = PATTERNS.map((p) => ({ ...p, moves: parseAlgorithm(p.alg) }));
  let current = 0; // figure affichée
  let demo = null; // { moves, index, stopped, paused, phase: 'play' | 'timer', wait } pendant une démonstration

  panel.innerHTML = `
    <header class="learn-head learn-head-plain">
      <h2>Figures</h2>
    </header>
    <article class="learn-page">
      <div class="step-done" hidden aria-live="polite">
        <span class="step-done-check" aria-hidden="true">✔</span>
        <span class="step-done-text">
          <strong class="step-done-title"></strong>
          <span class="step-done-next muted small"></span>
        </span>
      </div>
      <div class="page-step"></div>
      <p class="goal"></p>
      <code class="alg pattern-alg"></code>
      <div class="step-tools">
        <button type="button" class="btn small" data-tool="help" title="Des flèches sur le cube montrent chaque mouvement à faire">Pas à pas</button>
        <button type="button" class="btn small" data-tool="preview" title="Voir le cube une fois la figure faite">Aperçu</button>
        <button type="button" class="btn small" data-tool="demo" title="Le cube fait la figure tout seul, flèches à l'appui">Démo</button>
      </div>
      <dialog class="preview-dialog">
        <h3 class="preview-title"></h3>
        <p class="muted small">Le cube une fois la figure faite.</p>
        <div class="scan-net preview-net" aria-label="Patron du cube attendu"></div>
        <button type="button" class="btn primary" data-tool="preview-close">Fermer</button>
      </dialog>
      <div class="guide-bar" hidden>
        <div class="guide-info">
          <span class="guide-count muted small"></span>
          <span><code class="token current guide-move"></code> <span class="guide-text"></span></span>
          <div class="timer" hidden><div class="timer-fill"></div></div>
        </div>
        <div class="guide-actions">
          <!-- Pas à pas : Revenir | Arrêter | Suivant — Démo : Pause | Arrêter -->
          <button type="button" class="btn small" data-tool="step-back" hidden title="Défaire le dernier mouvement">‹ Revenir</button>
          <button type="button" class="btn small" data-tool="pause" hidden>⏸ Pause</button>
          <button type="button" class="btn small" data-tool="stop">✕ Arrêter</button>
          <button type="button" class="btn small primary" data-tool="step-next" hidden title="Faire le mouvement indiqué par les flèches">Suivant ›</button>
        </div>
      </div>
    </article>
  `;

  const $ = (sel) => panel.querySelector(sel);
  const stepEl = $('.page-step');
  const goalEl = $('.goal');
  const algEl = $('.pattern-alg');
  const toolsEl = $('.step-tools');
  const barEl = $('.guide-bar');

  /** Le cube affiche-t-il la figure ? (on la défait sur une copie : il doit redevenir résolu) */
  function isReached(index) {
    const copy = app.model.clone();
    for (const m of invertAlgorithm(figures[index].moves)) copy.applyTurn(moveToTurn(m));
    return copy.isSolved();
  }

  // ------------------------------------------------------------- Affichage

  function renderStep() {
    const fig = figures[current];
    const stars = `${'★'.repeat(fig.difficulty)}${'☆'.repeat(3 - fig.difficulty)}`;
    stepEl.innerHTML = `
      <h3>${fig.name} <span class="stars" title="Difficulté ${fig.difficulty}/3">${stars}</span></h3>
      <span class="fig-nav">
        <button type="button" class="btn small fig-arrow" data-page="-1" aria-label="Figure précédente">‹</button>
        <span class="step-count muted small">Figure ${current + 1} / ${figures.length}</span>
        <button type="button" class="btn small fig-arrow" data-page="1" aria-label="Figure suivante">›</button>
      </span>`;
    goalEl.textContent = fig.goal;
    goalEl.title = fig.description;
    algEl.textContent = fig.alg;
    renderNav();
  }

  /** Flèches ‹ › : grisées aux extrémités et pendant une démonstration. */
  function renderNav() {
    const prev = stepEl.querySelector('[data-page="-1"]');
    const next = stepEl.querySelector('[data-page="1"]');
    if (!prev) return;
    prev.disabled = current === 0 || Boolean(demo) || celebrating;
    next.disabled = current === figures.length - 1 || Boolean(demo) || celebrating;
  }

  stepEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (!btn || btn.disabled) return;
    goTo(current + Number(btn.dataset.page));
    slideIn();
  });

  /** Affiche une figure et remet le cube résolu : chaque figure part de là. */
  function goTo(index) {
    if (index < 0 || index >= figures.length) return;
    stopAll();
    current = index;
    renderStep();
    restoreStart();
  }

  // Aperçu : le patron du cube une fois la figure faite
  const previewEl = $('.preview-dialog');
  $('[data-tool="preview"]').addEventListener('click', () => {
    const fig = figures[current];
    const model = new CubeModel();
    for (const m of fig.moves) model.applyTurn(moveToTurn(m));
    $('.preview-title').textContent = `Figure ${current + 1} : ${fig.name}`;
    buildNet($('.preview-net'), model);
    previewEl.showModal();
  });
  $('[data-tool="preview-close"]').addEventListener('click', () => previewEl.close());
  previewEl.addEventListener('click', (e) => {
    if (e.target === previewEl) previewEl.close();
  });

  // ---------------------------------------------------------- Aide / Démo

  function stopAll() {
    if (demo) stopDemo(demo);
    app.guide.stop();
  }

  /** Interrompt la démonstration (même en pause) : elle se termine par le retour au cube résolu. */
  function stopDemo(run) {
    run.stopped = true;
    run.paused = false;
    if (run.wait) run.wait.finish();
  }

  /** Retour au cube résolu, dans la vue de départ, avec une transition. */
  async function restoreStart() {
    app.clearHistory();
    await app.view.restore(new CubeModel());
  }

  /** Part d'un cube résolu : le remet seulement s'il ne l'est pas déjà. */
  async function ensureStart() {
    if (!app.model.isSolved()) await restoreStart();
  }

  $('[data-tool="help"]').addEventListener('click', async () => {
    if (isReached(current)) {
      app.toast('✔ La figure est déjà sur le cube');
      return;
    }
    stopAll();
    app.player.clear();
    const index = current;
    await ensureStart();
    if (current !== index || demo) return; // on a changé de figure entre-temps
    guideHistoryStart = app.history.length;
    app.guide.startMoves(figures[index].moves);
  });

  // Pas à pas : on peut tourner le cube soi-même, ou laisser les boutons faire le mouvement.
  let guideHistoryStart = 0; // « Revenir » ne défait que les mouvements faits pendant le pas à pas
  let stepping = false; // un mouvement lancé par un bouton est en cours

  async function stepWith(action) {
    if (stepping) return;
    stepping = true;
    renderBar();
    try {
      await action();
    } finally {
      stepping = false;
      renderBar();
    }
  }

  $('[data-tool="step-next"]').addEventListener('click', () => {
    const move = app.guide.active && app.guide.current;
    if (!move || isRotation(move)) return;
    stepWith(() => app.move(move)); // comme un mouvement manuel : le guide passe au suivant
  });

  $('[data-tool="step-back"]').addEventListener('click', () => {
    if (app.history.length <= guideHistoryStart) return;
    // Défaire le dernier mouvement : le guide propose de le refaire
    stepWith(() => app.undo());
  });

  /**
   * Démonstration : le cube fait la figure tout seul, flèches à l'appui.
   * Ensuite un minuteur de 10 s laisse admirer le résultat, puis le cube
   * revient tout seul résolu. Une démonstration ne valide jamais la figure.
   */
  $('[data-tool="demo"]').addEventListener('click', async () => {
    if (demo) return; // une démonstration à la fois
    stopAll();
    app.player.clear();
    const moves = figures[current].moves;
    const run = { moves, index: 0, stopped: false, paused: false, phase: 'play', wait: null };
    demo = run;
    app.setLocked(true);
    renderBar();
    renderNav();
    await ensureStart();

    for (; run.index < moves.length && !run.stopped; run.index++) {
      const move = moves[run.index];
      app.view.setGuide(move);
      renderBar();
      await demoWait(run, Math.max(350, app.view.duration * 1.5));
      if (run.stopped) break;
      await app.view.turn(move);
    }

    if (!run.stopped) {
      run.phase = 'timer';
      app.view.setGuide(null);
      renderBar();
      await demoWait(run, DEMO_HOLD);
    }
    await endDemo(run);
  });

  /**
   * Attend `ms` pendant la démonstration. Le compte s'arrête pendant une pause
   * et reprend là où il en était ; « Arrêter » met fin à l'attente tout de suite.
   */
  function demoWait(run, ms) {
    return new Promise((resolve) => {
      const wait = { remaining: ms, start: 0, timer: null };
      wait.run = () => {
        wait.start = performance.now();
        wait.timer = setTimeout(wait.finish, wait.remaining);
      };
      wait.hold = () => {
        clearTimeout(wait.timer);
        wait.remaining -= performance.now() - wait.start;
      };
      wait.finish = () => {
        clearTimeout(wait.timer);
        if (run.wait === wait) run.wait = null;
        resolve();
      };
      run.wait = wait;
      if (!run.paused) wait.run();
    });
  }

  function togglePause() {
    const run = demo;
    if (!run || run.stopped) return;
    run.paused = !run.paused;
    if (run.wait) {
      if (run.paused) run.wait.hold();
      else run.wait.run();
    }
    renderBar();
  }

  /** Fin de la démonstration : retour au cube résolu, puis tout se débloque. */
  async function endDemo(run) {
    if (demo !== run) return;
    app.view.setGuide(null);
    await restoreStart();
    demo = null;
    app.setLocked(false);
    renderBar();
    renderNav();
  }

  $('[data-tool="stop"]').addEventListener('click', () => {
    if (demo) stopDemo(demo);
    else app.guide.stop();
  });
  $('[data-tool="pause"]').addEventListener('click', togglePause);

  /** Barre affichée pendant le pas à pas ou la démo (remplace les boutons). */
  function renderBar() {
    const guide = app.guide;
    let info = null;
    if (demo && demo.phase === 'timer') {
      info = { count: 'Démonstration terminée', move: null, text: 'Retour au cube résolu…', timer: true };
    } else if (demo && demo.moves[demo.index]) {
      const move = demo.moves[demo.index];
      info = {
        count: `Démonstration · mouvement ${demo.index + 1} / ${demo.moves.length}`,
        move,
        text: describeMove(move),
      };
    } else if (demo) {
      info = { count: 'Démonstration', move: null, text: 'Retour au cube résolu…' };
    } else if (guide.active && guide.current) {
      info = {
        count: `Pas à pas · mouvement ${guide.index + 1} / ${guide.moves.length}`,
        move: null,
        text: capitalize(describeMove(guide.current)),
      };
    }

    barEl.hidden = !info;
    toolsEl.hidden = Boolean(info);
    if (!info) return;
    if (demo && demo.paused) info.count += ' · en pause';
    $('.guide-count').textContent = info.count;
    $('.guide-move').hidden = !info.move;
    if (info.move) $('.guide-move').textContent = formatMove(info.move);
    $('.guide-text').textContent = info.text;
    const guiding = !demo && guide.active;
    const nextBtn = $('[data-tool="step-next"]');
    const backBtn = $('[data-tool="step-back"]');
    nextBtn.hidden = !guiding;
    backBtn.hidden = !guiding;
    if (guiding) {
      nextBtn.disabled = stepping || !guide.current || isRotation(guide.current);
      backBtn.disabled = stepping || app.history.length <= guideHistoryStart;
    }
    const pauseBtn = $('[data-tool="pause"]');
    pauseBtn.hidden = !demo;
    if (demo) pauseBtn.textContent = demo.paused ? '▶ Reprendre' : '⏸ Pause';
    pauseBtn.classList.toggle('primary', Boolean(demo && demo.paused));
    $('[data-tool="stop"]').textContent = demo ? '⏹ Arrêter' : '✕ Arrêter';

    // Minuteur : une barre qui se vide en DEMO_HOLD ms
    const timer = $('.timer');
    const showTimer = Boolean(info.timer);
    if (showTimer && timer.hidden) {
      timer.hidden = false;
      const fill = timer.firstElementChild;
      fill.style.animation = 'none';
      void fill.offsetWidth; // relance l'animation
      fill.style.animation = `timer-empty ${DEMO_HOLD}ms linear forwards`;
    } else if (!showTimer) {
      timer.hidden = true;
    }
    timer.firstElementChild.style.animationPlayState = demo && demo.paused ? 'paused' : 'running';
  }

  // ------------------------------------------- Figure réalisée : on enchaîne

  // Encart « ✔ Figure réalisée ! », puis la fiche de la figure suivante glisse à sa place.
  const doneEl = $('.step-done');
  const pageEl = $('.learn-page');
  let celebrating = false;
  let celebrateTimer = null;

  function celebrate(title, nextText, then) {
    celebrating = true;
    renderNav();
    $('.step-done-title').textContent = title;
    $('.step-done-next').textContent = nextText;
    doneEl.hidden = false;
    doneEl.classList.remove('leaving');
    pageEl.classList.add('celebrating');
    celebrateTimer = setTimeout(() => {
      doneEl.classList.add('leaving');
      pageEl.classList.remove('celebrating');
      celebrateTimer = setTimeout(endCelebration, 350);
      then?.();
    }, 1600);
  }

  function endCelebration() {
    clearTimeout(celebrateTimer);
    celebrating = false;
    doneEl.hidden = true;
    doneEl.classList.remove('leaving');
    pageEl.classList.remove('celebrating');
    renderNav();
  }

  /** Fait entrer la fiche de la figure (titre, objectif, boutons) en glissant. */
  function slideIn() {
    pageEl.classList.remove('step-enter');
    void pageEl.offsetWidth; // relance l'animation
    pageEl.classList.add('step-enter');
  }

  let advanceTimer = null;
  function advance() {
    if (demo || celebrating || !isReached(current)) return;
    const name = figures[current].name;
    if (current >= figures.length - 1) {
      celebrate(`${name} : réussie !`, 'C\'était la dernière figure, bravo 🎉');
      return;
    }
    celebrate(`${name} : réussie !`, `Figure suivante : ${figures[current + 1].name}`, () => {
      goTo(current + 1);
      slideIn();
    });
  }

  // ------------------------------------------------------------ Écouteurs

  // Figure obtenue par un mouvement (à la main ou en pas à pas) : elle est réalisée
  const offView = app.view.onChange((event) => {
    if (event.type !== 'move' || demo) return;
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(advance, 500); // le temps de voir le dernier mouvement
  });
  const offGuide = app.guide.onChange(renderBar);

  renderBar();
  goTo(0);

  return () => {
    stopAll();
    demo = null;
    app.setLocked(false);
    app.view.setGuide(null);
    offView();
    offGuide();
    clearTimeout(advanceTimer);
    clearTimeout(celebrateTimer);
  };
}

Object.assign(RC, { mountPatterns });
})();
