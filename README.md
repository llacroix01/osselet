<p align="center">
  <a href="https://llacroix01.github.io/osselet/"><img src="art/menu/logo-readme.png" alt="Osselet" width="560"></a>
</p>

<p align="center"><em>La nuit, les morts misent leurs os.</em></p>

<h3 align="center"><a href="https://llacroix01.github.io/osselet/">▶ Jouer à Osselet</a></h3>

Osselet est un duel de dés qui se joue dans le navigateur, sur ordinateur ou sur téléphone. Rien à installer.

- **La Nuit du Fossoyeur** : une histoire en quatre nuits, avec ses énigmes, ses choix et trois fins.
- **Trophées** : une collection à compléter, à commencer par les trois fins.
- **Un décor vivant** : les crânes, les bougies, les cercueils et la stèle réagissent quand on les touche.
- **Partie rapide** : contre l'IA (facile, moyen ou difficile), ou à deux sur le même écran.

## La Nuit du Fossoyeur

Une bougie, une table, une chaise qui vous attend. Le Sacristain vous explique les règles. Il en oublie une.

Chaque nuit amène un nouvel adversaire, une règle de plus et quelque chose à garder ou à rendre. Personne ne vous dit où chercher : les énigmes se cachent dans ce qui vous entoure, et le curseur seul trahit ce qui peut se toucher.

Perdre un duel a un prix. La maison reprend ce qui était en jeu cette nuit-là, et votre nom pâlit un peu plus sur la pierre. À la dernière nuit, il n'y a qu'une revanche, et elle se paie.

La partie est sauvegardée à chaque scène, dans votre navigateur. Sur l'écran-titre, **Continuer** reprend là où vous en étiez, et **Recommencer** efface tout (nom, objets, nuits jouées) après confirmation. Seules les fins découvertes et les trophées restent.

## Règles

- Chaque joueur a une grille de 3 colonnes × 3 cases.
- À son tour, on lance un dé et on le pose dans une de ses colonnes non pleines.
- Score d'une colonne : chaque valeur différente rapporte `valeur × n × n`, où `n` est son nombre d'occurrences dans la colonne. Ainsi 4·4·2 = 18 et 4·4·4 = 36.
- Poser un dé détruit tous les dés de même valeur dans la colonne adverse d'en face.
- La partie se termine dès qu'une grille est pleine. Le plus haut total gagne.

## Commandes

| Où | Touches |
|---|---|
| Menus | ↑ ↓ naviguer · ← → modifier une option · Entrée valider · Échap retour |
| En partie | ← → choisir la colonne · Entrée/Espace poser · 1 2 3 poser directement · Échap menu |
| Histoire | Entrée/Espace suite du dialogue · raccourcis des pouvoirs : R s'arracher un os · C pousser le dé · B carte blanche |
| Partout | M couper ou remettre le son (ou la cloche, en haut à droite) |

La souris marche partout : survol et clic. Le décor se touche à la souris, au doigt, ou au clavier avec Tab.

## Direction artistique

**Du pixel art, dans un ossuaire, la nuit, à la bougie.** Tout est dessiné pour ce projet.

- **Pixels** : l'écran fait 180 pixels de haut, et chaque pixel dessiné couvre un nombre entier de pixels réels.
- **Lumière** : les bougies éclairent les murs et les visages, avec une trame de points au lieu de dégradés. Elles vacillent.
- **Palette** : bleu nuit, vert-de-gris, os, ocre, bois. La rouille est réservée au danger.
- **Mouvement** : tout avance image par image, rien ne glisse.
- **Personnages** : le fossoyeur (vous), le Mousse, la Diseuse, le Vieux Borgne et le Sacristain.
- **Polices** : Jersey 10, Jersey 15 et Jacquard 12 (licence libre OFL, voir `fonts/OFL.txt`).

## Pour les développeurs

HTML, CSS et JavaScript purs, sans dépendance ni étape de build.

### Lancer en local

```sh
git clone https://github.com/llacroix01/osselet.git
cd osselet
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000. Un serveur est nécessaire, car les modules ES ne se chargent pas en `file://`.
Les tests sont sur http://localhost:8000/tools/tests.html.

### Architecture

