/**
 * steps.js
 * Les 7 étapes de la méthode débutant (couche par couche) et leur objectif (court).
 * Le résultat attendu de chaque étape est montré par le bouton « Aperçu » (mode Apprendre).
 * `tip` (facultatif) : une formule à retenir pour l'étape, expliquée pas à pas.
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
    tip: {
      name: 'La formule des coins',
      alg: "R' D' R D",
      // Espaces insécables dans la formule : elle ne se coupe pas en fin de ligne
      intro: 'La version « blanc en haut » du célèbre sexy move (R\u00a0U\u00a0R\'\u00a0U\').',
      steps: [
        'Garde la face blanche en haut.',
        'Tourne la face du bas (D) pour amener le coin blanc juste sous sa place, devant à droite.',
        'Répète la formule jusqu\'à ce que le coin soit bien placé (6 fois au plus).',
        'Passe au coin suivant, sans t\'inquiéter du bas qui se mélange.',
      ],
    },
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
