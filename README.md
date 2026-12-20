<p align="center">
  <img src="assets/icon.svg" alt="" width="96" height="96">
</p>

<h1 align="center">rubrikCube</h1>

<p align="center">
  <strong>Version v0.03.2</strong> · HTML / CSS / JS · Licence MIT
</p>

Application web pour **apprendre à résoudre un Rubik's Cube 3×3** avec la méthode débutant et **réaliser des figures** (fleur, damier…), sur un **cube virtuel en 3D**, sans jamais quitter le cube des yeux.

> **V1** : HTML, CSS et JavaScript natifs uniquement, sans framework, sans bibliothèque et sans build.
> **V2** : passage du rendu 3D à [three.js](https://threejs.org/).

---

## 🎯 Objectifs

- Manipuler un cube 3D virtuel : rotation de la vue et mouvements des faces, à la souris ou au doigt.
- Apprendre la **méthode débutant** (couche par couche) avec une aide qui montre chaque mouvement sur le cube.
- Reproduire des **figures** (patterns) en suivant les mouvements un par un.
- Comprendre la **notation** officielle (R, U, F, L, D, B, ', 2…).

---

## ✨ Fonctionnalités

### 1. Cube virtuel 3D
- Rendu en **CSS 3D** (`perspective`, `transform-style: preserve-3d`, `matrix3d`).
- **Mélangé au démarrage** : prêt à être résolu.
- **Glisser un sticker** (souris ou doigt) : la face tourne dans le sens du geste.
- **Glisser le fond** : la vue tourne librement autour du cube, sans limite.
- **Deux doigts** (mobile), n'importe où : glisser pour tourner la vue, **pincer** pour zoomer, **tourner les doigts** pour faire pivoter le cube.
- Boutons **🎯 Recentrer** et **🔀 Mélanger**, curseurs de **zoom** et de **vitesse**.
- Le cube s'adapte à la place disponible (téléphone, ordinateur).
- Raccourcis clavier en bonus sur ordinateur.

### 2. Mode « Apprendre »
La méthode débutant en 7 étapes :

| # | Étape | Objectif |
|---|-------|----------|
| 1 | Croix blanche | Former une croix blanche, arêtes alignées avec les centres voisins |
| 2 | Coins blancs | Compléter la face blanche et la première couronne |
| 3 | Deuxième couronne | Placer les 4 arêtes du milieu |
| 4 | Croix jaune | Former une croix jaune sur la face opposée au blanc |
| 5 | Face jaune | Rendre toute la face jaune |
| 6 | Coins jaunes | Mettre les 4 coins jaunes à leur place |
| 7 | Arêtes jaunes | Placer les dernières arêtes : cube résolu 🎉 |

Chaque étape tient sur un seul écran, à côté du cube : son **titre**, « **Étape X / 7** », un **objectif** court et trois boutons. En arrivant dans Apprendre, le cube est **mélangé** (sauf s'il vient d'être scanné). Dès qu'une étape est réussie sur le cube, un encart animé **« ✔ Étape X réussie ! »** s'affiche, puis l'étape suivante glisse à sa place. Apprendre s'ouvre sur la première étape pas encore faite. Certaines étapes ont une **astuce dépliable** avec la formule à retenir (étape 2 : `R' D' R D`, à répéter jusqu'à ce que le coin soit bien placé), et un bouton pour la jouer une fois. Un nouveau mélange ramène à l'étape 1.

| Bouton | Effet |
|--------|-------|
| **Pas à pas** | Surligne la couche à tourner et pose des **flèches** sur ses stickers (↻ / ↺ au centre de la face). On fait le mouvement soi-même sur le cube 3D, ou avec les boutons **‹ Revenir** (défait le dernier mouvement) et **Suivant ›** (fait le mouvement indiqué). **✕ Arrêter** quitte le pas à pas. En cas d'erreur, la solution est recalculée depuis le nouvel état. |
| **Aperçu** | Ouvre une fenêtre avec le **patron du cube attendu** à la fin de l'étape : les cases de l'étape sont mises en avant, celles des étapes précédentes atténuées. |
| **Démo** | Le cube fait l'étape tout seul, avec les flèches avant chaque mouvement. **⏸ Pause / ▶ Reprendre** et **✕ Arrêter** pour l'interrompre. À la fin, une **barre de minuteur de 10 s** se vide et le cube revient au début de l'étape. Une démo **ne valide pas** l'étape. |

Ces boutons s'appuient sur `js/solver.js`, qui résout chaque étape **depuis n'importe quel mélange** : recherche des coups les plus courts pour la croix, puis les règles de la méthode débutant. Testé sur 300 mélanges aléatoires : 300 réussites, moins de 25 ms par résolution complète.

### 3. Mode « Figures »
Une bibliothèque de figures, présentée **comme le mode Apprendre** : une figure par page (nom, difficulté, objectif court, formule). Les flèches **‹ Figure X / 6 ›** à côté du titre passent d'une figure à l'autre, dans n'importe quel ordre. Chaque figure part d'un **cube résolu** (changer de figure remet le cube résolu). Dès qu'une figure est réalisée sur le cube, un encart animé **« ✔ … : réussie ! »** s'affiche puis la figure suivante glisse à sa place.

| Bouton | Effet |
|--------|-------|
| **Pas à pas** | Des **flèches** montrent chaque mouvement de la formule. On le fait soi-même, ou avec **‹ Revenir** / **Suivant ›**. En cas d'erreur, il suffit de défaire le mauvais mouvement. |
| **Aperçu** | Ouvre une fenêtre avec le **patron du cube** une fois la figure faite. |
| **Démo** | Le cube fait la figure tout seul, flèches à l'appui (**⏸ Pause / ▶ Reprendre**, **✕ Arrêter**), puis laisse **10 s** pour admirer le résultat avant de revenir au cube résolu. Ne valide pas la figure. |

| Figure | Algorithme | Difficulté |

|--------|-----------|------------|
| Damier | `M2 E2 S2` | ⭐ |
| Six points | `U D' R L' F B' U D'` | ⭐ |
| Fleur | `U F B' L2 U2 L2 F' B U2 L2 U` | ⭐⭐ |
| Croix | `R2 L' D F2 R' D' R' L U' D R D B2 R' U D2` | ⭐⭐ |
| Cube dans le cube | `F L F U' R U F2 L2 U' L' B D' B' L2 U` | ⭐⭐⭐ |
| Superflip | `U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2` | ⭐⭐⭐ |

> Tous ces algorithmes ont été vérifiés sur le modèle du cube (`js/cube-model.js`).

### 4. Mode « Scanner »
Résoudre **son vrai cube** à partir de photos :
1. **« Ton Rubik's Cube ressemble-t-il à ceci ? »** : un patron debout où seuls les **centres** sont colorés, aux couleurs habituelles (centres opposés : blanc ↔ jaune, bleu ↔ vert, rouge ↔ orange).
   - **Oui** → **2 photos en vue isométrique** (un coin vers l'objectif, 3 faces par photo) : blanc en haut / vert à gauche / rouge à droite, puis jaune en haut / orange à gauche / bleu à droite.
   - **Non** → 6 photos, une par face.
2. Pour chaque scan, trois écrans de la hauteur de l'écran, le bouton principal toujours au même endroit :
   - **explication** : un dessin du cube (seuls les centres en couleur) à reproduire, puis **📷 Prendre la photo** ;
   - **prise de photos** : la caméra affiche une **silhouette du cube** (hexagone isométrique, ou carré pour une face) ; on aligne son cube dessus, puis **📸 Capturer** ;
   - **vérification** : la photo (exactement le carré vu dans la caméra) avec la grille qui **se cale toute seule** sur le cube. Si besoin, on corrige avec 7 poignées (le coin le plus proche en bleu). **✔ Valider** passe au scan suivant, **↻ Recommencer** reprend la photo.

   La caméra n'est demandée qu'une fois : elle reste allumée (pastille « Caméra active ») jusqu'à la fin du dernier scan.
3. Une fois tous les scans validés, l'étape **Couleurs détectées** affiche le patron debout. Pour corriger, on touche la case (elle s'encadre) puis la bonne couleur (la case s'anime). S'il reste des problèmes, le titre devient **Anomalies détectées** et l'encadré **Messages d'erreur** les liste avec leur nombre.
4. L'état est **vérifié** (9 cases par couleur, pièces existantes, coins tournés, arêtes retournées, parité), puis chargé sur le cube 3D.
5. Un encart animé **« ✔ Cube chargé ! »** annonce le nombre de mouvements, puis la fiche **Cube chargé** propose, comme dans Apprendre : **Pas à pas** (ouvre Apprendre avec le guidage lancé, à la première étape pas encore faite) et **Solution** (toute la solution dans le lecteur, la fiche du Scanner s'efface pour lui laisser la place ; **‹ Retour** dans le lecteur la fait revenir). Si des étapes sont déjà faites sur le cube scanné, la fiche l'indique.

La caméra demande une page en `https://` (GitHub Pages) ou `http://localhost`.

### 5. Page « À propos »
Le but du projet, son fonctionnement, la technique utilisée et la **version**, la licence et le lien GitHub (il n'y a plus de pied de page). Le cube n'y est pas affiché : le texte prend toute la largeur.

### 6. Interface
- Thème **clair / sombre** (☀️ / 🌙), mémorisé d'une visite à l'autre.
- **Menu hamburger** sur mobile.
- Icône d'onglet, logo, et **aperçu de partage** (WhatsApp, Discord…) via Open Graph.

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
| `x`, `y`, `z` | Cube entier | comme R, U, F |
| `X2` | N'importe laquelle | demi-tour (180°) |

Le sens horaire se lit **en regardant la face en question**.

### Raccourcis clavier
- `R L U D F B M E S X Y Z` : quart de tour horaire, **Maj** + lettre : antihoraire.
- `Ctrl + Z` : annuler le dernier mouvement fait à la main.

---

## 🗂️ Structure du projet

```
rubrikCube/
├── index.html            # Page principale (+ balises Open Graph pour le partage)
├── README.md
├── LICENSE               # Licence MIT
├── .gitignore
├── patchNote.txt         # Notes de version
├── assets/
│   ├── icon.svg          # Icône d'onglet et logo
│   ├── apple-touch-icon.png  # Icône sur l'écran d'accueil du téléphone
│   └── og-image.png      # Aperçu lors d'un partage (WhatsApp, Discord…)
├── css/
│   ├── style.css         # Mise en page, panneaux, boutons, thèmes
│   └── cube.css          # Rendu 3D du cube, flèches, transitions
├── js/
│   ├── main.js           # Point d'entrée : cube, menus, thème, modes
│   ├── version.js        # Numéro de version (affiché dans l'appli)
│   ├── cube-model.js     # État logique du cube, mouvements, vérifications d'étapes
│   ├── cube-view.js      # Rendu CSS 3D, animations, flèches, transitions
│   ├── controls.js       # Souris, tactile (1 et 2 doigts), clavier
│   ├── notation.js       # Notation ("R U R' U'" ↔ liste de mouvements)
│   ├── solver.js         # Résolution de chaque étape depuis n'importe quel état
│   ├── guide.js          # Bouton « Pas à pas » : flèches, attend le bon mouvement (étapes et figures)
│   ├── player.js         # Lecteur pas à pas (solution complète du mode Scanner)
│   ├── scan.js           # Scanner : lecture des photos, couleurs, vérification de l'état
│   └── modes/
│       ├── learn.js      # Mode Apprendre
│       ├── patterns.js   # Mode Figures
│       ├── scan.js       # Mode Scanner (photos → cube 3D → résolution)
│       └── about.js      # Page À propos
└── data/
    ├── steps.js          # Les 7 étapes : titre, objectif, vérification sur le cube
    └── patterns.js       # Bibliothèque de figures
```

### Principe d'architecture
Le **modèle** (`cube-model.js`) est **séparé** de la **vue** (`cube-view.js`) :

- le modèle ne connaît que l'état du cube et les mouvements, en JS pur et testable ;
- la vue lit le modèle et l'affiche.

Ainsi, en V2, **seule la vue sera remplacée** par une version three.js. Le modèle, la notation, le solveur et les modes restent tels quels.

---

## 🚀 Lancer le projet

Aucune installation ni serveur : il suffit d'**ouvrir `index.html`** dans un navigateur (double-clic).
Les scripts sont des scripts classiques (pas de modules ES) : chaque fichier publie ce qu'il partage dans `window.RC`, et `index.html` les charge dans l'ordre des dépendances. Un nouveau fichier JS doit donc y être ajouté au bon endroit.

Un serveur local (Live Server, `python -m http.server 8000`) marche aussi.

On peut ouvrir directement une page avec `#learn`, `#patterns` ou `#about` à la fin de l'adresse.

**En ligne** : avec GitHub Pages (*Settings → Pages → Deploy from a branch → main / (root)*), le site est accessible à l'adresse <https://gt-steeve.github.io/rubrikCube/>. C'est aussi cette adresse qu'utilise l'aperçu de partage.

---

## 🏷️ Versions

| Version | Contenu |
|---------|---------|
| **v0.03.2** | Lecteur de la solution du Scanner : bouton **‹ Retour** (arrête la lecture, remet le cube scanné et la fiche **Cube chargé**). Bouton **Modifier** retiré de cette fiche. Étape 2 d'Apprendre : la **formule des coins `R' D' R D`** (version « blanc en haut » du sexy move) expliquée dans une astuce dépliable, avec un bouton pour la jouer une fois. |
| **v0.03.1** | Scanner : la fiche **Cube chargé** indique les étapes déjà faites et Apprendre commence à l'étape d'après. Avec **Solution**, la fiche du Scanner s'efface : seuls le cube et le lecteur restent. **Pied de page retiré** (version, licence et GitHub sont dans À propos). |
| **v0.03.0** | **Interface d'Apprendre partout** : Figures avec flèches **‹ Figure X / 6 ›**, objectifs courts, boutons **Pas à pas** (‹ Revenir / Suivant ›), **Aperçu** (patron de la figure) et **Démo** (Pause / Reprendre, Arrêter). Écran final du Scanner **Cube chargé** avec **Pas à pas / Solution / Modifier**. **Animation de réussite** (encart « ✔ … réussie ! » puis glissement vers la suite) dans Apprendre, Figures et au chargement du cube scanné. Apprendre s'ouvre sur la première étape non faite. Plus de toast « Cube résolu » quand l'appli remet elle-même le cube résolu. |
| **v0.02.0** | **Apprendre revu** : cube mélangé en arrivant, objectifs courts sans cadre, pastilles et « Précédent / Suivant » retirés au profit de « Étape X / 7 » et du **passage automatique** à l'étape suivante. Boutons **Pas à pas** (avec ‹ Revenir / Suivant › qui font le mouvement), **Aperçu** (patron attendu en fin d'étape) et **Démo** (Pause / Reprendre, Arrêter). Scanner : contenu centré sur l'étape Couleurs détectées. |
| **v0.01.2** | **Détection des couleurs** : étape **Couleurs détectées** (patron debout, correction « case puis couleur » avec case encadrée et animation), titre **Anomalies détectées** et encadré **Messages d'erreur** avec le nombre d'erreurs. Caméra gardée allumée pendant tous les scans (une seule autorisation), pastille « Caméra active ». Patron debout aussi sur la question de départ. |
| **v0.01.1** | **Prise de photos du Scanner terminée** : chaque étape (explication, prise de photos, vérification, couleurs lues) occupe la hauteur de l'écran, boutons **📷 Prendre la photo → 📸 Capturer → ✔ Valider** au même endroit, caméra et photo de même taille (la photo garde le carré vu dans la caméra), dessin d'exemple neutre avec les centres en couleur, **↻ Recommencer** pour refaire la photo, passage au scan suivant seulement après validation. Bouton Importer retiré. |
| **v0.01.0** | **Scanner** en premier dans le menu. Écran de départ simplifié : titre « Scanner un Rubik's Cube » visible sur mobile, patron puis question, boutons **Oui / Non** côte à côte ; sur mobile, l'écran occupe toute la hauteur et le patron est **debout**. Le projet s'ouvre **par double-clic** sur `index.html` (scripts classiques au lieu des modules ES, plus besoin de serveur local). |
| **v0.00.4** | Nouvel onglet **Scanner** : on photographie un vrai cube pour le résoudre. Si les centres sont dans la disposition habituelle (blanc/jaune, bleu/vert, rouge/orange), **2 photos isométriques** suffisent, sinon une photo par face. Caméra mobile avec **silhouette** du cube, grille en perspective qui se cale toute seule (7 poignées pour ajuster), correction des cases sur le patron, vérification que le cube est possible, puis résolution étape par étape avec les outils d'Apprendre. |
| **v0.00.3** | Mode **Figures** aux couleurs d'Apprendre : une figure par page, pastilles, **Aide** (flèches, mauvais mouvement à défaire), **Démonstration** (minuteur de 10 s) et **Revenir** (cube résolu), badge « Réalisée » en direct. Le cube n'est plus affiché sur la page **À propos**. |
| **v0.00.2** | Une étape = un objectif + **Aide** (flèches sur le cube), **Démonstration** (avec minuteur, ne valide pas l'étape) et **Revenir** (retour exact au début de l'étape). Solveur de la méthode débutant. Étapes à débloquer dans l'ordre. Rotation libre de la vue, gestes à **deux doigts** (vue, pincement, torsion). Icône, logo, aperçu de partage Open Graph. Page **À propos**, version dans le pied de page. Licence MIT et `.gitignore`. |
| **v0.00.1** | Fondation : cube 3D en CSS, mouvements à la souris et au doigt, mode Apprendre, mode Figures, thème clair / sombre, menu mobile. |

Pour publier une nouvelle version : mettre à jour `js/version.js`, ce tableau et `patchNote.txt`.

---

## 🛣️ Feuille de route

### V1 : HTML / CSS / JS
- [x] Modèle logique du cube + mouvements
- [x] Rendu CSS 3D, rotation libre de la vue, zoom
- [x] Gestes souris et tactile (1 et 2 doigts)
- [x] Mode Apprendre : Pas à pas, Aperçu, Démo
- [x] Solveur de la méthode débutant
- [x] Mode Figures : Pas à pas, Aperçu, Démo
- [x] Mode Scanner : résoudre un vrai cube à partir de photos
- [x] Interface responsive, thème clair / sombre
- [x] Icône, logo, aperçu de partage
- [x] Page À propos et version

### V2 : three.js
- [ ] Remplacer `cube-view.js` par un rendu three.js (WebGL)
- [ ] Éclairage, ombres, cubies arrondis
- [ ] Saisie d'un cube réel (couleurs) pour obtenir sa solution
- [ ] Chronomètre et statistiques

---

## 🛠️ Technologies

| Version | Technos |
|---------|---------|
| V1 | HTML5, CSS3 (transforms 3D), JavaScript ES6+ (scripts classiques, sans build) |
| V2 | + three.js |

---

## 📄 Licence

Projet personnel d'apprentissage, distribué sous licence [MIT](LICENSE) : libre de l'utiliser, le modifier et le partager, en gardant la mention de copyright.
