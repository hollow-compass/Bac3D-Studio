# Bac3D Studio v1.5.6 — Notes de version

Refonte de l'interface et mise à jour du catalogue d'imprimantes. **Aucun changement de géométrie ni de format d'export** : les fichiers `.STL` / `.3MF` produits sont identiques à ceux de la v1.5.5 pour les mêmes paramètres.

## Nouvelle interface

L'application s'organise désormais en quatre zones : en-tête, rail d'icônes, panneau de réglages et scène 3D.

- **Rail de sections.** Les cinq groupes qui s'empilaient dans une colonne défilante deviennent cinq destinations : forme, parois, résine, compartiments, découpe. Le panneau passe de 695 à 119 lignes de code, chaque section restant visible en entier.
- **Cotes toujours visibles.** Longueur, largeur, hauteur, mode Extérieur/Intérieur et forme restent épinglés en haut du panneau, quelle que soit la section ouverte. Les préréglages passent en deux colonnes.
- **Découpe intégrée.** Le bandeau qui s'insérait entre l'en-tête et la scène est supprimé : activer la découpe ne fait plus descendre la vue 3D.
- **Actions secondaires regroupées** dans un menu de l'en-tête (pivoter X↔Y, imprimante personnalisée, réinitialiser). Les exports restent groupés à droite.
- **Barre d'état** de 32 px en bas de fenêtre : dimensions, résine, volume, triangles, compatibilité plateau et état d'enregistrement.

## Avant export : un contrôle lisible

La boîte de dialogue du navigateur est remplacée par un dialogue qui détaille quatre points : maillage fermé, coordonnées finies, triangles dégénérés et compatibilité plateau. Chaque point est vert, ambre ou rouge.

**Un maillage non fermé bloque désormais l'export** — auparavant, une confirmation permettait de passer outre. Si le contrôle Manifold lui-même est indisponible, l'avertissement reste non bloquant.

## Compatibilité plateau à trois niveaux

La barre d'état distingue *tient sur le plateau*, *proche limite* (moins de 10 % de marge) et *dépassement*, avec la marge restante en millimètres. Auparavant, l'indicateur était binaire.

## Petites fenêtres

- Deux colonnes s'activent dès **768 px** de large au lieu de 1024 px. Sur une fenêtre de 1 000 px (écran 1080p à 150 %), le panneau ne repousse plus la vue 3D hors de l'écran.
- Sous 768 px, le panneau devient une **feuille basse repliable** au-dessus de la barre d'état : la vue 3D garde la hauteur.

## Grands écrans

Les tailles de texte ne sont plus figées en pixels : elles suivent désormais la largeur de la fenêtre, et le petit texte a été relevé d'un cran partout (8 → 9 px, 9 → 10, 10 → 11, 11 → 12).

| Largeur | Taille de base | Panneau | Libellé 10 px d'origine |
| --- | --- | --- | --- |
| jusqu'à 1 919 px | 16 px | 380 px | 11 px |
| 1 920 px et plus | 18 px | 477 px | 12,4 px |
| 2 560 px et plus | 20 px | 530 px | 13,75 px |
| 3 200 px et plus | 22 px | 583 px | 15,1 px |

Sur un écran 4K à 100 %, les libellés passent ainsi de 10 à 15,1 px et le texte des boutons de 12 à 16,5 px. En 4K à 150 % de mise à l'échelle, le palier 2 560 px s'applique (13,75 px) ; à 200 %, le palier 1 920 px (12,4 px).

## Catalogue d'imprimantes

13 modèles 2025-2026 ajoutés — **32 modèles** au total, 7 fabricants :

| Marque | Ajouts | Volume (mm) |
| --- | --- | --- |
| Prusa | CORE One L | 300×300×330 |
| Bambu Lab | P2S · H2S · H2D | 256³ · 340×320×340 · 325×320×325 |
| Creality | Ender-3 V3 Mega · K2 · K2 Pro · Ender-5 Max | 420³ · 260³ · 300³ · 400³ |
| Anycubic | Kobra S1 Max | 350×350×350 |
| Elegoo | Centauri Carbon 2 | 256³ |
| QIDI | Plus5 · Max4 | 320×320×300 · 390×390×340 |
| Sovol | M1D | 300×300×350 |

Les 19 modèles déjà présents ont été revérifiés un par un contre les fiches constructeur : **aucune cote erronée**.

Deux réserves à connaître :

- Le **Bambu H2D** est enregistré à **325×320×325** (configuration mono-buse). En double buse, le plateau total atteint 350×320×325.
- Trois modèles ne sont pas ajoutés faute de donnée officielle exploitable : **Creality K3** (volume non publié), **Anycubic Kobra 3 V2** (sources officielles contradictoires) et **Bambu H2C** (annoncé sans fiche technique).

## Ce qui ne change pas

Les réglages enregistrés, les préréglages, la géométrie (formes, parois, dépouille, rebord, bec verseur, empilable, cloisons), le calcul de capacité résine, la découpe en deux pièces et ses clés trapézoïdales, ainsi que les exports `.STL` / `.3MF` restent inchangés. Les bornes de paramètres et le jeu des clés (0,1–0,5 mm) sont identiques.

## Compatibilité

Aucune action de votre part. Les réglages existants sont relus au démarrage. La version web installable et le pack portable Windows restent fournis comme avant.
