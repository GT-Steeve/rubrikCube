/**
 * scan.js — Mode « Scanner » : résoudre un VRAI cube à partir de photos.
 *
 *   0. Question : « Ton Rubik's Cube ressemble-t-il à ceci ? » (patron aux
 *      couleurs habituelles : blanc ↔ jaune, bleu ↔ vert, rouge ↔ orange).
 *        Oui → 2 photos en vue isométrique (un coin vers l'objectif, 3 faces).
 *        Non → 6 photos, une par face.
 *   1. Sur chaque photo, on place la grille (poignées), on valide.
 *   2. Une fois toutes les photos prises, les couleurs lues s'affichent sur
 *      le patron (confirmation) : on corrige d'un toucher.
 *   3. L'état est vérifié, chargé sur le cube 3D, et on le résout avec les
 *      outils déjà présents : le mode Apprendre (Aide, Démonstration) ou le
 *      lecteur pas à pas pour la solution complète.
 *
 * L'état du scan est gardé quand on change d'onglet (pendant la visite).
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { COLOR_NAMES } = RC;
const { STEPS, stepStatuses } = RC;
const { SCAN_ORDER, ISO_SHOTS, faceKeys, centerKey, faceStickers, isoStickers, isoTemplate, isoFaceMaps, isoSize, refineIsoCorners, samplePoints, classify, detectCenterColors, analyze, solveScanned } = RC;

/** Les photos de chaque méthode. */
const SHOTS = {
  iso: [
    {
      kind: 'iso',
      geometry: ISO_SHOTS[0],
      title: 'Face : blanc, vert, rouge',
      hold: 'Place ton cube <b>comme sur le dessin</b> : <b>blanc en haut</b>, <b>vert à gauche</b> et <b>rouge à droite</b>.',
    },
    {
      kind: 'iso',
      geometry: ISO_SHOTS[1],
      title: 'Face : jaune, orange, bleu',
      hold: 'Place ton cube <b>comme sur le dessin</b> : <b>jaune en haut</b>, <b>orange à gauche</b> et <b>bleu à droite</b>.',
    },
  ],
  faces: SCAN_ORDER.map((face) => ({
    kind: 'face',
    face,
    above: { U: 'B', D: 'F' }[face] || 'U', // face qui doit être en haut de la photo
    title: `Face : ${COLOR_NAMES[face]}`,
    hold: {
      U: 'Regarde le dessus du cube (blanc), le <b>vert vers toi</b> : le bleu est en haut de la photo.',
      F: 'Regarde la face verte, le <b>blanc en haut</b>.',
      R: 'Tourne le cube d\'un quart de tour : face rouge devant toi, le <b>blanc en haut</b>.',
      B: 'Encore un quart de tour : face bleue, toujours le <b>blanc en haut</b>.',
      L: 'Encore un quart de tour : face orange, le <b>blanc en haut</b>.',
      D: 'Retourne le cube pour voir le dessous (jaune), le <b>vert en haut</b> de la photo.',
    }[face],
  })),
};

const shotFaces = (shot) => (shot.kind === 'iso' ? shot.geometry.faces : [shot.face]);

const MAX_SIDE = 1000; // taille maximale de la photo analysée (px)

/** Les 7 coins visibles en vue isométrique : le coin proche (o) et les 6 sommets du contour. */
const ISO_HANDLES = ['o', 'l', 't', 'r', 'br', 'd', 'bl'];



/**
 * Silhouette du cube tel qu'il doit apparaître sur la photo, dans un SVG de
 * 100 × 100 : en vue isométrique (hexagone, 3 faces teintées, centres en
 * couleur) ou de face (carré, centre en couleur, bande de la face du dessus).
 * Avec `mask`, tout ce qui est hors de la silhouette est assombri (caméra).
 */
