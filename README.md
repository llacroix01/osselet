# Osselet

*La nuit, les morts misent leurs os.* Duel de dés en HTML/CSS/JS pur, sans dépendance ni build.

## Direction artistique

**Une gravure sur bois, dans un ossuaire, la nuit.** Tout est dessiné pour ce projet.

- **Trait** : aplats, gros contour d'encre, ombres en coups de gouge. Jamais de dégradé ni de flou.
- **Palette** : encre, bleu nuit, vert-de-gris, os, ocre. La rouille est réservée au danger.
- **Objets** : les grilles sont des niches funéraires, les boîtes à dés des cercueils, les menus une pierre tombale et un placard imprimé.
- **Personnages** : le fossoyeur (toi), Le Mousse, La Diseuse, Le Vieux Borgne.
- **Police** : IM Fell English (licence libre OFL, voir `fonts/OFL.txt`).

## Lancer

```sh
cd Osselet
python3 -m http.server 8000
```
Puis ouvrir http://localhost:8000. Un serveur est nécessaire, car les modules ES ne se chargent pas en `file://`.

Tests des règles : http://localhost:8000/tools/tests.html

## La Nuit du Fossoyeur (mode histoire)

Quatre nuits : à chacune un duel, une règle de plus, une trouvaille et un choix. Trois fins, selon ce que l'on a gardé ou rendu.
On ne quitte jamais la table. La nuit est sauvegardée à chaque scène, et le Sacristain se souvient du choix précédent.

- Nuit 1 : Le Mousse et l'épitaphe. Nuit 2 : La Diseuse et ses cartes, dont une ment.
- Nuit 3 : Le Vieux Borgne, qui triche quand la bougie vacille. Nuit 4 : Le Sacristain, et ton nom qui s'efface.
- `js/histoire/textes.js` : tous les dialogues et les choix, dans l'ordre de l'histoire. C'est le seul fichier à ouvrir pour changer une phrase.
- `js/histoire/night1.js` à `js/histoire/night4.js` : déroulement des nuits, une fonction par scène.
- `js/histoire/stage.js` : outils communs aux nuits (personnages, sauvegarde, répliques, duel, sacrifice).
- `js/histoire/story.js` : enchaînement des nuits, boutons et touches.
- `js/interface/dialogue.js` : boîte de dialogue, choix, saisie du nom.
- `js/histoire/riddle.js` : règles des énigmes, testées dans `tools/tests.html`.

## Publier

- **GitHub Pages** : dans *Settings → Pages*, choisir la source **GitHub Actions** (une seule fois). Chaque `git push` sur `main` met ensuite le site à jour (`.github/workflows/pages.yml`).
- **Docker** (en local ou chez un autre hébergeur, Pages n'exécute pas de conteneur) :
  ```sh
  docker build -t osselet .
  docker run --rm -p 8080:80 osselet
  ```
  Puis ouvrir http://localhost:8080.

## Règles

- Chaque joueur a une grille de 3 colonnes × 3 cases.
- À son tour, on lance un dé et on le pose dans une de ses colonnes non pleines.
- Score d'une colonne : chaque valeur vaut `valeur × n × n`, où `n` est son nombre d'occurrences dans la colonne. Ainsi 4·4·2 = 18 et 4·4·4 = 36.
- Poser un dé détruit tous les dés de même valeur dans la colonne adverse d'en face.
- La partie se termine dès qu'une grille est pleine. Le plus haut total gagne.

## Commandes

| Où | Touches |
|---|---|
| Menus | ↑ ↓ naviguer · ← → modifier une option · Entrée valider · Échap retour |
| En partie | ← → choisir la colonne · Entrée/Espace poser · 1 2 3 poser directement · Échap menu |
| Histoire | Entrée/Espace suite du dialogue · R s'arracher un os pour relancer le dé · T interroger les cartes · D dénoncer · C pousser le dé · B carte blanche |
| Partout | M couper ou remettre le son (ou la cloche, en haut à droite) |

La souris marche partout : survol et clic.

## Architecture

| Fichier | Rôle |
|---|---|
| `js/config.js` | Constantes : taille de grille, faces, délais, niveaux d'IA et noms des adversaires |
| `js/jeu/game.js` | Règles **pures** et état immuable (aucun DOM) |
| `js/jeu/ai.js` | Stratégies d'IA : `easy` (hasard), `medium` (glouton), `hard` (expectimax sur 3 coups) |
| `js/events.js` | Bus d'événements `on` / `emit` |
| `js/interface/audio.js` | Musique et bruitages, synthétisés en Web Audio (aucun fichier son) |
| `js/interface/ui.js` | Rendu des plateaux, animations des dés, souris et clavier en partie |
| `js/interface/howto.js` | Écran « Comment jouer » : pages illustrées avec de vrais dés |
| `js/main.js` | Écrans (titre, comment jouer, fin), navigation au clavier, boucle de partie |
| `css/style.css` | Mise en page et animations : couleurs en haut du fichier |
| `art/` | Illustrations : `personnages/`, `decor/`, `objets/`, `menu/` |
| `tools/art.mjs` | Générateur des illustrations (inutile pour jouer) |

## Ajouter une fonctionnalité

- **Modifier la musique ou un bruitage** : dans `js/interface/audio.js`, la partition est dans `VERSE` et `BRIDGE`, les bruitages dans `sfx`. Les volumes sont dans `CONFIG.sound`.
- **Stats, succès** : s'abonner aux événements sans toucher au reste.
  ```js
  import { on } from './events.js';
  on('destroy', ({ count }) => stats.detruits += count);
  ```
  Événements disponibles : `start`, `roll`, `place`, `destroy`, `turn`, `gameOver`, et pour l'interface `menu`, `move`, `select`, `sound`.
- **Nouvelle nuit** : écrire ses textes dans `js/histoire/textes.js`, créer `js/histoire/night5.js` sur le modèle des autres, l'ajouter à `scenes` dans `js/histoire/story.js`, puis l'enchaîner avec `goTo('nom')`.
- **Nouveau niveau d'IA** : ajouter une fonction dans `AI` (`js/jeu/ai.js`) et une entrée dans `CONFIG.levels`. Le bouton apparaît tout seul dans le menu. `searchLevel(n)` crée une IA qui simule `n` coups.
- **Variante de règles** : modifier `game.js`, puis ajouter un test dans `tools/tests.html`.
- **Modifier un dessin ou la palette** : éditer `tools/art.mjs`, puis lancer `node tools/art.mjs`. Les couleurs sont dans `C`, à reporter dans `:root` de `css/style.css`.
- **Nouvel adversaire** : déposer son portrait dans `art/personnages/` et donner son nom de fichier dans `CONFIG.levels` (`portrait`).
- **Nouvelle page de règles** : ajouter un `<article class="page">` dans `#howto` (`index.html`) et, si besoin, une illustration dans `demos` (`js/interface/howto.js`).
- **Nouveau mode de jeu** : ajouter un bouton dans `#quick-menu` (`index.html`) et son action dans `js/main.js`, puis décrire la partie dans `quickMatch` (joueurs, niveau).
