/**
 * learn.js — Mode « Apprendre » : méthode débutant, une étape à la fois.
 *
 * Pour chaque étape : son objectif et trois boutons qui agissent sur le cube :
 *   🧭 Pas à pas      → des flèches montrent chaque mouvement à faire soi-même
 *                       (en tournant le cube, ou avec ‹ Revenir / Suivant › qui le font)
 *   Aperçu            → montre le patron attendu à la fin de l'étape
 *   ▶ Démo            → le cube fait l'étape tout seul, flèches à l'appui
 *                       (⏸ Pause / ▶ Reprendre, ⏹ Arrêter pour l'interrompre)
 *
 * Dès que l'étape est réussie sur le cube, on passe tout seul à la suivante.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { STEPS, stepStatuses } = RC;
const { formatMove, describeMove, isRotation, parseAlgorithm } = RC;
const { solveUpTo } = RC;
const { FACE_NORMALS, faceKeys } = RC;

/**
 * Étape à partir de laquelle une case est en place (méthode débutant, blanc en haut).
 * -1 : les centres, toujours en place.
 */
function stickerStep(key) {
  const [pos, normal] = key.split('|').map((part) => part.split(',').map(Number));
  const kind = pos.filter((v) => v !== 0).length; // 1 centre, 2 arête, 3 coin
  if (kind === 1) return -1;
  if (pos[1] === 1) return kind === 2 ? 0 : 1; // croix blanche, puis coins blancs
  if (pos[1] === 0) return 2; // arêtes du milieu
  if (normal[1] === -1) return kind === 2 ? 3 : 4; // croix jaune, puis face jaune
  return kind === 3 ? 5 : 6; // coins jaunes placés, puis arêtes jaunes
}

/**
 * Patron debout (blanc en haut, puis orange / vert / rouge, jaune, bleu) du
 * résultat attendu à l'étape `stepIndex` : les cases pas encore en place sont
 * grises, celles que l'étape met en place sont mises en avant.
 */
function buildPreview(container, stepIndex) {
  container.innerHTML = '';
  for (const face of ['U', 'L', 'F', 'R', 'D', 'B']) {
    const grid = document.createElement('div');
    grid.className = `scan-net-face face-${face}`;
    // Sous le jaune, la face bleue se lit tête en bas (comme dans le Scanner)
    const keys = face === 'B' ? [...faceKeys(face)].reverse() : faceKeys(face);
    for (const key of keys) {
      const cell = document.createElement('span');
      const at = stickerStep(key);
      cell.className = 'scan-cell';
      if (at > stepIndex) cell.classList.add('blank');
      else {
        cell.dataset.c = face;
        if (at === stepIndex) cell.classList.add('preview-new');
        else if (at >= 0) cell.classList.add('preview-old'); // déjà en place avant cette étape
      }
      grid.appendChild(cell);
    }
    container.appendChild(grid);
  }
}

