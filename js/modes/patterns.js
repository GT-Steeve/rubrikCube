/**
 * patterns.js — Mode « Figures » : réaliser des motifs (damier, fleur...).
 *
 * Même présentation que « Apprendre » : une figure par page, des pastilles pour
 * passer de l'une à l'autre, et trois boutons qui agissent sur le cube :
 *   🧭 Aide           → des flèches montrent chaque mouvement à faire soi-même
 *   ↶ Revenir         → retour au cube résolu, point de départ de chaque figure
 *   ▶ Démonstration   → le cube fait la figure tout seul, flèches à l'appui
 *
 * Toutes les figures sont accessibles, dans n'importe quel ordre.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { PATTERNS } = RC;
const { parseAlgorithm, invertAlgorithm, moveToTurn, formatMove, describeMove } = RC;
const { CubeModel } = RC;

const DEMO_HOLD = 10000; // durée du minuteur après une démonstration (ms)

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function mountPatterns(panel, app) {
  const figures = PATTERNS.map((p) => ({ ...p, moves: parseAlgorithm(p.alg) }));
  let current = 0; // figure affichée
  const done = new Set(); // figures réalisées soi-même (pas en démonstration)
  let demo = null; // { moves, index, stopped, phase: 'play' | 'timer', wake } pendant une démonstration

  panel.innerHTML = `
    <header class="learn-head">
      <h2>Figures</h2>
      <nav class="stepper" aria-label="Figures"></nav>
    </header>
    <article class="learn-page">
      <div class="page-step"></div>
      <p class="goal"></p>
      <code class="alg pattern-alg"></code>
      <div class="step-tools">
        <button type="button" class="btn small" data-tool="help" title="Des flèches sur le cube montrent chaque mouvement à faire">🧭 Aide</button>
        <button type="button" class="btn small" data-tool="back" title="Revenir au cube résolu, point de départ de la figure">↶ Revenir</button>
        <button type="button" class="btn small" data-tool="demo" title="Le cube fait la figure tout seul, flèches à l'appui">▶ Démonstration</button>
      </div>
      <div class="guide-bar" hidden>
        <div class="guide-info">
          <span class="guide-count muted small"></span>
          <span><code class="token current guide-move"></code> <span class="guide-text"></span></span>
          <div class="timer" hidden><div class="timer-fill"></div></div>
        </div>
        <button type="button" class="btn small" data-tool="stop">✕ Arrêter</button>
      </div>
    </article>
    <nav class="pager" aria-label="Figures">
      <button type="button" class="btn" data-page="-1">‹ Précédent</button>
      <span class="pager-label muted small"></span>
      <button type="button" class="btn primary" data-page="1">Suivant ›</button>
    </nav>
  `;

  const $ = (sel) => panel.querySelector(sel);
  const stepperEl = $('.stepper');
  const stepEl = $('.page-step');
  const goalEl = $('.goal');
  const algEl = $('.pattern-alg');
  const toolsEl = $('.step-tools');
  const barEl = $('.guide-bar');
  const prevBtn = $('[data-page="-1"]');
  const nextBtn = $('[data-page="1"]');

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
      <span class="step-num big">${current + 1}</span>
      <h3>${fig.name} <span class="stars" title="Difficulté ${fig.difficulty}/3">${stars}</span></h3>
      <span class="live"></span>`;
    goalEl.textContent = `🎯 ${fig.description}`;
    algEl.textContent = fig.alg;
    $('.pager-label').textContent = `Figure ${current + 1} / ${figures.length}`;
    renderProgress();
  }

  /** Pastilles, état de la figure et boutons Précédent / Suivant (après chaque mouvement). */
  function renderProgress() {
    const locked = Boolean(demo); // seul « Revenir » est actif pendant la démo

    stepperEl.innerHTML = '';
    figures.forEach((fig, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-dot'
        + (i === current ? ' active' : '')
        + (done.has(i) ? ' done' : '');
      btn.textContent = done.has(i) ? '✔' : String(i + 1);
      btn.disabled = locked;
      btn.title = `${i + 1}. ${fig.name}`;
      btn.setAttribute('aria-label', btn.title);
      btn.addEventListener('click', () => goTo(i));
      stepperEl.appendChild(btn);
    });

    const live = stepEl.querySelector('.live');
    if (live) {
      const ok = !demo && isReached(current);
      live.classList.toggle('ok', ok);
      live.textContent = ok ? '✔ Réalisée' : '⏳ À faire';
    }

    prevBtn.disabled = current === 0 || locked;
    nextBtn.disabled = current === figures.length - 1 || locked;
  }

  /** Affiche une figure et remet le cube résolu : chaque figure part de là. */
  function goTo(index) {
    if (index < 0 || index >= figures.length) return;
    stopAll();
    current = index;
    renderStep();
    restoreStart();
  }

  prevBtn.addEventListener('click', () => goTo(current - 1));
  nextBtn.addEventListener('click', () => goTo(current + 1));

  // ---------------------------------------------------------- Aide / Démo

  function stopAll() {
    if (demo) {
      demo.stopped = true;
      if (demo.wake) demo.wake();
    }
    app.guide.stop();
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

  function markDone(index) {
    done.add(index);
    renderProgress();
    app.toast(`✨ ${figures[index].name} réalisée !`);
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
    if (current !== index || demo) return; // on a changé de page entre-temps
    app.guide.startMoves(figures[index].moves);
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
    const run = { moves, index: 0, stopped: false, phase: 'play', wake: null };
    demo = run;
    app.setLocked(true);
    renderBar();
    renderProgress();
    await ensureStart();

    for (; run.index < moves.length && !run.stopped; run.index++) {
      const move = moves[run.index];
      app.view.setGuide(move);
      renderBar();
      await pauseOrStop(run, Math.max(350, app.view.duration * 1.5));
      if (run.stopped) break;
      await app.view.turn(move);
    }

    if (!run.stopped) {
      run.phase = 'timer';
      app.view.setGuide(null);
      renderBar();
      await pauseOrStop(run, DEMO_HOLD);
    }
    await endDemo(run);
  });

  /** Attend `ms`… ou moins si on appuie sur « Revenir » entre-temps. */
  function pauseOrStop(run, ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      run.wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  /** Fin de la démonstration : retour au cube résolu, puis tout se débloque. */
  async function endDemo(run) {
    if (demo !== run) return;
    app.view.setGuide(null);
    await restoreStart();
    demo = null;
    app.setLocked(false);
    renderBar();
    renderProgress();
  }

  $('[data-tool="back"]').addEventListener('click', () => {
    stopAll();
    restoreStart();
  });

  // Bouton de la barre : « Arrêter » pendant l'aide, « Revenir » pendant la démo
  $('[data-tool="stop"]').addEventListener('click', () => {
    if (demo) {
      demo.stopped = true;
      if (demo.wake) demo.wake();
    } else {
      app.guide.stop();
    }
  });

  /** Barre affichée pendant l'aide ou la démonstration (remplace les boutons). */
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
        count: `Aide · mouvement ${guide.index + 1} / ${guide.moves.length}`,
        move: null,
        text: capitalize(describeMove(guide.current)),
      };
    }

    barEl.hidden = !info;
    toolsEl.hidden = Boolean(info);
    if (!info) return;
    $('.guide-count').textContent = info.count;
    $('.guide-move').hidden = !info.move;
    if (info.move) $('.guide-move').textContent = formatMove(info.move);
    $('.guide-text').textContent = info.text;
    $('[data-tool="stop"]').textContent = demo ? '↶ Revenir' : '✕ Arrêter';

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
  }

  // ------------------------------------------------------------ Écouteurs

  // Figure obtenue par un mouvement (avec ou sans l'aide) : elle est réalisée
  const offView = app.view.onChange((event) => {
    if (!demo && event.type === 'move' && isReached(current)) markDone(current);
    else renderProgress();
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
  };
}

Object.assign(RC, { mountPatterns });
})();
