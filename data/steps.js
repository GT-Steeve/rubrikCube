/**
 * steps.js
 * Les 7 étapes de la méthode débutant (couche par couche) et leur objectif.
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
    goal: "Former une croix blanche sur une face, chaque arête étant alignée avec le centre de la face voisine.",
  },
  {
    id: 'coins-blancs',
    title: 'Les coins blancs',
    goal: 'Compléter la face blanche ET la première couronne (les bandes de couleur autour).',
  },
  {
    id: 'deuxieme-couronne',
    title: 'La deuxième couronne',
    goal: 'Placer les 4 arêtes de la couronne du milieu.',
  },
  {
    id: 'croix-jaune',
    title: 'La croix jaune',
    goal: 'Former une croix jaune sur la face opposée au blanc (les côtés ne comptent pas encore).',
  },
  {
    id: 'face-jaune',
    title: 'La face jaune',
    goal: 'Rendre toute la face jaune.',
  },
  {
    id: 'coins-jaunes',
    title: 'Placer les coins jaunes',
    goal: 'Mettre les 4 coins jaunes à leur bonne position.',
  },
  {
    id: 'aretes-jaunes',
    title: 'Placer les arêtes jaunes',
    goal: 'Placer les dernières arêtes : le cube est terminé !',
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
