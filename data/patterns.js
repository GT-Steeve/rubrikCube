/**
 * patterns.js
 * Bibliothèque de figures. Chaque figure se réalise à partir d'un cube résolu.
 * Tous les algorithmes ont été vérifiés sur le modèle du cube.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const PATTERNS = [
  {
    id: 'damier',
    name: 'Damier',
    goal: 'Un damier sur chaque face',
    difficulty: 1,
    alg: 'M2 E2 S2',
    description: "Chaque face devient un échiquier de deux couleurs opposées. Idéal pour découvrir les tranches du milieu (M, E, S).",
  },
  {
    id: 'points',
    name: 'Six points',
    goal: 'Un point de couleur au centre de chaque face',
    difficulty: 1,
    alg: "U D' R L' F B' U D'",
    description: "Chaque face prend une seule couleur, sauf son centre : on dirait un dé avec un point au milieu.",
  },
  {
    id: 'fleur',
    name: 'Fleur',
    goal: 'Une fleur sur chaque face',
    difficulty: 2,
    alg: "U F B' L2 U2 L2 F' B U2 L2 U",
    description: "Le centre et ses 4 pétales (les arêtes) forment une fleur, entourée de coins de la couleur opposée.",
  },
  {
    id: 'croix',
    name: 'Croix',
    goal: 'Une croix sur chaque face',
    difficulty: 2,
    alg: "R2 L' D F2 R' D' R' L U' D R D B2 R' U D2",
    description: "Une croix sur chaque face, avec des coins d'une couleur voisine.",
  },
  {
    id: 'cube-dans-cube',
    name: 'Cube dans le cube',
    goal: 'Un petit cube dans un coin du grand',
    difficulty: 3,
    alg: "F L F U' R U F2 L2 U' L' B D' B' L2 U",
    description: "Un petit cube 2×2×2 semble encastré dans un coin du grand cube.",
  },
  {
    id: 'superflip',
    name: 'Superflip',
    goal: 'Retourner toutes les arêtes sur place',
    difficulty: 3,
    alg: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2",
    description: "Toutes les arêtes sont retournées sur place. Célèbre : c'est l'une des positions les plus éloignées de la solution (20 mouvements).",
  },
];

Object.assign(RC, { PATTERNS });
})();