function drawSilhouette(svg, shot, { mask = false } = {}) {
  const tint = mask ? 0.2 : 0.6; // dans la caméra, on doit voir le cube à travers
  const pt = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const fill = (c, opacity = 1) => `style="fill: var(--c-${c}); fill-opacity: ${opacity}"`;
  let out = '';
  let outline;

  if (shot.kind === 'iso') {
    const h = isoTemplate(0, 0, 100);
    outline = [h.l, h.t, h.r, h.br, h.d, h.bl];
    isoFaceMaps(shot.geometry, h).forEach((map, i) => {
      const color = shot.geometry.faces[i];
      const quad = (pts) => pts.map(([u, v]) => pt(map(u, v))).join(' ');
      out += `<polygon class="sil-face" ${fill(color, tint)} points="${quad([[0, 0], [1, 0], [1, 1], [0, 1]])}"/>`;
      for (const t of [1 / 3, 2 / 3]) {
        const [a1, a2, b1, b2] = [map(t, 0), map(t, 1), map(0, t), map(1, t)];
        out += `<line class="sil-grid" x1="${a1[0]}" y1="${a1[1]}" x2="${a2[0]}" y2="${a2[1]}"/>`;
        out += `<line class="sil-grid" x1="${b1[0]}" y1="${b1[1]}" x2="${b2[0]}" y2="${b2[1]}"/>`;
      }
      out += `<polygon class="sil-center" ${fill(color)} points="${quad([[0.38, 0.38], [0.62, 0.38], [0.62, 0.62], [0.38, 0.62]])}"/>`;
    });
  } else {
    // Carré : 10 % à 90 % (le même cadre que celui lu à la capture)
    outline = [[10, 10], [90, 10], [90, 90], [10, 90]];
    out += `<rect class="sil-face" ${fill(shot.face, tint)} x="10" y="10" width="80" height="80" rx="3"/>`;
    for (const t of [10 + 80 / 3, 10 + 160 / 3]) {
      out += `<line class="sil-grid" x1="${t}" y1="10" x2="${t}" y2="90"/><line class="sil-grid" x1="10" y1="${t}" x2="90" y2="${t}"/>`;
    }
    out += `<rect class="sil-center" ${fill(shot.face)} x="${10 + 80 / 3 + 3}" y="${10 + 80 / 3 + 3}" width="${80 / 3 - 6}" height="${80 / 3 - 6}" rx="2"/>`;
    out += `<rect class="sil-above" ${fill(shot.above)} x="25" y="3" width="50" height="4" rx="2"/>`;
  }
  out += `<polygon class="sil-outline" points="${outline.map(pt).join(' ')}"/>`;
  if (mask) {
    const hole = outline.map(pt).join(' L');
    out = `<path class="sil-mask" fill-rule="evenodd" d="M-50,-50 H150 V150 H-50 Z M${hole} Z"/>` + out;
  }
  svg.innerHTML = out;
}

// ------------------------------------------------------------------ État
// Gardé hors de mountScan : on le retrouve en revenant sur l'onglet.

const state = {
  method: null, // null (question) | 'iso' (2 photos) | 'faces' (6 photos)
  facelets: new Map(), // clé → couleur (null : inconnue)
  samples: new Map(), // clé → Lab des cases photographiées
  manual: new Set(), // cases retouchées à la main (le classement n'y touche plus)
  captured: new Set(), // index des photos prises
  colorMap: null, // face → vraie couleur, si le cube n'était pas tenu comme demandé
  current: 0, // photo affichée
  confirm: false, // étape de vérification des couleurs lues (après tous les scans)
  loaded: false, // l'état a été chargé sur le cube 3D
};

function resetState(method = null) {
  state.method = method;
  state.facelets = new Map();
  for (const face of SCAN_ORDER) {
    for (const key of faceKeys(face)) state.facelets.set(key, null);
    state.facelets.set(centerKey(face), face);
  }
  state.samples = new Map();
  state.manual = new Set();
  state.captured = new Set();
  state.colorMap = null;
  state.current = 0;
  state.confirm = false;
  state.loaded = false;
}
resetState();

const shots = () => SHOTS[state.method] || [];
const realColor = (face) => (state.colorMap ? state.colorMap[face] : face);

/** Recalcule les couleurs de toutes les cases photographiées (sauf les retouches). */
function reclassify() {
  const centers = new Map();
  const samples = new Map();
  for (const [key, lab] of state.samples) {
    const face = SCAN_ORDER.find((f) => centerKey(f) === key);
    if (face) centers.set(face, lab);
    else if (!state.manual.has(key)) samples.set(key, lab);
  }
  // Cases déjà prises : les 6 centres et les retouches (en couleur « de face »)
  const inverse = Object.fromEntries(SCAN_ORDER.map((f) => [realColor(f), f]));
  const taken = Object.fromEntries(SCAN_ORDER.map((f) => [f, 1]));
  for (const key of state.manual) {
    const c = state.facelets.get(key);
    if (c) taken[inverse[c]]++;
  }
  for (const [key, face] of classify(samples, centers, taken)) state.facelets.set(key, realColor(face));
  for (const face of SCAN_ORDER) state.facelets.set(centerKey(face), realColor(face));
}

/** Centres photographiés qui ne correspondent pas à l'orientation demandée. */
function centerMismatch() {
  if (state.colorMap || !SCAN_ORDER.every((f) => state.samples.has(centerKey(f)))) return null;
  const centers = new Map(SCAN_ORDER.map((f) => [f, state.samples.get(centerKey(f))]));
  return detectCenterColors(centers);
}

/**
 * Patron du cube, debout : U en haut, puis L F R, D, et B tout en bas.
 * Sous D, la face B se lit tête en bas : ses cases sont retournées (demi-tour).
 */
