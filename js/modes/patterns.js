/**
 * patterns.js — Mode « Figures » : réaliser des motifs (damier, fleur...).
 */
import { PATTERNS } from '../../data/patterns.js';
import { parseAlgorithm } from '../notation.js';

export function mountPatterns(panel, app) {
  panel.innerHTML = `
    <header class="panel-head">
      <h2>Figures</h2>
      <p class="muted">Chaque figure part d'un cube résolu. Choisis-en une, puis suis les
      mouvements un par un sur le cube… et sur ton vrai cube !</p>
    </header>
    <div class="pattern-list"></div>
    <p class="tip">💡 Pour défaire une figure, utilise « ⏮ Début » dans le lecteur : la formule est jouée à l'envers.</p>
  `;

  const list = panel.querySelector('.pattern-list');
  for (const p of PATTERNS) {
    const card = document.createElement('div');
    card.className = 'case-card pattern-card';
    card.innerHTML = `
      <div class="pattern-head">
        <h5>${p.name}</h5>
        <span class="stars" title="Difficulté ${p.difficulty}/3">${'★'.repeat(p.difficulty)}${'☆'.repeat(3 - p.difficulty)}</span>
      </div>
      <p>${p.description}</p>
      <code class="alg">${p.alg}</code>
      <div class="case-actions">
        <button type="button" class="btn primary" data-act="steps">Réaliser pas à pas</button>
        <button type="button" class="btn" data-act="preview">Voir le résultat</button>
      </div>`;
    const moves = parseAlgorithm(p.alg);
    card.querySelector('[data-act="steps"]').addEventListener('click', () => {
      app.loadAlgorithm(moves, `Figure · ${p.name}`, { reset: true });
    });
    card.querySelector('[data-act="preview"]').addEventListener('click', async () => {
      await app.loadAlgorithm(moves, `Figure · ${p.name}`, { reset: true });
      app.player.finish();
    });
    list.appendChild(card);
  }

  return app.player.onFinish((player) => {
    if (player.title.startsWith('Figure · ')) app.toast(`✨ ${player.title.slice(9)} réalisée !`);
  });
}