| Fichier | Rôle |
|---|---|
| `js/config.js` | Constantes : taille de grille, faces, délais, niveaux d'IA et noms des adversaires |
| `js/jeu/game.js` | Règles **pures** et état immuable (aucun DOM) |
| `js/jeu/ai.js` | Stratégies d'IA : `easy` (hasard), `medium` (glouton), `hard` (expectimax sur 3 coups) |
| `js/events.js` | Bus d'événements `on` / `emit` |
| `js/interface/audio.js` | Musique et bruitages, synthétisés en Web Audio (aucun fichier son) |
| `js/trophees.js` | Liste des trophées, comment on les gagne, sauvegarde |
| `js/interface/vitrine.js` | Écran des trophées et annonce quand on en gagne un |
| `js/interface/pixels.js` | Taille d'un pixel selon l'écran, pour que tous soient identiques |
| `js/interface/ui.js` | Rendu des plateaux, animations des dés, souris et clavier en partie |
| `js/interface/howto.js` | Écran « Comment jouer » : pages illustrées avec de vrais dés |
| `js/interface/decor.js` | Le décor qu'on touche : objets, réactions, bulles, et ce que l'histoire peut y brancher |
| `js/main.js` | Écrans (titre, comment jouer, fin), navigation au clavier, boucle de partie |
| `js/histoire/textes.js` | Tous les dialogues et les choix, dans l'ordre de l'histoire : le seul fichier à ouvrir pour changer une phrase |
| `js/histoire/night1.js` à `js/histoire/night4.js` | Déroulement des nuits, une fonction par scène |
| `js/histoire/stage.js` | Outils communs aux nuits : personnages, sauvegarde, répliques, duel, sacrifice |
| `js/histoire/story.js` | Enchaînement des nuits, boutons et touches |
| `js/histoire/riddle.js` | Règles des énigmes, prix des défaites et choix de la fin |
| `js/interface/dialogue.js` | Boîte de dialogue, choix, saisie du nom |
| `css/style.css` | Mise en page et animations : couleurs en haut du fichier |
| `art/` | Illustrations : `personnages/`, `decor/`, `objets/`, `menu/`, `trophees/` |
| `tools/art.mjs` | Générateur des illustrations (inutile pour jouer) |
| `tools/tests.html` | Tests des règles et des énigmes |

### Ajouter une fonctionnalité

- **Modifier la musique ou un bruitage** : dans `js/interface/audio.js`, la partition est dans `VERSE` et `BRIDGE`, les bruitages dans `sfx`. Les volumes sont dans `CONFIG.sound`.
- **Stats, succès** : s'abonner aux événements sans toucher au reste.
  ```js
  import { on } from './events.js';
  on('destroy', ({ count }) => stats.detruits += count);
  ```
  Événements disponibles : `start`, `roll`, `place`, `destroy`, `turn`, `gameOver`, `poke` (on touche le décor), et pour l'interface `menu`, `move`, `select`, `sound`.
- **Nouvel objet du décor** : une ligne dans `SPOTS` (`js/interface/decor.js`), avec sa position en pixels du dessin, puis sa réaction dans `REACTIONS`, son animation dans `css/style.css` (« Décor qu'on touche ») et ses phrases dans `decor` (`js/histoire/textes.js`).
- **Énigme dans le décor** : depuis une scène, `onDecor('stone', ({ el }) => …)` remplace la réaction d'un objet jusqu'à la fin de la scène, et `bubble(el, texte)` fait parler l'objet sans arrêter la partie. Voir l'épitaphe dans `js/histoire/night1.js`.
- **Nouvelle nuit** : écrire ses textes dans `js/histoire/textes.js`, créer `js/histoire/night5.js` sur le modèle des autres, l'ajouter à `scenes` dans `js/histoire/story.js`, puis l'enchaîner avec `goTo('nom')`.
- **Nouveau niveau d'IA** : ajouter une fonction dans `AI` (`js/jeu/ai.js`) et une entrée dans `CONFIG.levels`. Le bouton apparaît tout seul dans le menu. `searchLevel(n)` crée une IA qui simule `n` coups.
- **Variante de règles** : modifier `js/jeu/game.js`, puis ajouter un test dans `tools/tests.html`.
- **Nouveau trophée** : ajouter une ligne dans `TROPHIES` (`js/trophees.js`) avec l'événement qui le déclenche, ses textes dans `trophees` (`js/histoire/textes.js`) et son dessin dans `tools/art.mjs`.
- **Modifier un dessin ou la palette** : éditer `tools/art.mjs`, puis lancer `node tools/art.mjs`. Les couleurs sont dans `PALETTE`, celles des textes et des cadres dans `:root` de `css/style.css`.
- **Nouvel adversaire** : dessiner son portrait dans `tools/art.mjs` (104 × 120 pixels, deux vues côte à côte), qui l'écrit dans `art/personnages/`, et donner son nom de fichier dans `CONFIG.levels` (`portrait`).
- **Nouvelle page de règles** : ajouter un `<article class="page">` dans `#howto` (`index.html`) et, si besoin, une illustration dans `demos` (`js/interface/howto.js`).
- **Nouveau mode de jeu** : ajouter un bouton dans `#quick-menu` (`index.html`) et son action dans `js/main.js`, puis décrire la partie dans `quickMatch` (joueurs, niveau).

### Publier

- **GitHub Pages** : dans *Settings → Pages*, choisir la source **GitHub Actions** (une seule fois). Chaque `git push` sur `main` met ensuite le site à jour (`.github/workflows/pages.yml`).
- **Docker** (en local ou chez un autre hébergeur, Pages n'exécute pas de conteneur) :
  ```sh
  docker build -t osselet .
  docker run --rm -p 8080:80 osselet
  ```
  Puis ouvrir http://localhost:8080.