function buildNet(container, colorOf, { onPaint = null, highlight = [], selected = null, changed = null } = {}) {
  container.innerHTML = '';
  for (const face of SCAN_ORDER) {
    const grid = document.createElement('div');
    grid.className = `scan-net-face face-${face}` + (highlight.includes(face) ? ' current' : '');
    const keys = face === 'B' ? [...faceKeys(face)].reverse() : faceKeys(face);
    keys.forEach((key, i) => {
      const cell = document.createElement(onPaint ? 'button' : 'span');
      const color = colorOf(key, face);
      cell.className = 'scan-cell' + (i === 4 ? ' center' : '')
        + (key === selected ? ' selected' : '') + (key === changed ? ' changed' : '');
      cell.dataset.key = key;
      cell.dataset.c = color || '';
      // Patron de référence : les cases sans couleur restent neutres (pas de « ? »)
      if (!color && !onPaint) cell.classList.add('blank');
      cell.textContent = color || !onPaint ? '' : '?';
      if (color || onPaint) cell.title = color ? COLOR_NAMES[color] : 'Couleur inconnue';
      if (onPaint) {
        cell.type = 'button';
        if (i === 4) cell.disabled = true;
        else cell.addEventListener('click', () => onPaint(key));
      }
      grid.appendChild(cell);
    });
    container.appendChild(grid);
  }
}

// ------------------------------------------------------------------ Mode

