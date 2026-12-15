/**
 * steps.js
 * Les 7 étapes de la méthode débutant (couche par couche) et leur objectif (court).
 * Le résultat attendu de chaque étape est montré par le bouton « Aperçu » (mode Apprendre).
 * La résolution de chaque étape (Aide, Démonstration) est dans js/solver.js.
 *
 * Couleurs : U = blanc, D = jaune, F = vert, B = bleu, R = rouge, L = orange.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const STEPS = [
  {
    id: 'croix',
    title: 'La croix blanche',
    goal: 'Former une croix blanche',
  },
  {
    id: 'coins-blancs',
    title: 'Les coins blancs',
    goal: 'Compléter la face blanche',
  },
  {
    id: 'deuxieme-couronne',
    title: 'La deuxième couronne',
    goal: 'Placer les arêtes du milieu',
  },
  {
    id: 'croix-jaune',
    title: 'La croix jaune',
    goal: 'Former une croix jaune',
  },
  {
    id: 'face-jaune',
    title: 'La face jaune',
    goal: 'Rendre la face jaune',
  },
  {
    id: 'coins-jaunes',
    title: 'Placer les coins jaunes',
    goal: 'Placer les coins jaunes',
  },
  {
    id: 'aretes-jaunes',
    title: 'Placer les arêtes jaunes',
    goal: 'Placer les arêtes jaunes',
  },
];

/** Vérification cumulative : l'étape i n'est validée que si les précédentes le sont aussi. */
const STEP_CHECKS = [
  (m) => m.isCrossDone('U'),
  (m) => m.isLayerDone('U'),
  (m) => m.isTwoLayersDone('U'),
  (m) => m.isTopCrossOriented('D'),
  (m) => m.isFaceDone('D'),
  (m) => m.areCornersPermuted('D'),
  (m) => m.isSolved(),
];

function stepStatuses(model) {
  const result = [];
  let previous = true;
  for (const check of STEP_CHECKS) {
    previous = previous && check(model);
    result.push(previous);
  }
  return result;
}

Object.assign(RC, { STEPS, STEP_CHECKS, stepStatuses });
})();