const DEMO_HOLD = 10000; // durée du minuteur après une démonstration (ms)

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function mountLearn(panel, app) {
  let current = 0; // étape affichée (0 à 6)
  // Point de départ de chaque étape : état des faces + orientation de la vue,
  // enregistré quand on entre dans l'étape en avançant (pour « Retour »).
  let starts = [];
  const snapshot = () => ({ model: app.model.clone(), orientation: app.view.getOrientation() });
  let demo = null; // { moves, index, stopped, paused, phase: 'play' | 'timer', wait } pendant une démonstration

  panel.innerHTML = `
    <header class="learn-head learn-head-plain">
      <h2>Méthode débutant</h2>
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
      <details class="step-tip" hidden>
        <summary><span class="step-tip-name"></span> <code class="alg step-tip-alg"></code></summary>
        <p class="muted small step-tip-intro"></p>
        <ol class="step-tip-steps"></ol>
        <button type="button" class="btn small" data-tool="tip-play" title="Le cube fait la formule une fois">Faire la formule une fois</button>
      </details>
      <div class="step-tools">
        <button type="button" class="btn small" data-tool="help" title="Des flèches sur le cube montrent chaque mouvement à faire">Pas à pas</button>
        <button type="button" class="btn small" data-tool="preview" title="Voir le résultat attendu de l'étape">Aperçu</button>
        <button type="button" class="btn small" data-tool="demo" title="Le cube fait l'étape tout seul, flèches à l'appui">Démo</button>
      </div>
      <dialog class="preview-dialog">
        <h3 class="preview-title"></h3>
        <p class="muted small">Résultat attendu à la fin de l'étape. Les cases encadrées sont celles que l'étape met en place.</p>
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
  const toolsEl = $('.step-tools');
  const barEl = $('.guide-bar');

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
      <h3>${step.title}</h3>
      <span class="step-count muted small">Étape ${current + 1} / ${STEPS.length}</span>`;
    goalEl.textContent = step.goal;
    renderTip(step.tip);
  }

  // Astuce : une formule à retenir pour l'étape (ex. R' D' R D pour les coins blancs)
  const tipEl = $('.step-tip');
  function renderTip(tip) {
    tipEl.hidden = !tip;
    if (!tip) return;
    tipEl.open = false;
    $('.step-tip-name').textContent = tip.name;
    $('.step-tip-alg').textContent = tip.alg;
    $('.step-tip-intro').textContent = tip.intro;
    const list = $('.step-tip-steps');
    list.innerHTML = '';
    for (const text of tip.steps) {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    }
  }

  // « Faire la formule une fois » : comme des mouvements à la main (annulables)
  let tipPlaying = false;
  $('[data-tool="tip-play"]').addEventListener('click', async () => {
    const tip = STEPS[current].tip;
    if (!tip || tipPlaying || demo) return;
    tipPlaying = true;
    const btn = $('[data-tool="tip-play"]');
    btn.disabled = true;
    try {
      for (const move of parseAlgorithm(tip.alg)) await app.move(move);
    } finally {
      tipPlaying = false;
      btn.disabled = false;
    }
  });

  // Aperçu : le patron du cube tel qu'il doit être à la fin de l'étape
  const previewEl = $('.preview-dialog');
  $('[data-tool="preview"]').addEventListener('click', () => {
    $('.preview-title').textContent = `Étape ${current + 1} : ${STEPS[current].title}`;
    buildPreview($('.preview-net'), current);
    previewEl.showModal();
  });
  $('[data-tool="preview-close"]').addEventListener('click', () => previewEl.close());
  // Toucher en dehors de la fenêtre la ferme aussi
  previewEl.addEventListener('click', (e) => {
    if (e.target === previewEl) previewEl.close();
  });

  /**
   * Affiche une étape. En avançant (ou la première fois), l'état actuel du cube
   * devient le point de départ de l'étape ; en reculant, on garde celui déjà
   * enregistré : « Retour » ramène toujours au vrai début de l'étape.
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


  // ---------------------------------------------------------- Aide / Démo

  const stepDone = () => stepStatuses(app.model)[current];

  function stopAll() {
    if (demo) stopDemo(demo);
    app.guide.stop();
  }

  /** Interrompt la démonstration (même en pause) : elle se termine par le retour au début de l'étape. */
  function stopDemo(run) {
    run.stopped = true;
    run.paused = false;
    if (run.wait) run.wait.finish();
  }

  $('[data-tool="help"]').addEventListener('click', () => {
    if (stepDone()) {
      app.toast('✔ Cette étape est déjà terminée');
      return;
    }
    stopAll();
    app.player.clear();
    guideHistoryStart = app.history.length;
    app.guide.start(current);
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
    if (!move || isRotation(move)) return; // les retournements du cube se font déjà tout seuls
    stepWith(() => app.move(move)); // comme un mouvement manuel : le guide passe au suivant
  });

  $('[data-tool="step-back"]').addEventListener('click', () => {
    if (app.history.length <= guideHistoryStart) return;
    // Défaire le dernier mouvement : le guide recalcule et propose de le refaire
    stepWith(() => app.undo());
  });

  /**
   * Démonstration : le cube fait l'étape tout seul, flèches à l'appui.
   * Ensuite un minuteur de 10 s se vide, puis le cube revient tout seul au
   * début de l'étape. Une démonstration ne valide jamais l'étape.
   * Pendant tout ce temps, la barre propose ⏸ Pause / ▶ Reprendre et ⏹ Arrêter
   * (la vue reste orientable).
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
    const run = { moves, index: 0, stopped: false, paused: false, phase: 'play', wait: null };
    demo = run;
    app.setLocked(true);
    renderBar();

    for (; run.index < moves.length && !run.stopped; run.index++) {
      const move = moves[run.index];
      app.view.setGuide(move);
      renderBar();
      await demoWait(run, Math.max(350, app.view.duration * 1.5));
      if (run.stopped) break;
      await app.view.turn(move);
    }

    if (!run.stopped) {
      // Étape faite : minuteur avant le retour automatique au début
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
   * Une pause demandée pendant un mouvement prend effet juste après celui-ci.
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

  /** Fin de la démonstration : retour au début de l'étape, puis tout se débloque. */
  async function endDemo(run) {
    if (demo !== run) return;
    app.view.setGuide(null);
    await restoreStart();
    demo = null;
    app.setLocked(false);
    renderBar();
  }

  /** Retour au point de départ de l'étape : mêmes faces, même orientation, avec une transition. */
  async function restoreStart() {
    const start = starts[current];
    if (!start) return;
    app.clearHistory();
    await app.view.restore(start.model, start.orientation);
  }


  // Boutons de la barre : « Arrêter » (aide ou démo) et, pendant la démo, « Pause » / « Reprendre »
  $('[data-tool="stop"]').addEventListener('click', () => {
    if (demo) stopDemo(demo);
    else app.guide.stop();
  });
  $('[data-tool="pause"]').addEventListener('click', togglePause);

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
        count: `Pas à pas · mouvement ${guide.index + 1} / ${guide.moves.length}`,
        move: null,
        text: isRotation(move) ? 'Le cube se retourne tout seul…' : capitalize(describeMove(move)),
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
    // En pause, la barre du minuteur se fige aussi
    timer.firstElementChild.style.animationPlayState = demo && demo.paused ? 'paused' : 'running';
  }

  // ------------------------------------------------------------ Écouteurs

  const offGuide = app.guide.onChange(renderBar);

  // Étape réussie (à la main ou en pas à pas) : on passe tout seul à la suivante.
  // Une démonstration ne valide jamais l'étape : elle est ignorée.
  let advanceTimer = null;
  const offView = app.view.onChange((event) => {
    if (event.type !== 'move' || demo) return;
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(advance, 500); // le temps de voir le dernier mouvement
  });

  // Étape réussie : un encart « ✔ Étape X réussie ! » s'affiche sur la fiche,
  // puis la fiche de l'étape suivante glisse à sa place.
  const doneEl = $('.step-done');
  const pageEl = $('.learn-page');
  let celebrating = false;
  let celebrateTimer = null;

  function celebrate(title, nextText, then) {
    celebrating = true;
    $('.step-done-title').textContent = title;
    $('.step-done-next').textContent = nextText;
    doneEl.hidden = false;
    doneEl.classList.remove('leaving');
    pageEl.classList.add('celebrating');
    celebrateTimer = setTimeout(() => {
      then?.();
      doneEl.classList.add('leaving');
      pageEl.classList.remove('celebrating');
      celebrateTimer = setTimeout(endCelebration, 350);
    }, 1600);
  }

  function endCelebration() {
    clearTimeout(celebrateTimer);
    celebrating = false;
    doneEl.hidden = true;
    doneEl.classList.remove('leaving');
    pageEl.classList.remove('celebrating');
  }

  /** Fait entrer la fiche de l'étape (titre, objectif, boutons) en glissant. */
  function slideIn() {
    pageEl.classList.remove('step-enter');
    void pageEl.offsetWidth; // relance l'animation
    pageEl.classList.add('step-enter');
  }

  function advance() {
    if (demo || celebrating || !stepDone()) return;
    if (current >= STEPS.length - 1) {
      celebrate(`Étape ${current + 1} réussie !`, 'Cube résolu, bravo 🎉');
      return;
    }
    const next = lastUnlocked(); // première étape pas encore réussie (plusieurs peuvent l'être d'un coup)
    if (next <= current) return;
    const done = next - current > 1 ? `Étapes ${current + 1} à ${next} réussies !` : `Étape ${current + 1} réussie !`;
    celebrate(done, `Étape suivante : ${STEPS[next].title}`, () => {
      const target = lastUnlocked();
      if (target > current) {
        goTo(target);
        slideIn();
      }
    });
  }
  // Nouveau mélange : retour à l'étape 1, avec ce mélange comme point de départ
  const offScramble = app.onScramble(() => {
    endCelebration();
    starts = [];
    goTo(0, { force: true });
  });

  renderBar();
  goTo(lastUnlocked(), { force: true }); // un cube scanné peut avoir des étapes déjà faites

  return () => {
    stopAll();
    demo = null;
    app.setLocked(false);
    app.view.setGuide(null);
    offGuide();
    offView();
    clearTimeout(advanceTimer);
    clearTimeout(celebrateTimer);
    offScramble();
  };
}

Object.assign(RC, { mountLearn });
})();