function mountScan(panel, app) {
  let stream = null; // flux de la caméra
  let photo = null; // { frame } (face) ou { handles } (iso) pendant le réglage de la grille
  let solution = null;
  let issueCount = 0; // anomalies du patron (étape Couleurs détectées)
  let selected = null; // case du patron choisie pour être corrigée
  const hasCamera = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  panel.innerHTML = `
    <header class="learn-head scan-head">
      <h2>Scanner un Rubik's Cube</h2>
      <span class="scan-cam-status" role="status" hidden>Caméra active jusqu'à la fin du dernier scan</span>
    </header>

    <section class="scan-ask" hidden>
      <article class="learn-page">
        <p class="goal">Regarde seulement les <b>centres</b> (la case du milieu de chaque face) : ce sont eux qui donnent
        la couleur de chaque face.</p>
        <div class="scan-net scan-net-ref" aria-label="Patron d'un cube aux couleurs habituelles"></div>
        <p class="scan-question">🧊 <b>Ton Rubik's Cube ressemble-t-il à ceci ?</b></p>
        <div class="scan-actions scan-yesno">
          <button type="button" class="btn primary" data-act="method-iso">✔ Oui</button>
          <button type="button" class="btn" data-act="method-faces">✕ Non</button>
        </div>
      </article>
    </section>

    <div class="scan-edit" hidden>
      <div class="scan-shots">
      <article class="learn-page">
        <div class="page-step scan-title-row">
          <h3 class="scan-face-title"></h3>
          <span class="live"></span>
        </div>
        <div class="goal scan-hold-wrap">
          <svg class="scan-illus" viewBox="0 0 100 100" aria-hidden="true"></svg>
          <p class="scan-hold"></p>
        </div>

        <div class="step-tools scan-sources">
          ${hasCamera
    ? `<button type="button" class="btn primary scan-take" data-act="camera">📷 Prendre la photo</button>
          <label class="scan-file" hidden><input type="file" accept="image/*" capture="environment" hidden></label>`
    : `<label class="btn primary scan-take scan-file">📷 Prendre la photo
            <input type="file" accept="image/*" capture="environment" hidden>
          </label>`}
        </div>

        <div class="scan-camera" hidden>
          <!-- Même place que la consigne de la vérification : la photo garde la place de la caméra -->
          <p class="muted small scan-tip-space">Aligne ton cube sur la silhouette.</p>
          <div class="scan-viewport">
            <video playsinline muted autoplay></video>
            <svg class="scan-silhouette" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
          </div>
          <!-- Même place que le bouton « Prendre la photo » de l'écran précédent -->
          <div class="step-tools">
            <button type="button" class="btn primary scan-take" data-act="shoot">📸 Capturer</button>
          </div>
        </div>

        <div class="scan-adjust" hidden>
          <p class="muted small scan-adjust-tip scan-tip-space"></p>
          <div class="scan-photo">
            <canvas></canvas>
            <div class="scan-frame movable"></div>
            <svg class="scan-iso movable" preserveAspectRatio="none"></svg>
          </div>
          <label class="slider scan-size">Taille <input type="range" min="15" max="100" value="80"></label>
          <!-- Même place que les boutons « Prendre la photo » et « Capturer » -->
          <div class="step-tools">
            <button type="button" class="btn primary scan-take" data-act="use">✔ Valider</button>
          </div>
        </div>
      </article>

      <nav class="pager" aria-label="Photos">
        <button type="button" class="btn" data-page="-1">‹ Précédente</button>
        <span class="pager-label muted small"></span>
        <button type="button" class="btn" data-page="1">Suivante ›</button>
      </nav>
      <!-- Pendant la prise de vue, « Annuler » prend la place de « Précédente / Suivante » -->
      <nav class="pager scan-cancel-row">
        <button type="button" class="btn" data-act="cancel">✕ Annuler</button>
      </nav>
      <!-- Pendant la vérification : « Recommencer » reprend la photo de ce scan -->
      <nav class="pager scan-retake-row">
        <button type="button" class="btn" data-act="retake">↻ Recommencer</button>
      </nav>
      </div>

      <!-- Vérification : une étape à part, affichée une fois tous les scans validés -->
      <section class="scan-net-wrap learn-page" hidden>
        <p class="muted small scan-confirm-tip">Compare le patron à ton cube. Rectifie la couleur.</p>
        <div class="scan-net scan-net-edit"></div>
        <div class="scan-palette" role="group" aria-label="Couleur à poser"></div>
        <div class="scan-orient" hidden></div>
        <section class="scan-issues" hidden>
          <h3 class="scan-issues-title">
            Messages d'erreur
            <span class="scan-issues-count"></span>
          </h3>
          <ul class="scan-status"></ul>
        </section>
        <p class="scan-ok" hidden>✔ Le cube est possible : tu peux le charger.</p>
        <!-- Masqué pour l'instant : garder ou non « Recommencer » ici est à décider -->
        <div class="step-tools scan-confirm-tools" hidden>
          <button type="button" class="btn small" data-act="clear">🗑️ Recommencer</button>
        </div>
        <button type="button" class="btn primary scan-load" data-act="load">🧊 Charger sur le cube 3D</button>
      </section>
    </div>

    <section class="scan-result" hidden>
      <article class="learn-page">
        <div class="step-done" hidden aria-live="polite">
          <span class="step-done-check" aria-hidden="true">✔</span>
          <span class="step-done-text">
            <strong class="step-done-title"></strong>
            <span class="step-done-next muted small"></span>
          </span>
        </div>
        <div class="page-step">
          <h3>Cube chargé</h3>
          <span class="step-count muted small scan-total"></span>
        </div>
        <p class="goal">Tiens ton cube comme le cube 3D</p>
        <p class="muted small scan-start-step" hidden></p>
        <div class="step-tools">
          <button type="button" class="btn small" data-act="learn" title="Résoudre étape par étape, avec des flèches sur le cube">Pas à pas</button>
          <button type="button" class="btn small" data-act="play" title="Toute la solution d'un coup, dans le lecteur sous le cube">Solution</button>
        </div>
      </article>
    </section>
  `;

  const $ = (sel) => panel.querySelector(sel);
  const askEl = $('.scan-ask');
  const editEl = $('.scan-edit');
  const resultEl = $('.scan-result');
  const cameraEl = $('.scan-camera');
  const adjustEl = $('.scan-adjust');
  const sourcesEl = $('.scan-sources');
  const video = cameraEl.querySelector('video');
  const canvas = adjustEl.querySelector('canvas');
  const frameEl = adjustEl.querySelector('.scan-frame');
  const isoEl = adjustEl.querySelector('.scan-iso');
  const sizeInput = adjustEl.querySelector('input[type="range"]');
  const fileInputs = panel.querySelectorAll('.scan-file input');
  const ctx = () => canvas.getContext('2d', { willReadFrequently: true });

  // Grille 3×3 dessinée dans les deux cadres carrés
  panel.querySelectorAll('.scan-frame').forEach((frame) => {
    frame.innerHTML = '<span></span>'.repeat(9);
  });

  // Patron de référence : seuls les centres comptent (les autres cases sont mélangées)
  buildNet($('.scan-net-ref'), (key, face) => (key === centerKey(face) ? face : null));

  const currentShot = () => shots()[state.current];

  // ------------------------------------------------------------ Affichage

  function showStage(stage) {
    // stage : 'sources' | 'camera' | 'adjust'
    editEl.dataset.stage = stage;
    sourcesEl.hidden = stage !== 'sources';
    cameraEl.hidden = stage !== 'camera';
    adjustEl.hidden = stage !== 'adjust';
    renderTitle();
  }

  /** Le titre du panneau dit l'étape en cours. */
  function renderTitle() {
    const h2 = $('.scan-head h2');
    let title = 'Scanner un Rubik\'s Cube';
    if (state.method && !state.loaded) {
      if (state.confirm) title = 'Couleurs détectées';
      else title = { camera: 'Prise de photos', adjust: 'Vérification' }[editEl.dataset.stage] || title;
    }
    // Couleurs détectées avec des anomalies : le titre le signale en rouge
    const alert = state.method && !state.loaded && state.confirm && issueCount > 0;
    h2.classList.toggle('scan-title-alert', alert);
    h2.textContent = alert ? 'Anomalies détectées' : title;
  }

  function renderShot() {
    const shot = currentShot();
    const total = shots().length;
    $('.scan-face-title').textContent = shot.title;
    $('.scan-hold').innerHTML = shot.hold;
    drawSilhouette($('.scan-illus'), shot);
    const live = $('.live');
    const done = state.captured.has(state.current);
    live.classList.toggle('ok', done);
    live.textContent = '✔ Photographiée';
    live.hidden = !done;
    $('.pager-label').textContent = `Scan ${state.current + 1} / ${total}`;
    $('[data-page="-1"]').disabled = state.current === 0;
    // On passe à l'étape suivante seulement après avoir validé ce scan ;
    // après le dernier scan, « Suivante » mène à la vérification des couleurs.
    $('[data-page="1"]').disabled = !state.captured.has(state.current)
      || (state.current === total - 1 && state.captured.size < total);

    const iso = shot.kind === 'iso';
    $('.scan-adjust-tip').textContent = iso
      ? 'Ajuste la silhouette sur le cube : chaque rond tombe au milieu d\'une case.'
      : 'Fais glisser la grille sur la face, chaque rond au milieu d\'une case.';
    drawSilhouette(cameraEl.querySelector('.scan-silhouette'), shot, { mask: true });
    frameEl.hidden = iso;
    isoEl.hidden = !iso;
    $('.scan-size').hidden = iso;
  }

  /** Couleurs : actives une fois une case choisie ; la couleur actuelle de la case est marquée. */
  function renderPalette() {
    const pal = $('.scan-palette');
    pal.innerHTML = '';
    pal.classList.toggle('waiting', !selected);
    const current = selected ? state.facelets.get(selected) : null;
    for (const c of SCAN_ORDER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scan-swatch' + (current === c ? ' active' : '');
      btn.dataset.c = c;
      btn.title = COLOR_NAMES[c];
      btn.setAttribute('aria-label', `Mettre la case en ${COLOR_NAMES[c]}`);
      btn.setAttribute('aria-pressed', String(current === c));
      btn.addEventListener('click', () => applyColor(c));
      pal.appendChild(btn);
    }
  }

  function renderNet({ changed = null } = {}) {
    buildNet($('.scan-net-edit'), (key) => state.facelets.get(key), {
      onPaint: selectCell,
      highlight: !state.confirm && currentShot() ? shotFaces(currentShot()) : [],
      selected,
      changed,
    });
    renderStatus();
  }

  function renderStatus() {
    const result = analyze(state.facelets);
    // Anomalies : une section à part, signalée par une icône rouge
    const list = $('.scan-status');
    list.innerHTML = '';
    for (const text of result.ok ? [] : result.errors) {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    }
    $('.scan-issues').hidden = result.ok;
    $('.scan-ok').hidden = !result.ok;
    issueCount = result.ok ? 0 : result.errors.length;
    $('.scan-issues-count').textContent = String(issueCount);
    renderTitle();
    $('[data-act="load"]').disabled = !result.ok;

    // Cube tenu autrement que demandé ?
    const orient = $('.scan-orient');
    const mismatch = centerMismatch();
    orient.hidden = !mismatch;
    if (mismatch) {
      const top = COLOR_NAMES[mismatch.U];
      const front = COLOR_NAMES[mismatch.F];
      orient.innerHTML = `⚠️ D'après les centres, le cube était tenu <b>${top} en haut</b> et <b>${front} devant</b>.
        <button type="button" class="btn small" data-act="remap">Utiliser ces couleurs</button>`;
    }
  }

  /** Affiche la bonne partie du panneau : question, scan ou résultat. */
  function render() {
    askEl.hidden = Boolean(state.method);
    editEl.hidden = !state.method || state.loaded;
    resultEl.hidden = !state.loaded;
    document.body.classList.toggle('scan-editing', !state.loaded);
    document.body.classList.toggle('scan-asking', !state.method);
    document.body.classList.toggle('scan-shooting', Boolean(state.method) && !state.loaded);
    renderView();
    if (state.method && !state.loaded) {
      renderShot();
      renderPalette();
      renderNet();
    }
  }

  /** Une étape à la fois : le scan en cours, ou la vérification des couleurs. */
  function renderView() {
    $('.scan-shots').hidden = state.confirm;
    $('.scan-net-wrap').hidden = !state.confirm;
    renderTitle();
  }

  function goTo(index) {
    if (index < 0 || index >= shots().length) return;
    photo = null; // la caméra reste allumée d'un scan à l'autre
    showStage('sources');
    state.current = index;
    state.confirm = false;
    renderView();
    renderShot();
    renderNet();
  }

  function showConfirm() {
    stopCamera(); // tous les scans sont validés : on éteint la caméra
    selected = null;
    photo = null;
    state.confirm = true;
    renderView();
    renderNet();
    window.scrollTo(0, 0);
  }

  // Correction d'une case : 1) toucher la case (elle est encadrée), 2) toucher la bonne couleur.
  function selectCell(key) {
    selected = selected === key ? null : key;
    panel.querySelectorAll('.scan-net-edit .scan-cell').forEach((cell) => {
      cell.classList.toggle('selected', cell.dataset.key === selected);
    });
    renderPalette();
  }

  function applyColor(c) {
    if (!selected) {
      app.toast('Touche d\'abord la case à corriger sur le patron');
      return;
    }
    const key = selected;
    selected = null;
    if (state.facelets.get(key) !== c) {
      state.facelets.set(key, c);
      state.manual.add(key);
    }
    renderNet({ changed: key }); // la case change de couleur avec une petite animation
    renderPalette();
  }

  $('[data-page="-1"]').addEventListener('click', () => goTo(state.current - 1));
  $('[data-page="1"]').addEventListener('click', () => {
    if (state.current === shots().length - 1) showConfirm();
    else goTo(state.current + 1);
  });

  // ------------------------------------------------- Grille isométrique (SVG)

  /**
   * Dessine l'hexagone de réglage : 3 faces quadrillées, un rond par case lue
   * et les 4 poignées (o au centre, l, r, d aux sommets).
   */
  function drawIso(svg, h, shot) {
    const maps = isoFaceMaps(shot.geometry, h);
    const size = isoSize(h);
    const line = (p, q, cls) => `<line class="${cls}" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`;
    let out = '';
    for (const map of maps) {
      // Contour et quadrillage de la face, en perspective
      out += `<polygon class="iso-face" points="${[[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => map(u, v).join(',')).join(' ')}"/>`;
      for (const t of [1 / 3, 2 / 3]) {
        out += line(map(t, 0), map(t, 1), 'iso-grid') + line(map(0, t), map(1, t), 'iso-grid');
      }
    }
    for (const { point } of isoStickers(shot.geometry, h)) {
      out += `<circle class="iso-dot" cx="${point[0]}" cy="${point[1]}" r="${size * 0.06}"/>`;
    }
    for (const name of ISO_HANDLES) {
      const [x, y] = h[name];
      out += `<circle class="iso-hit" data-h="${name}" cx="${x}" cy="${y}" r="${size * 0.2}"/>`;
      out += `<circle class="iso-handle${name === 'o' ? ' center' : ''}" cx="${x}" cy="${y}" r="${size * 0.07}"/>`;
    }
    svg.innerHTML = out;
  }

  let isoDrag = null;
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.left) * (canvas.width / rect.width), (e.clientY - rect.top) * (canvas.height / rect.height)];
  };
  isoEl.addEventListener('pointerdown', (e) => {
    const hit = e.target.closest('[data-h]');
    if (!hit || !photo || !photo.handles) return;
    e.preventDefault();
    isoEl.setPointerCapture(e.pointerId);
    isoDrag = { id: e.pointerId, name: hit.dataset.h, last: toCanvas(e) };
  });
  isoEl.addEventListener('pointermove', (e) => {
    if (!isoDrag || e.pointerId !== isoDrag.id) return;
    const p = toCanvas(e);
    const h = photo.handles;
    if (isoDrag.name === 'o') {
      // Le point central déplace toute la grille
      const dx = p[0] - isoDrag.last[0];
      const dy = p[1] - isoDrag.last[1];
      for (const name of ISO_HANDLES) h[name] = [h[name][0] + dx, h[name][1] + dy];
    } else {
      h[isoDrag.name] = p;
    }
    isoDrag.last = p;
    drawIso(isoEl, h, currentShot());
  });
  const endIsoDrag = () => {
    isoDrag = null;
  };
  isoEl.addEventListener('pointerup', endIsoDrag);
  isoEl.addEventListener('pointercancel', endIsoDrag);

  // -------------------------------------------------------------- Caméra

  /**
   * Éteint la caméra. Elle reste allumée pendant toute la série de scans
   * (une seule demande d'autorisation) et s'éteint à la fin, ou en quittant le Scanner.
   */
  function stopCamera() {
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      stream = null;
    }
    video.srcObject = null;
    $('.scan-cam-status').hidden = true;
  }

  async function startCamera() {
    // Caméra déjà allumée (scan suivant, « Recommencer ») : on la réaffiche, sans redemander l'accès
    if (stream && stream.getTracks().some((t) => t.readyState === 'live')) {
      showStage('camera');
      try {
        await video.play();
      } catch {
        // l'attribut autoplay prendra le relais
      }
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
    } catch (err) {
      console.error(err);
      // Pas de caméra (ou accès refusé) : on ouvre directement le choix d'une photo
      app.toast('Caméra indisponible : choisis une photo');
      fileInputs[0].click();
      return;
    }
    video.srcObject = stream;
    $('.scan-cam-status').hidden = false;
    showStage('camera');
    try {
      await video.play(); // iPhone : la lecture doit être lancée explicitement
    } catch {
      // l'attribut autoplay prendra le relais
    }
  }

  /** Photo prise : la grille visée à l'écran est reprise sur la photo, qu'on peut encore ajuster. */
  function shoot() {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) {
      app.toast('La caméra démarre… réessaie dans une seconde');
      return;
    }
    const box = video.getBoundingClientRect();
    // La vidéo remplit un carré (object-fit: cover) : on retrouve le carré visible dans l'image
    const k = Math.max(box.width / vw, box.height / vh);
    const shown = Math.min(box.width, box.height) / k; // côté du carré affiché, en pixels vidéo
    // On ne garde que ce carré : la photo a exactement le cadrage de la vidéo
    const side = Math.round(Math.min(shown, MAX_SIDE));
    canvas.width = side;
    canvas.height = side;
    ctx().drawImage(video, (vw - shown) / 2, (vh - shown) / 2, shown, shown, 0, 0, side, side);
    video.pause(); // la caméra reste allumée : « Recommencer » et le scan suivant la rouvrent sans nouvelle autorisation
    startAdjust(0, 0, side);
  }

  // ---------------------------------------------------- Photo importée

  fileInputs.forEach((fileInput) => fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * ratio);
      canvas.height = Math.round(img.naturalHeight * ratio);
      ctx().drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const side = Math.min(canvas.width, canvas.height);
      startAdjust((canvas.width - side) / 2, (canvas.height - side) / 2, side);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      app.toast('Impossible de lire cette image 😕');
    };
    img.src = url;
  }));

  // --------------------------------------------------- Réglage de la grille

  /** Place la grille de départ dans le carré visé (x, y, side) de la photo. */
  function startAdjust(x, y, side) {
    const shot = currentShot();
    showStage('adjust');
    if (shot.kind === 'iso') {
      // La grille part de la silhouette, puis se cale toute seule sur le cube
      const start = isoTemplate(x, y, side);
      photo = { handles: refineIsoCorners(ctx().getImageData(0, 0, canvas.width, canvas.height), shot.geometry, start) };
      isoEl.setAttribute('viewBox', `0 0 ${canvas.width} ${canvas.height}`);
      drawIso(isoEl, photo.handles, shot);
      return;
    }
    const size = side * 0.8; // la silhouette carrée va de 10 % à 90 % (voir drawSilhouette)
    photo = { frame: { x: x + side * 0.1, y: y + side * 0.1, size } };
    sizeInput.value = String(Math.round((size / Math.min(canvas.width, canvas.height)) * 100));
    placeFrame();
  }

  /** Garde le cadre carré dans la photo et le place à l'écran (en %). */
  function placeFrame() {
    const f = photo.frame;
    f.size = Math.min(f.size, canvas.width, canvas.height);
    f.x = Math.max(0, Math.min(canvas.width - f.size, f.x));
    f.y = Math.max(0, Math.min(canvas.height - f.size, f.y));
    frameEl.style.left = `${(f.x / canvas.width) * 100}%`;
    frameEl.style.top = `${(f.y / canvas.height) * 100}%`;
    frameEl.style.width = `${(f.size / canvas.width) * 100}%`;
    frameEl.style.height = `${(f.size / canvas.height) * 100}%`;
  }

  sizeInput.addEventListener('input', () => {
    if (!photo || !photo.frame) return;
    const f = photo.frame;
    const cx = f.x + f.size / 2;
    const cy = f.y + f.size / 2;
    f.size = (Math.min(canvas.width, canvas.height) * Number(sizeInput.value)) / 100;
    f.x = cx - f.size / 2;
    f.y = cy - f.size / 2;
    placeFrame();
  });

  let drag = null;
  frameEl.addEventListener('pointerdown', (e) => {
    if (!photo || !photo.frame) return;
    e.preventDefault();
    frameEl.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  frameEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const k = canvas.width / canvas.getBoundingClientRect().width; // pixels photo par pixel écran
    photo.frame.x += (e.clientX - drag.x) * k;
    photo.frame.y += (e.clientY - drag.y) * k;
    drag.x = e.clientX;
    drag.y = e.clientY;
    placeFrame();
  });
  const endDrag = () => {
    drag = null;
  };
  frameEl.addEventListener('pointerup', endDrag);
  frameEl.addEventListener('pointercancel', endDrag);

  /** Lit les cases de la photo, met à jour toutes les couleurs, passe à la photo suivante. */
  function useShot() {
    if (!photo) return;
    const shot = currentShot();
    let stickers;
    let half;
    if (shot.kind === 'iso') {
      const h = photo.handles;
      stickers = isoStickers(shot.geometry, h);
      half = (isoSize(h) / 3) * 0.14;
    } else {
      stickers = faceStickers(shot.face, photo.frame);
      half = (photo.frame.size / 3) * 0.18;
    }
    const labs = samplePoints(ctx(), stickers.map((s) => s.point), half);
    stickers.forEach(({ key }, i) => {
      state.samples.set(key, labs[i]);
      state.manual.delete(key);
    });
    state.captured.add(state.current);
    photo = null;
    reclassify();
    showStage('sources');
    const next = shots().findIndex((s, i) => !state.captured.has(i));
    if (next >= 0) state.current = next;
    renderShot();
    renderNet();
    if (next < 0) showConfirm();
  }

  // ---------------------------------------------------- Chargement / solution

  async function loadOnCube() {
    const result = analyze(state.facelets);
    if (!result.ok) return;
    const moves = solveScanned(result.model);
    if (!moves) {
      app.toast('Le solveur n\'a pas trouvé de solution 😕');
      return;
    }
    solution = { moves, model: result.model };
    app.guide.stop();
    app.player.clear();
    app.clearHistory();
    stopCamera();
    state.loaded = true;
    renderResult();
    render();
    celebrateLoad();
    await app.view.restore(result.model.clone());
  }

  // Cube chargé : encart « ✔ Cube chargé ! », puis la fiche de résolution glisse à sa place
  let celebrateTimer = null;
  function celebrateLoad() {
    const page = resultEl.querySelector('.learn-page');
    const done = resultEl.querySelector('.step-done');
    const n = solution.moves.length;
    resultEl.querySelector('.step-done-title').textContent = 'Cube chargé !';
    resultEl.querySelector('.step-done-next').textContent = n ? `Solution en ${n} mouvements` : 'Il est déjà résolu 🎉';
    clearTimeout(celebrateTimer);
    done.hidden = false;
    done.classList.remove('leaving');
    page.classList.remove('step-enter');
    page.classList.add('celebrating');
    celebrateTimer = setTimeout(() => {
      done.classList.add('leaving');
      page.classList.remove('celebrating');
      void page.offsetWidth; // relance l'animation
      page.classList.add('step-enter');
      celebrateTimer = setTimeout(() => {
        done.hidden = true;
        done.classList.remove('leaving');
      }, 350);
    }, 1600);
  }

  function renderResult() {
    const n = solution.moves.length;
    $('.scan-total').textContent = n ? `Solution : ${n} mouvements` : 'Déjà résolu';
    // Étapes déjà faites sur le cube scanné : Apprendre commencera à la suivante
    const first = stepStatuses(solution.model).indexOf(false);
    const startEl = $('.scan-start-step');
    startEl.hidden = first <= 0;
    if (first > 0) {
      const done = first === 1 ? 'Étape 1 déjà faite'
        : first === 2 ? 'Étapes 1 et 2 déjà faites' : `Étapes 1 à ${first} déjà faites`;
      startEl.textContent = `✔ ${done} : on commence à l'étape ${first + 1} (${STEPS[first].title}).`;
    }
    $('[data-act="learn"]').disabled = n === 0;
    $('[data-act="play"]').disabled = n === 0;
  }

  // ---------------------------------------------------------------- Boutons

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    const actions = {
      'method-iso': () => {
        resetState('iso');
        render();
      },
      'method-faces': () => {
        resetState('faces');
        render();
      },
      camera: startCamera,
      shoot,
      cancel: () => {
        video.pause();
        photo = null;
        showStage('sources');
      },
      use: useShot,
      retake: () => {
        // Retour à la prise de vue du même scan (pas au début du Scanner)
        photo = null;
        if (hasCamera) startCamera();
        else {
          showStage('sources');
          fileInputs[0].click();
        }
      },
      clear: () => {
        stopCamera();
        photo = null;
        resetState();
        showStage('sources');
        render();
      },
      remap: () => {
        const map = centerMismatch();
        if (!map) return;
        state.colorMap = map;
        for (const [key, c] of state.facelets) if (c && !state.manual.has(key)) state.facelets.set(key, map[c]);
        reclassify();
        renderNet();
      },
      load: loadOnCube,
      learn: () => {
        // Apprendre s'ouvre sur l'étape à faire, avec le pas à pas lancé
        app.setMode('learn');
        document.querySelector('.panel [data-tool="help"]')?.click();
      },
      play: () => {
        // Depuis l'état actuel du cube 3D (on a pu le tourner entre-temps)
        const moves = solveScanned(app.model);
        if (!moves || !moves.length) {
          app.toast(moves ? '🎉 Le cube est déjà résolu' : 'Le solveur n\'a pas trouvé de solution 😕');
          return;
        }
        app.loadAlgorithm(moves, 'Solution du cube scanné');
        // Le lecteur sous le cube prend toute la place : on masque la fiche du Scanner
        document.body.classList.add('scan-solution');
        app.toast('▶ Lance la lecture sous le cube');
      },
    };
    if (actions[btn.dataset.act]) actions[btn.dataset.act]();
  });

  // « ‹ Retour » du lecteur : on arrête la solution et on revient à la fiche du cube chargé
  const backBtn = document.querySelector('[data-player-back]');
  async function backToResult() {
    app.player.clear(); // arrête la lecture ; la fiche du Scanner revient (voir plus bas)
    for (let i = 0; i < 40 && app.player.busy; i++) await new Promise((r) => setTimeout(r, 50));
    if (solution) {
      app.clearHistory();
      await app.view.restore(solution.model.clone()); // le cube tel qu'il a été scanné
    }
  }
  backBtn?.addEventListener('click', backToResult);

  // Lecteur vidé (nouveau mélange, autre solution...) : la fiche du Scanner revient
  const offPlayer = app.player.onChange(() => {
    if (!app.player.loaded) document.body.classList.remove('scan-solution');
  });

  // -------------------------------------------------------------- Démarrage

  if (state.loaded) {
    // Retour sur l'onglet après un chargement : on repart de l'état du cube 3D
    const moves = solveScanned(app.model);
    if (moves) {
      solution = { moves, model: app.model.clone() };
      renderResult();
    } else {
      state.loaded = false;
    }
  }
  showStage('sources');
  render();

  return () => {
    stopCamera();
    clearTimeout(celebrateTimer);
    offPlayer();
    backBtn?.removeEventListener('click', backToResult);
    document.body.classList.remove('scan-editing', 'scan-asking', 'scan-shooting', 'scan-solution');
  };
}

Object.assign(RC, { mountScan });
})();
