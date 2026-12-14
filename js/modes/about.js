/**
 * about.js — Page « À propos » : le but du projet et sa version.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { VERSION, REPO_URL } = RC;

function mountAbout(panel) {
  panel.innerHTML = `
    <header class="panel-head">
      <h2>À propos</h2>
      <p class="muted">rubrikCube <span class="version-badge">${VERSION}</span></p>
    </header>

    <section class="about">
      <h4>🎯 Le but du projet</h4>
      <p>Apprendre à <strong>résoudre un Rubik's Cube 3×3</strong> avec la méthode débutant,
      couche par couche, en manipulant un <strong>cube virtuel en 3D</strong>… sans jamais
      le quitter des yeux. On peut aussi s'amuser à réaliser des <strong>figures</strong>
      (damier, fleur, superflip…).</p>

      <h4>🧭 Comment ça marche</h4>
      <ul>
        <li><strong>Apprendre</strong> : 7 étapes, chacune avec son objectif. L'<em>Aide</em>
        pose des flèches sur le cube pour chaque mouvement à faire, la <em>Démonstration</em>
        montre l'étape, et <em>Revenir</em> ramène au début de l'étape.</li>
        <li><strong>Figures</strong> : des motifs à reproduire depuis un cube résolu, avec
        la même présentation qu'Apprendre : une figure par page, <em>Aide</em> (flèches),
        <em>Démonstration</em> et <em>Revenir</em> (retour au cube résolu).</li>
        <li><strong>Scanner</strong> : photographie ton vrai cube (2 photos en vue isométrique
        si ses couleurs sont les habituelles, sinon une par face), corrige les couleurs si besoin,
        puis résous-le étape par étape avec l'<em>Aide</em> du mode Apprendre ou d'un coup avec
        le lecteur.</li>
        <li><strong>Gestes</strong> : glisse un sticker pour tourner une face, glisse le fond
        (ou deux doigts) pour tourner la vue, pince pour zoomer.</li>
      </ul>

      <h4>🛠️ Technique</h4>
      <p>HTML, CSS et JavaScript natifs, sans bibliothèque. Le cube est dessiné en CSS 3D ;
      une version 2 passera à <a href="https://threejs.org/" target="_blank" rel="noopener">three.js</a>.</p>

      <h4>📄 Licence et code source</h4>
      <p>Projet personnel d'apprentissage sous licence MIT.
      Le code est sur <a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a>.</p>
    </section>
  `;
}

Object.assign(RC, { mountAbout });
})();
