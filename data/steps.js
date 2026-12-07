/**
 * steps.js
 * Les 7 étapes de la méthode débutant (couche par couche).
 *
 * Pour chaque cas d'entraînement, l'application part d'un cube résolu,
 * applique `pre` (orientation du cube), puis l'INVERSE de `alg`.
 * On obtient exactement la situation que l'algorithme résout.
 *
 * Couleurs : U = blanc, D = jaune, F = vert, B = bleu, R = rouge, L = orange.
 */

export const STEPS = [
  {
    id: 'croix',
    title: 'La croix blanche',
    hold: 'Blanc en haut',
    goal: "Former une croix blanche sur la face du haut, chaque arête étant alignée avec le centre de la face voisine.",
    explanation: [
      "Les centres ne bougent jamais les uns par rapport aux autres : ce sont eux qui donnent la couleur de chaque face. Le centre blanc est en haut, le vert devant.",
      "Une arête est une pièce à 2 couleurs. Il faut amener les 4 arêtes blanches (blanc-vert, blanc-rouge, blanc-bleu, blanc-orange) autour du centre blanc.",
      "Cette étape est intuitive. Pour chaque arête, tourne la face du bas (D) pour l'amener juste sous sa place, puis remonte-la avec l'une des formules ci-dessous.",
    ],
    tip: "Vérifie que la deuxième couleur de l'arête correspond au centre de la face latérale : une croix blanche mal alignée ne compte pas !",
    pre: '',
    cases: [
      {
        name: 'Arête en bas, blanc vers le bas',
        description: "L'arête blanc-vert est en bas devant, sa face blanche regarde vers le sol.",
        alg: 'F2',
      },
      {
        name: "Arête en bas, blanc vers l'avant",
        description: "L'arête blanc-vert est en bas devant, sa face blanche regarde vers toi.",
        alg: "F' U' R U",
      },
      {
        name: 'Arête en haut, mal orientée',
        description: "L'arête blanc-vert est déjà en haut devant, mais le blanc regarde vers toi.",
        alg: "F U' R U",
      },
    ],
  },
  {
    id: 'coins-blancs',
    title: 'Les coins blancs',
    hold: 'Blanc en haut',
    goal: 'Compléter la face blanche ET la première couronne (les bandes de couleur autour).',
    explanation: [
      'Un coin est une pièce à 3 couleurs. Cherche un coin contenant du blanc dans la couche du bas.',
      "Tourne la face du bas (D) pour placer ce coin juste SOUS sa place : en bas, devant à droite, entre les deux centres de ses couleurs.",
      "Répète ensuite R' D' R D jusqu'à ce que le coin soit monté et bien orienté (blanc en haut). Selon l'orientation, il faut 1, 3 ou 5 répétitions.",
      "Si un coin blanc est déjà en haut mais mal placé ou mal tourné, mets-le devant à droite et fais R' D' R D une fois pour le faire descendre.",
    ],
    tip: "Cette petite formule ne casse jamais la croix : tant que tu la répètes, le reste de la face blanche revient à sa place.",
    pre: '',
    cases: [
      {
        name: 'Blanc vers la droite',
        description: 'Le coin est en bas devant à droite, blanc tourné vers la droite.',
        alg: "R' D' R D",
      },
      {
        name: "Blanc vers l'avant",
        description: 'Le coin est en bas devant à droite, blanc tourné vers toi.',
        alg: "R' D' R D R' D' R D R' D' R D R' D' R D R' D' R D",
      },
      {
        name: 'Blanc vers le bas',
        description: 'Le coin est en bas devant à droite, blanc tourné vers le sol.',
        alg: "R' D' R D R' D' R D R' D' R D",
      },
    ],
  },
  {
    id: 'deuxieme-couronne',
    title: 'La deuxième couronne',
    hold: 'Jaune en haut (retourne le cube)',
    goal: 'Placer les 4 arêtes de la couronne du milieu.',
    explanation: [
      'Retourne le cube : la face blanche terminée est maintenant en bas, le jaune en haut.',
      "Cherche une arête SANS jaune dans la couche du haut. Tourne U pour que sa couleur de devant soit alignée avec le centre de même couleur : tu obtiens un « T » à l'envers.",
      "Regarde la couleur du dessus de l'arête : si elle correspond au centre de droite, applique la formule « vers la droite », sinon la formule « vers la gauche ».",
      "Si une arête est coincée au milieu mais mal placée, applique une des formules pour la faire remonter, puis recommence.",
    ],
    tip: "Les deux formules sont symétriques : apprends la première, la seconde est son reflet dans un miroir.",
    pre: 'z2',
    cases: [
      {
        name: 'Arête vers la droite',
        description: "L'arête est en haut devant, sa couleur du dessus correspond au centre de droite.",
        alg: "U R U' R' U' F' U F",
      },
      {
        name: 'Arête vers la gauche',
        description: "L'arête est en haut devant, sa couleur du dessus correspond au centre de gauche.",
        alg: "U' L' U L U F U' F'",
      },
    ],
  },
  {
    id: 'croix-jaune',
    title: 'La croix jaune',
    hold: 'Jaune en haut',
    goal: 'Former une croix jaune sur la face du haut (les côtés ne comptent pas encore).',
    explanation: [
      "Regarde la face jaune sans tenir compte des coins. Tu peux voir un point, un « L », une ligne, ou déjà la croix.",
      "Une seule formule suffit : F R U R' U' F'. Elle fait passer du point au « L », du « L » à la ligne, et de la ligne à la croix.",
      "Tiens la ligne à l'horizontale et le « L » en haut à gauche (vers l'arrière et vers la gauche) avant d'appliquer la formule.",
    ],
    tip: "Pour le « L », la variante F U R U' R' F' donne directement la croix.",
    pre: 'z2',
    cases: [
      {
        name: 'Ligne horizontale',
        description: 'Deux arêtes jaunes opposées, alignées de gauche à droite.',
        alg: "F R U R' U' F'",
      },
      {
        name: 'Forme en « L »',
        description: "Deux arêtes jaunes voisines, placées derrière et à gauche.",
        alg: "F U R U' R' F'",
      },
      {
        name: 'Point',
        description: "Seul le centre est jaune : on enchaîne les deux formules.",
        alg: "F R U R' U' F' U2 F U R U' R' F'",
      },
    ],
  },
  {
    id: 'face-jaune',
    title: 'La face jaune',
    hold: 'Jaune en haut',
    goal: 'Rendre toute la face du haut jaune.',
    explanation: [
      "Compte les coins dont le jaune est sur le dessus.",
      "Un seul coin jaune : place-le devant à gauche et applique le « Sune » : R U R' U R U2 R'.",
      "Aucun coin jaune : tourne U pour que le coin de devant à gauche ait son jaune tourné vers la GAUCHE, puis applique le Sune.",
      "Deux coins jaunes : tourne U pour que le coin de devant à gauche ait son jaune tourné vers TOI, puis applique le Sune.",
      "Recommence jusqu'à ce que la face soit jaune : au plus 3 Sune suffisent.",
    ],
    tip: "Le Sune ne casse pas la croix jaune ni les deux premières couronnes : tu peux le répéter sans risque.",
    pre: 'z2',
    cases: [
      {
        name: 'Sune (un coin jaune)',
        description: "Un seul coin a le jaune sur le dessus, il est devant à gauche.",
        alg: "R U R' U R U2 R'",
      },
      {
        name: 'Anti-Sune',
        description: "Un seul coin jaune (derrière à droite), les autres sont tournés dans l'autre sens. Raccourci : c'est le Sune à l'envers. (Avec la règle, deux Sune marchent aussi.)",
        alg: "R U2 R' U' R U' R'",
      },
    ],
  },
  {
    id: 'coins-jaunes',
    title: 'Placer les coins jaunes',
    hold: 'Jaune en haut',
    goal: 'Mettre les 4 coins jaunes à leur bonne position (même si les côtés ne sont pas finis).',
    explanation: [
      "Regarde les côtés de la couche du haut. Deux coins voisins de la même couleur sur un même côté forment des « phares ».",
      "Tourne U pour placer les phares sur la face ARRIÈRE, puis applique la formule ci-dessous. Si ce n'est pas fini, recommence une seconde fois.",
      "S'il n'y a aucun phare, applique la formule une fois depuis n'importe quelle position : des phares apparaîtront.",
      "Termine en tournant U pour aligner les coins avec les centres de leurs couleurs.",
    ],
    tip: "B désigne la face arrière : B2 = un demi-tour de la face du fond.",
    pre: 'z2',
    cases: [
      {
        name: "Phares à l'arrière",
        description: "Les deux coins du haut de la face arrière ont la même couleur (les phares). Trois coins doivent tourner.",
        alg: "R' F R' B2 R F' R' B2 R2",
      },
    ],
  },
  {
    id: 'aretes-jaunes',
    title: 'Placer les arêtes jaunes',
    hold: 'Jaune en haut',
    goal: 'Terminer le cube !',
    explanation: [
      "Cherche une face dont la bande du haut est complète (coins et arête de la même couleur).",
      "Mets cette face complète à l'arrière. Les trois autres arêtes doivent tourner : dans un sens ou dans l'autre selon le cas.",
      "Si aucune face n'est complète, applique une des formules depuis n'importe quel côté : une face complète apparaîtra.",
    ],
    tip: "Il reste parfois un dernier tour de U à faire pour aligner la couche du haut.",
    pre: 'z2',
    cases: [
      {
        name: 'Rotation dans le sens horaire',
        description: "Face complète à l'arrière ; l'arête de devant doit partir vers la gauche.",
        alg: "R2 U R U R' U' R' U' R' U R'",
      },
      {
        name: 'Rotation dans le sens antihoraire',
        description: "Face complète à l'arrière ; l'arête de devant doit partir vers la droite.",
        alg: "R U' R U R U R U' R' U' R2",
      },
    ],
  },
];

/** Vérification cumulative : l'étape i n'est validée que si les précédentes le sont aussi. */
export const STEP_CHECKS = [
  (m) => m.isCrossDone('U'),
  (m) => m.isLayerDone('U'),
  (m) => m.isTwoLayersDone('U'),
  (m) => m.isTopCrossOriented('D'),
  (m) => m.isFaceDone('D'),
  (m) => m.areCornersPermuted('D'),
  (m) => m.isSolved(),
];

export function stepStatuses(model) {
  const result = [];
  let previous = true;
  for (const check of STEP_CHECKS) {
    previous = previous && check(model);
    result.push(previous);
  }
  return result;
}
