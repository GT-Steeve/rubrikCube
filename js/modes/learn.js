/**
 * learn.js — Mode « Apprendre » : méthode débutant, une étape à la fois.
 *
 * Pour chaque étape : son objectif et trois boutons qui agissent sur le cube :
 *   🧭 Aide           → des flèches montrent chaque mouvement à faire soi-même
 *   ↶ Revenir         → retour au point de départ de l'étape, à tout instant
 *   ▶ Démonstration   → le cube fait l'étape tout seul, flèches à l'appui
 *
 * On ne passe à l'étape suivante qu'une fois l'étape réussie sur le cube.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { STEPS, stepStatuses } = RC;
const { formatMove, describeMove, isRotation } = RC;
const { solveUpTo } = RC;

const DEMO_HOLD = 10000; // durée du minuteur après une démonstration (ms)

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function mountLearn(panel, app) {
  let current = 0; // étape affichée (0 à 6)
  // Point de départ de chaque étape : état des faces + orientation de la vue,
  // enregistré quand on entre dans l'étape en avançant (pour « Revenir »).
  let starts = [];
  const snapshot = () => ({ model: app.model.clone(), orientation: app.view.getOrientation() });
  let demo = null; // { moves, index, stopped, phase: 'play' | 'timer', wake } pendant une démonstration
  let frozen = null; // progression figée pendant une démonstration (elle ne valide rien)

  panel.innerHTML = `
    <header class="learn-head">
      <h2>Méthode débutant</h2>
      <nav class="stepper" aria-label="Étapes"></nav>
    </header>
    <article class="learn-page">
      <div class="page-step"></div>
      <p class="goal"></p>
      <div class="step-tools">
        <button type="button" class="btn small" data-tool="help" title="Des flèches sur le cube montrent chaque mouvement à faire">🧭 Aide</button>
        <button type="button" class="btn small" data-tool="back" title="Revenir au point de départ de cette étape">↶ Revenir</button>
        <button type="button" class="btn small" data-tool="demo" title="Le cube fait l'étape tout seul, flèches à l'appui">▶ Démonstration</button>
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
    <nav class="pager" aria-label="Étapes">
      <button type="button" class="btn" data-page="-1">‹ Précédent</button>
      <span class="pager-label muted small"></span>
      <button type="button" class="btn primary" data-page="1">Suivant ›</button>
    </nav>
  `;

  const $ = (sel) => panel.querySelector(sel);
  const stepperEl = $('.stepper');
  const stepEl = $('.page-step');
  const goalEl = $('.goal');
  const toolsEl = $('.step-tools');
  const barEl = $('.guide-bar');
  const prevBtn = $('[data-page="-1"]');
  const nextBtn = $('[data-page="1"]');

  // ------------------------------------------------- Déblocage des étapes

  /** Dernière étape accessible : la première qui n'est pas encore réussie. */
  function lastUnlocked() {
    const i = stepStatuses(app.model).indexOf(false);
    return i === -1 ? STEPS.length - 1 : i;
  }

  // ------------------------------------------------------------- Affichage

  function renderStep() {
    const step = STEPS[current];
    stepEl.innerHTML = `
      <span class="step-num big">${current + 1}</span>
      <h3>${step.title}</h3>
      <span class="live"></span>`;
    goalEl.textContent = `🎯 ${step.goal}`;
    $('.pager-label').textContent = `Étape ${current + 1} / ${STEPS.length}`;
    renderProgress();
  }

  /** Pastilles, état de l'étape et boutons Précédent / Suivant (après chaque mouvement). */
  function renderProgress() {
    // Pendant une démonstration, la progression reste figée : elle ne valide rien
    const statuses = frozen || stepStatuses(app.model);
    const firstUndone = statuses.indexOf(false);
    const unlocked = firstUndone === -1 ? STEPS.length - 1 : firstUndone;
    const locked = Boolean(demo); // seul « Revenir » est actif pendant la démo

    stepperEl.innerHTML = '';
    STEPS.forEach((step, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-dot'
        + (i === current ? ' active' : '')
        + (statuses[i] ? ' done' : '')
        + (i > unlocked ? ' locked' : '');
      btn.textContent = statuses[i] ? '✔' : String(i + 1);
      btn.disabled = i > unlocked || locked;
      btn.title = `${i + 1}. ${step.title}`;
      btn.setAttribute('aria-label', btn.title);
      btn.addEventListener('click', () => goTo(i));
      stepperEl.appendChild(btn);
    });

    const live = stepEl.querySelector('.live');
    if (live) {
      const ok = statuses[current];
      live.classList.toggle('ok', ok);
      live.textContent = ok ? '✔ Atteint' : '⏳ En cours';
    }

    prevBtn.disabled = current === 0 || locked;
    // Suivant reste gris tant que l'étape n'est pas réussie sur le cube
    nextBtn.disabled = current === STEPS.length - 1 || !statuses[current] || locked;
    nextBtn.title = statuses[current] ? '' : 'Réussis cette étape sur le cube pour passer à la suivante';
  }

  /**
   * Affiche une étape. En avançant (ou la première fois), l'état actuel du cube
   * devient le point de départ de l'étape ; en reculant, on garde celui déjà
   * enregistré : « Revenir » ramène toujours au vrai début de l'étape.
   */
  function goTo(index, { force = false } = {}) {
    if (index < 0 || index >= STEPS.length) return;
    if (!force && index > lastUnlocked()) return;
    stopAll();
    if (index > current || !starts[index]) {
      starts[index] = snapshot();
      starts.length = index + 1; // les étapes suivantes repartiront de là
    }
    current = index;
    renderStep();
  }

  prevBtn.addEventListener('click', () => goTo(current - 1));
  nextBtn.addEventListener('click', () => goTo(current + 1));

  // ---------------------------------------------------------- Aide / Démo

  const stepDone = () => stepStatuses(app.model)[current];

  function stopAll() {
    if (demo) {
      demo.stopped = true;
      if (demo.wake) demo.wake();
    }
    app.guide.stop();
  }

  $('[data-tool="help"]').addEventListener('click', () => {
    if (stepDone()) {
      app.toast('✔ Cette étape est déjà terminée');
      return;
    }
    stopAll();
    app.player.clear();
    app.guide.start(current);
  });

  /**
   * Démonstration : le cube fait l'étape tout seul, flèches à l'appui.
   * Ensuite un minuteur de 10 s se vide, puis le cube revient tout seul au
   * début de l'étape. Une démonstration ne valide jamais l'étape.
   * Pendant tout ce temps, seul « Revenir » est actif (la vue reste orientable).
   */
  $('[data-tool="demo"]').addEventListener('click', async () => {
    if (demo) return; // une démonstration à la fois
    if (stepDone()) {
      app.toast('✔ Cette étape est déjà terminée');
      return;
    }
    let moves;
    try {
      moves = solveUpTo(app.model, current);
    } catch (err) {
      console.error(err);
      app.toast('Impossible de résoudre cette étape 😕');
      return;
    }
    stopAll();
    app.player.clear();
    const run = { moves, index: 0, stopped: false, phase: 'play', wake: null };
    demo = run;
    frozen = stepStatuses(app.model); // la progression ne bouge pas pendant la démo
    app.setLocked(true);
    renderBar();
    renderProgress();

    for (; run.index < moves.length && !run.stopped; run.index++) {
      const move = moves[run.index];
      app.view.setGuide(move);
      renderBar();
      await pauseOrStop(run, Math.max(350, app.view.duration * 1.5));
      if (run.stopped) break;
      await app.view.turn(move);
    }

    if (!run.stopped) {
      // Étape faite : minuteur avant le retour automatique au début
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

  /** Fin de la démonstration : retour au début de l'étape, puis tout se débloque. */
  async function endDemo(run) {
    if (demo !== run) return;
    app.view.setGuide(null);
    await restoreStart();
    demo = null;
    frozen = null;
    app.setLocked(false);
    renderBar();
    renderProgress();
  }

  /** Retour au point de départ de l'étape : mêmes faces, même orientation, avec une transition. */
  async function restoreStart() {
    const start = starts[current];
    if (!start) return;
    app.clearHistory();
    await app.view.restore(start.model, start.orientation);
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
      info = { count: 'Démonstration terminée', move: null, text: 'Retour au début de l’étape…', timer: true };
    } else if (demo && demo.moves[demo.index]) {
      const move = demo.moves[demo.index];
      info = {
        count: `Démonstration · mouvement ${demo.index + 1} / ${demo.moves.length}`,
        move,
        text: isRotation(move) ? 'le cube se retourne…' : describeMove(move),
      };
    } else if (demo) {
      info = { count: 'Démonstration', move: null, text: 'Retour au début de l’étape…' };
    } else if (guide.active && guide.current) {
      const move = guide.current;
      // Aide : pas de notation (R, U2…), les flèches sur le cube suffisent
      info = {
        count: `Aide · mouvement ${guide.index + 1} / ${guide.moves.length}`,
        move: null,
        text: isRotation(move) ? 'Le cube se retourne tout seul…' : capitalize(describeMove(move)),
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

  const offView = app.view.onChange(renderProgress);
  const offGuide = app.guide.onChange(renderBar);
  // Nouveau mélange : retour à l'étape 1, avec ce mélange comme point de départ
  const offScramble = app.onScramble(() => {
    starts = [];
    goTo(0, { force: true });
  });

  renderBar();
  goTo(0, { force: true });

  return () => {
    stopAll();
    demo = null;
    frozen = null;
    app.setLocked(false);
    app.view.setGuide(null);
    offView();
    offGuide();
    offScramble();
  };
}

Object.assign(RC, { mountLearn });
})();
