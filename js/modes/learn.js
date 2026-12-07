/**
 * learn.js — Mode « Apprendre » : méthode débutant guidée étape par étape.
 *
 * Le contenu est découpé en petites pages pour ne jamais avoir à faire
 * défiler l'écran (et donc quitter le cube des yeux) :
 *   pour chaque étape → objectif, puis une page par explication,
 *   puis une page par cas d'entraînement.
 */
import { STEPS, stepStatuses } from '../../data/steps.js';
import { parseAlgorithm, invertAlgorithm } from '../notation.js';

/** Liste à plat de toutes les pages du guide. */
function buildPages() {
  const pages = [];
  STEPS.forEach((step, s) => {
    pages.push({ step: s, kind: 'goal' });
    step.explanation.forEach((text, i) => {
      pages.push({ step: s, kind: 'explain', text, isLast: i === step.explanation.length - 1 });
    });
    step.cases.forEach((c, i) => {
      pages.push({ step: s, kind: 'case', c, caseIndex: i, caseCount: step.cases.length });
    });
  });
  return pages;
}

export function mountLearn(panel, app) {
  const pages = buildPages();
  let current = 0;

  panel.innerHTML = `
    <header class="learn-head">
      <h2>Méthode débutant</h2>
      <nav class="stepper" aria-label="Étapes"></nav>
    </header>
    <article class="learn-page">
      <div class="page-step"></div>
      <div class="page-body"></div>
    </article>
    <nav class="pager" aria-label="Pages">
      <button type="button" class="btn" data-page="-1">‹ Précédent</button>
      <span class="pager-label muted small"></span>
      <button type="button" class="btn primary" data-page="1">Suivant ›</button>
    </nav>
  `;

  const stepperEl = panel.querySelector('.stepper');
  const stepEl = panel.querySelector('.page-step');
  const bodyEl = panel.querySelector('.page-body');
  const labelEl = panel.querySelector('.pager-label');
  const prevBtn = panel.querySelector('[data-page="-1"]');
  const nextBtn = panel.querySelector('[data-page="1"]');

  // ------------------------------------------------------------ Étapes

  /** Pastilles 1 à 7 + état de l'étape courante (mis à jour à chaque mouvement). */
  function renderProgress() {
    const statuses = stepStatuses(app.model);
    const stepIndex = pages[current].step;

    stepperEl.innerHTML = '';
    STEPS.forEach((step, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-dot' + (i === stepIndex ? ' active' : '') + (statuses[i] ? ' done' : '');
      btn.textContent = statuses[i] ? '✔' : String(i + 1);
      btn.title = `${i + 1}. ${step.title}${statuses[i] ? ' (validée)' : ''}`;
      btn.setAttribute('aria-label', btn.title);
      btn.addEventListener('click', () => goTo(pages.findIndex((p) => p.step === i)));
      stepperEl.appendChild(btn);
    });

    const live = stepEl.querySelector('.live');
    if (live) {
      const ok = statuses[stepIndex];
      live.classList.toggle('ok', ok);
      live.textContent = ok ? '✔ Atteint' : '⏳ En cours';
      live.title = ok ? 'Objectif atteint sur le cube affiché' : 'Objectif pas encore atteint sur le cube affiché';
    }
  }

  // ------------------------------------------------------------- Pages

  function renderPage() {
    const page = pages[current];
    const step = STEPS[page.step];
    const stepPages = pages.filter((p) => p.step === page.step);
    const pageInStep = stepPages.indexOf(page) + 1;

    stepEl.innerHTML = `
      <span class="step-num big">${page.step + 1}</span>
      <h3>${step.title}</h3>
      <span class="live"></span>`;

    if (page.kind === 'goal') {
      bodyEl.innerHTML = `
        <p class="hold">🧭 Tiens le cube : <strong>${step.hold}</strong></p>
        <p class="goal">🎯 ${step.goal}</p>`;
    } else if (page.kind === 'explain') {
      bodyEl.innerHTML = `
        <p class="explain">${page.text}</p>
        ${page.isLast ? `<p class="tip">💡 ${step.tip}</p>` : ''}`;
    } else {
      const c = page.c;
      bodyEl.innerHTML = `
        <p class="case-label muted small">Cas d'entraînement ${page.caseIndex + 1} / ${page.caseCount}</p>
        <div class="case-card">
          <h5>${c.name}</h5>
          <p>${c.description}</p>
          <code class="alg">${c.alg}</code>
          <div class="case-actions">
            <button type="button" class="btn primary" data-act="load">Charger ce cas</button>
            <button type="button" class="btn" data-act="mine" title="Applique la formule au cube tel qu'il est">Jouer sur mon cube</button>
          </div>
        </div>`;
      const moves = parseAlgorithm(c.alg);
      const title = `${step.title} · ${c.name}`;
      bodyEl.querySelector('[data-act="load"]').addEventListener('click', () => {
        const setup = [...parseAlgorithm(step.pre), ...invertAlgorithm(moves)];
        app.loadAlgorithm(moves, title, { setup });
      });
      bodyEl.querySelector('[data-act="mine"]').addEventListener('click', () => {
        app.loadAlgorithm(moves, title);
      });
    }

    labelEl.textContent = `Étape ${page.step + 1} · page ${pageInStep} / ${stepPages.length}`;
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === pages.length - 1;
    // Le bouton « Suivant » annonce le passage à l'étape suivante
    const next = pages[current + 1];
    nextBtn.textContent = next && next.step !== page.step ? 'Étape suivante ›' : 'Suivant ›';

    renderProgress();
  }

  function goTo(index) {
    current = Math.max(0, Math.min(pages.length - 1, index));
    renderPage();
  }

  prevBtn.addEventListener('click', () => goTo(current - 1));
  nextBtn.addEventListener('click', () => goTo(current + 1));

  goTo(0);
  return app.view.onChange(renderProgress);
}
