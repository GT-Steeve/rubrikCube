# 🧊 rubrikCube

Application web pour **apprendre à résoudre un Rubik's Cube 3×3** et **réaliser des figures** (fleur, damier…), guidée **étape par étape** sur un **cube virtuel en 3D**.

> **V1** : HTML, CSS et JavaScript natifs uniquement, sans framework, sans bibliothèque et sans build.
> **V2** : passage du rendu 3D à [three.js](https://threejs.org/).

---

## 🎯 Objectifs

- Manipuler un cube 3D virtuel : rotation de la vue et mouvements des faces.
- Apprendre la **méthode débutant** (couche par couche) avec un guide pas à pas.
- Reproduire des **figures** (patterns) en suivant les mouvements un par un.
- Comprendre la **notation** officielle (R, U, F, L, D, B, ', 2…).

---

## ✨ Fonctionnalités (V1)

### 1. Cube virtuel 3D
- Rendu en **CSS 3D** (`perspective`, `transform-style: preserve-3d`, `rotate3d`).
- 26 cubies visibles avec leurs stickers colorés.
- **Glisser un sticker** (souris ou doigt) : la face tourne dans le sens du geste.
- **Glisser le fond** : la vue tourne autour du cube.
- Curseurs de **zoom** et de **vitesse** d'animation.
- Animation des mouvements de faces.
- Raccourcis clavier en bonus sur ordinateur.

### 2. Mode « Apprendre » : résolution guidée
Le guide suit la méthode débutant en 7 étapes :

| # | Étape | Objectif |
|---|-------|----------|
| 1 | Croix blanche | Former une croix sur la face blanche, arêtes alignées avec les centres |
| 2 | Coins blancs | Compléter la première couronne |
| 3 | Deuxième couronne | Placer les 4 arêtes du milieu |
| 4 | Croix jaune | Orienter les arêtes de la face jaune |
| 5 | Face jaune | Orienter les coins jaunes |
| 6 | Coins jaunes | Permuter les coins |
| 7 | Arêtes jaunes | Permuter les arêtes : cube résolu 🎉 |

Le guide est découpé en **petites pages** (objectif, explications, puis un cas d'entraînement par page) avec une pagination « Précédent / Suivant » et 7 pastilles pour sauter d'une étape à l'autre. Tout tient à l'écran à côté du cube, même sur téléphone : pas besoin de défiler, on garde le cube sous les yeux.

Pour chaque étape, l'application affiche :
- une explication courte et le but visé ;
- l'algorithme à appliquer, avec le mouvement en cours surligné ;
- des contrôles **⏮ Précédent / ▶ Lecture / ⏸ Pause / ⏭ Suivant** ;
- une vitesse d'animation réglable.

### 3. Mode « Figures »
Une bibliothèque de figures. Chaque figure part d'un cube résolu et se joue mouvement par mouvement :

| Figure | Algorithme | Difficulté |
|--------|-----------|------------|
| Damier | `M2 E2 S2` | ⭐ |
| Six points | `U D' R L' F B' U D'` | ⭐ |
| Fleur | `U F B' L2 U2 L2 F' B U2 L2 U` | ⭐⭐ |
| Croix | `R2 L' D F2 R' D' R' L U' D R D B2 R' U D2` | ⭐⭐ |
| Cube dans le cube | `F L F U' R U F2 L2 U' L' B D' B' L2 U` | ⭐⭐⭐ |
| Superflip | `U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2` | ⭐⭐⭐ |

> Tous ces algorithmes ont été vérifiés sur le modèle du cube (`js/cube-model.js`).
> Les cas d'entraînement du mode Apprendre aussi : chaque cas est construit en appliquant l'**inverse** de sa formule à un cube résolu, ce qui garantit que la formule le résout.

### 4. Outils communs
- Bouton « Mélanger » sous le cube (20 mouvements aléatoires), accessible dans les deux modes.
- `Ctrl + Z` annule le dernier mouvement fait à la main.

---

## 🔤 Notation

| Mouvement | Face | Sens |
|-----------|------|------|
| `R` / `R'` | Droite (Right) | horaire / antihoraire |
| `L` / `L'` | Gauche (Left) | horaire / antihoraire |
| `U` / `U'` | Haut (Up) | horaire / antihoraire |
| `D` / `D'` | Bas (Down) | horaire / antihoraire |
| `F` / `F'` | Avant (Front) | horaire / antihoraire |
| `B` / `B'` | Arrière (Back) | horaire / antihoraire |
| `M`, `E`, `S` | Tranches du milieu | comme L, D, F |
| `X2` | N'importe laquelle | demi-tour (180°) |

Le sens horaire se lit **en regardant la face en question**.

### Raccourcis clavier
`R L U D F B M E S X Y Z` pour un quart de tour horaire, et **Maj** + lettre pour le sens antihoraire.
`Espace` lance ou met en pause la lecture, `←` / `→` passent au mouvement précédent ou suivant, `Ctrl + Z` annule le dernier mouvement manuel.

---

## 🗂️ Structure du projet

```
rubrikCube/
├── index.html            # Page principale
├── README.md
├── css/
│   ├── style.css         # Mise en page, panneaux, boutons
│   └── cube.css          # Rendu 3D du cube (CSS 3D)
├── js/
│   ├── main.js           # Point d'entrée, initialisation
│   ├── cube-model.js     # État logique du cube (54 stickers), application des mouvements
│   ├── cube-view.js      # Rendu DOM/CSS 3D et animations
│   ├── controls.js       # Souris, tactile, clavier
│   ├── notation.js       # Analyse des algorithmes ("R U R' U'" → liste de mouvements)
│   ├── player.js         # Lecture pas à pas (play/pause/next/prev)
│   └── modes/
│       ├── learn.js      # Mode Apprendre
│       └── patterns.js   # Mode Figures
└── data/
    ├── steps.js          # Étapes de la méthode débutant (textes + algos)
    └── patterns.js       # Bibliothèque de figures
```

### Principe d'architecture
Le **modèle** (`cube-model.js`) est **séparé** de la **vue** (`cube-view.js`) :

- le modèle ne connaît que l'état du cube et les mouvements, en JS pur et testable ;
- la vue lit le modèle et l'affiche.

Ainsi, en V2, **seule la vue sera remplacée** par une version three.js. Le modèle, la notation, le player et les modes restent tels quels.

---

## 🚀 Lancer le projet

Aucune installation n'est nécessaire, mais le projet utilise des **modules ES** (`import` / `export`).
Les navigateurs les bloquent quand `index.html` est ouvert directement (`file://`). Il faut donc un petit serveur local :

- extension VS Code **Live Server** : clic droit sur `index.html` → *Open with Live Server* ;
- ou, dans le dossier du projet : `python -m http.server 8000`, puis ouvrir <http://localhost:8000>.

On peut ouvrir directement un mode avec `#learn` ou `#patterns` à la fin de l'adresse.

---

## 🛣️ Feuille de route

### V1 : HTML / CSS / JS
- [x] Modèle logique du cube + mouvements de base
- [x] Rendu CSS 3D + rotation de la vue
- [x] Animation des faces
- [x] Parseur de notation
- [x] Player pas à pas
- [x] Mélange et annulation (Ctrl + Z)
- [x] Zoom réglable
- [x] Mode Figures (damier, fleur…)
- [x] Mode Apprendre (7 étapes)
- [x] Interface responsive (mobile)
- [x] Tourner une face en la faisant glisser (souris et tactile)

### V2 : three.js
- [ ] Remplacer `cube-view.js` par un rendu three.js (WebGL)
- [ ] Éclairage, ombres, cubies arrondis
- [ ] Caméra orbitale (OrbitControls)
- [ ] Saisie d'un cube réel (couleurs) pour obtenir sa solution
- [ ] Chronomètre et statistiques

---

## 🛠️ Technologies

| Version | Technos |
|---------|---------|
| V1 | HTML5, CSS3 (transforms 3D), JavaScript ES6+ (modules) |
| V2 | + three.js |

---

## 📄 Licence

Projet personnel d'apprentissage.
