# Notes de version — Bac3D Studio

Toutes les notes de version du projet dans un seul document, de la v1.0 à la version courante (v1.6.0). L'historique technique complet — dépendances, outillage, chantiers internes — reste dans [CHANGELOG.md](./CHANGELOG.md).

Une version reprend les réglages enregistrés et les fichiers produits par la précédente, sauf mention contraire explicite.

## v1.6.0 — 2026-12-12

Interface bilingue. **Aucune modification de géométrie, de format d'export ni de schéma de réglages** : les fichiers produits et les réglages enregistrés restent compatibles.

### Un sélecteur FR | EN dans l'en-tête

Toute l'interface — réglages, barre d'état, vue 3D, dialogues, messages — s'affiche désormais en français ou en anglais. Le choix se fait d'un clic dans l'en-tête ; il est enregistré avec les réglages et rechargé au démarrage, y compris dans l'exécutable Windows. En mode portable, la langue est appliquée dès le premier rendu, sans clignotement.

### Des libellés qui suivent la langue jusque dans les exports

Les préréglages et les couleurs de filament sont traduits à l'affichage. Le fichier 3MF déclare `xml:lang` (`fr-FR` ou `en-US`) et les exports de découpe utilisent des suffixes localisés ; les dimensions dans les noms de fichiers restent neutres.

### Les notes de version restent en français

L'historique affiché dans l'application conserve ses entrées d'origine, cohérentes avec `CHANGELOG.md` ; seul le cadre du modal est traduit.

### Comment c'est vérifié

Compilation TypeScript sans erreur, 118 tests unitaires au vert (dont la parité FR/EN des dictionnaires et le `xml:lang` du 3MF), build Vite complet, bundle hors-ligne et copie de présentation identiques au bit près.

## v1.5.9 — 2026-12-07

Clarification de l'interface. **Aucune modification de géométrie, d'export ni de format de réglages** : les fichiers produits et les réglages enregistrés restent compatibles.

### La colonne de gauche dit enfin ce qu'elle est

Cinq icônes sans texte occupaient le bord du panneau : il fallait survoler chacune pour deviner où se cachaient les parois, la résine ou la découpe. Le panneau porte maintenant un en-tête « Réglages du bac », et les cinq sections sont des onglets nommés — Forme, Parois, Résine, Cloisons, Découpe — qui conservent l'icône tout en affichant le libellé.

### Les deux bascules anonymes deviennent des lignes libellées

« Extérieur / Intérieur » et « Rectangulaire / Carré / Rond » se partageaient une seule ligne séparée par un point médian, sans dire ce qu'elles réglaient. Elles sont désormais introduites par « Cotes » et « Forme », chacune sur sa ligne.

### Utilisable au clavier

Les onglets suivent la sémantique ARIA de tabulation : sélection annoncée, panneau associé, navigation par les flèches et par Début/Fin. Les bascules et les préréglages exposent leur état pressé aux lecteurs d'écran.

### Comment c'est vérifié

Compilation TypeScript sans erreur, 104 tests unitaires au vert, build Vite complet, bundle hors-ligne et copie de présentation identiques au bit près. Les cinq onglets et la feuille basse mobile ont été contrôlés dans le navigateur, à 1 000 × 700 et 390 × 820.

## v1.5.8 — 2026-12-07

Correctifs de robustesse. **Aucune modification de géométrie ni de format d'export** : les fichiers produits et les réglages enregistrés restent compatibles.

### La découpe ne peut plus produire une pièce invalide

Si le maillage n'était pas fermé, la découpe partait quand même : l'export pouvait contenir des pièces inutilisables, sans le moindre message. Elle s'arrête désormais sur une explication — « Maillage non fermé : découpe annulée » — et contrôle aussi les deux pièces issues du plan et les clés qu'elle ajoute.

### Les clés manquantes sont annoncées

Sur une paroi trop fine, ou un plan trop près du bord, l'application renonçait silencieusement aux clés trapézoïdales : vous exportiez une coupe droite en croyant assembler deux pièces à clés. Le panneau Découpe indique maintenant « Coupe lisse : aucune clé ne peut être ancrée à ce plan ».

### Une erreur ne fige plus l'application

Une géométrie impossible à calculer laissait une page blanche, avec un design inaccessible. Le dernier modèle valide reste affiché, un bandeau explique l'erreur et propose de rétablir les réglages d'usine ; les exports sont bloqués tant que la géométrie échoue. En dernier recours, un écran de secours permet de recharger l'application ou de réinitialiser les réglages.

### Réglages enregistrés versionnés

`config/settings.json` (exécutable Windows) et le stockage du navigateur portent désormais une version de schéma. Les fichiers existants sont relus tels quels ; les prochaines évolutions de structure pourront migrer la configuration au lieu de la perdre au premier changement de format.

### Comment c'est vérifié

La suite unitaire couvre désormais l'étanchéité du maillage sur 14 configurations (préréglages, trois formes, cloisons, bec verseur, empilable, cotes extrêmes), la découpe sur les deux axes, le rejet d'un maillage ouvert et la migration des réglages. Total : 104 tests, compilation TypeScript sans erreur, bundle hors-ligne et copie de présentation identiques au bit près.

### Compatibilité

Aucune action de votre part. La version web installable et le pack portable Windows restent fournis comme avant.

---

## v1.5.7 — 2026-12-01

Correctif de lisibilité. **Aucun changement de géométrie, d'export ni de disposition** : les fichiers produits et les réglages enregistrés sont identiques.

### Le problème

Deux défauts cumulés rendaient l'interface fatigante sur un grand écran :

1. Les tailles de texte étaient figées en **pixels absolus** (`10px`, `11px`) : elles ne suivaient ni la taille de la fenêtre ni la mise à l'échelle Windows.
2. Le plancher typographique était bas — 8 à 11 px pour les libellés, les en-têtes de section et les valeurs secondaires.

Sur un écran 4K à 150 %, la fenêtre fait 2 560 px de large mais le texte restait à 10 px : un sixième de la hauteur d'un écran classique pour la même information.

### Ce qui change

Les 43 tailles encore en pixels passent en `rem`, donc relatives à la taille de base de la page.

- **Plancher relevé d'un cran, partout** : 8 → 9 px, 9 → 10, 10 → 11, 10,5 → 11,5, 11 → 12. Un libellé de section mesure 11 px au lieu de 10, y compris sur un écran classique.
- **Paliers pour les grands écrans** : la base passe à 18 px dès 1 920 px de large, 20 px dès 2 560, 22 px dès 3 200.
- **Panneau et pastille proportionnels** : exprimés en `rem`, ils suivent la même échelle que le texte.

| Largeur de fenêtre | Base | Libellé | Boutons | Panneau |
| --- | --- | --- | --- | --- |
| jusqu'à 1 919 px | 16 px | 11 px | 12 px | 380 px |
| 1 920 px | 18 px | 12,4 px | 13,5 px | 477 px |
| 2 560 px | 20 px | 13,75 px | 15 px | 530 px |
| 3 200 px et plus | 22 px | 15,1 px | 16,5 px | 583 px |

Sur un 4K à 100 %, les libellés passent de 10 à 15,1 px. À 150 % de mise à l'échelle, c'est le palier 2 560 px qui s'applique : 13,75 px. À 200 %, le palier 1 920 px : 12,4 px.

### Comment c'est vérifié

Les mesures sont prises dans des cadres de largeur imposée chargeant le bundle livré — pas sur le serveur de développement — et les valeurs du tableau sont lues dans le navigateur (`font-size` calculée), pas estimées.

### Ce qui ne change pas

Réglages enregistrés, préréglages, géométrie, capacité résine, découpe et clés trapézoïdales, exports `.STL` / `.3MF` : inchangés. La disposition en quatre zones, la feuille basse sous 768 px et le dialogue de pré-vol de la v1.5.6 restent tels quels.

### Compatibilité

Aucune action de votre part. La version web installable et le pack portable Windows restent fournis comme avant.

---

## v1.5.6 — 2026-12-01

Refonte de l'interface et mise à jour du catalogue d'imprimantes. **Aucun changement de géométrie ni de format d'export** : les fichiers `.STL` / `.3MF` produits sont identiques à ceux de la v1.5.5 pour les mêmes paramètres.

### Nouvelle interface

L'application s'organise désormais en quatre zones : en-tête, rail d'icônes, panneau de réglages et scène 3D.

- **Rail de sections.** Les cinq groupes qui s'empilaient dans une colonne défilante deviennent cinq destinations : forme, parois, résine, compartiments, découpe. Le panneau passe de 695 à 119 lignes de code, chaque section restant visible en entier.
- **Cotes toujours visibles.** Longueur, largeur, hauteur, mode Extérieur/Intérieur et forme restent épinglés en haut du panneau, quelle que soit la section ouverte. Les préréglages passent en deux colonnes.
- **Découpe intégrée.** Le bandeau qui s'insérait entre l'en-tête et la scène est supprimé : activer la découpe ne fait plus descendre la vue 3D.
- **Actions secondaires regroupées** dans un menu de l'en-tête (pivoter X↔Y, imprimante personnalisée, réinitialiser). Les exports restent groupés à droite.
- **Barre d'état** de 32 px en bas de fenêtre : dimensions, résine, volume, triangles, compatibilité plateau et état d'enregistrement.

### Avant export : un contrôle lisible

La boîte de dialogue du navigateur est remplacée par un dialogue qui détaille quatre points : maillage fermé, coordonnées finies, triangles dégénérés et compatibilité plateau. Chaque point est vert, ambre ou rouge.

**Un maillage non fermé bloque désormais l'export** — auparavant, une confirmation permettait de passer outre. Si le contrôle Manifold lui-même est indisponible, l'avertissement reste non bloquant.

### Compatibilité plateau à trois niveaux

La barre d'état distingue *tient sur le plateau*, *proche limite* (moins de 10 % de marge) et *dépassement*, avec la marge restante en millimètres. Auparavant, l'indicateur était binaire.

### Petites fenêtres

- Deux colonnes s'activent dès **768 px** de large au lieu de 1024 px. Sur une fenêtre de 1 000 px (écran 1080p à 150 %), le panneau ne repousse plus la vue 3D hors de l'écran.
- Sous 768 px, le panneau devient une **feuille basse repliable** au-dessus de la barre d'état : la vue 3D garde la hauteur.

### Catalogue d'imprimantes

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

### Ce qui ne change pas

Les réglages enregistrés, les préréglages, la géométrie (formes, parois, dépouille, rebord, bec verseur, empilable, cloisons), le calcul de capacité résine, la découpe en deux pièces et ses clés trapézoïdales, ainsi que les exports `.STL` / `.3MF` restent inchangés. Les bornes de paramètres et le jeu des clés (0,1–0,5 mm) sont identiques.

### Compatibilité

Aucune action de votre part. Les réglages existants sont relus au démarrage. La version web installable et le pack portable Windows restent fournis comme avant.

---

## v1.5.5 — 2026-11-29

Mise à jour de maintenance : aucune nouveauté fonctionnelle, aucun changement de géométrie ni d'export.

### Dépendances

- `lucide-react` passe en 1.84 (changement de version majeure côté bibliothèque d'icônes). Les douze icônes utilisées par l'interface existent toujours à l'identique : rien ne change visuellement.
- `vite` passe en 8.4, avec `@types/react` 19.3.3 et `@types/node` 22.20.7 (branche Node 22 conservée, alignée sur le runtime de build).

### Ce qui ne change pas

Les réglages enregistrés, les presets, le catalogue d'imprimantes, les exports `.STL` / `.3MF` et la découpe en deux pièces sont inchangés. Le bundle hors-ligne est simplement régénéré sur ces versions.

### Compatibilité

Aucune action de votre part. La version web installable et le pack portable Windows restent fournis comme avant.

---

## v1.5.4 — 2026-11-29

Bac3D devient installable et fonctionne hors ligne, sans rien changer à la génération d'un bac. Et la barre d'outils perd un bouton qui n'avait pas sa place.

### Version web installable

L'application peut désormais s'installer depuis le navigateur : elle obtient une icône, s'ouvre dans sa propre fenêtre, sans barre d'adresse, et **fonctionne hors ligne après la première visite**. Tout est mis en cache au premier chargement, y compris le moteur de géométrie — un bac déjà généré se rouvre et s'exporte sans réseau.

Rien à installer, rien à compiler : le navigateur fait le travail.

### Mise à jour quand vous le décidez

Une nouvelle version ne remplace jamais celle en cours sans prévenir. Un bandeau discret apparaît en bas de l'écran :

> Nouvelle version disponible — **Recharger** · ignorer

Si vous êtes en train de régler une cote ou d'exporter un `.STL`, rien ne bouge : la mise à jour attend. Elle s'applique quand vous cliquez, ou au prochain démarrage si vous ignorez le bandeau.

### Le bouton « Télécharger .EXE » disparaît

Il ne faisait pas ce que son nom suggérait. Il générait une archive contenant l'hôte C# et un script `Creer_Bac3D_Portable.bat`, à compiler soi-même avec les outils .NET — un kit de fabrication, présenté comme un téléchargement.

Il avait surtout un défaut plus gênant : l'application de bureau charge la même page que la version web. Le bouton y réapparaissait donc, et proposait de recompiler le programme déjà en cours d'exécution.

Le générateur d'hôte portable n'est pas supprimé pour autant : il reste disponible dans le code, hors de l'interface.

### Compatibilité

Aucun changement pour la géométrie, les presets, les imprimantes enregistrées, les exports `.STL` / `.3MF` ni la découpe en deux pièces. Les réglages enregistrés dans un navigateur le restent.

La version Windows est fournie à part, comme avant.

---

## v1.5.3 — 2026-11-28

Correctifs de la découpe en deux pièces : les clés d'assemblage sont désormais calées sur la paroi réelle du bac, et elles ne peuvent plus être exportées détachées.

### Découpe : les clés suivent la paroi

La position des clés était calculée à partir de la demi-empreinte globale du bac, ce qui n'est exact que pour une paroi plane. Sur un **bac rond découpé hors du diamètre** ou près d'un **coin arrondi**, la paroi est plus proche du centre que cette valeur : les clés traversaient la paroi et ressortaient du bac (jusqu'à **14 mm** de débordement mesuré sur un godet de 90 mm coupé à 40 mm du centre), ou se retrouvaient détachées.

La position est maintenant mesurée sur la **paroi extérieure locale au plan de coupe**, aux deux extrémités de l'empreinte de la clé. Elle est aussi bornée par la paroi intérieure : si la clé ne peut pas pénétrer la paroi d'au moins **0,4 mm**, elle n'est pas posée et la coupe reste lisse. Cela couvre les parois fines (0,8 à 1,2 mm), les bords des formes rondes et les coins très arrondis.

### Découpe : plus de clé flottante

La clé mâle recouvre désormais sa propre pièce de **0,2 mm** au lieu de n'être liée qu'en contact de face au plan de coupe : l'union est volumique et fiable, quel que soit l'endroit de la découpe. Le logement femelle conserve son jeu de 0,1 à 0,5 mm en largeur et gagne 0,2 mm en profondeur.

Contrôles effectués sur 23 configurations (4 préréglages, les deux axes, parois de 0,8 à 2,2 mm, godet rond à 0, ±20 et ±40 mm, coins de rayon 40 mm, bec verseur, cloisons 3×3, empilable) : les deux pièces sont `NoError` chez Manifold, ne contiennent **aucun composant flottant**, ne dépassent **jamais** de la paroi et leur intersection est **vide** — chaque clé entre dans son logement.

### Ce qui change dans les exports

- **STL / 3MF d'une pièce** : géométrie inchangée.
- **Découpe** : la clé mâle est décalée de 0,2 mm vers sa pièce (recouvrement) ; les clés sont omises sur les parois trop fines et près du bord des formes rondes ou des grands congés. Les pièces déjà imprimées avec la v1.5.2 restent compatibles : le jeu d'assemblage ne diminue pas.

### Documentation & outillage

- Les recettes de recherche de `codemap.md` utilisent les extensions et les dossiers réellement présents dans le projet (fini `src\*.js` et le dossier `electron` inexistant) ; correction faite dans le moteur partagé du codemap, donc reprise par les autres projets à leur prochaine synchronisation.
- `tsconfig.json` active `strict` (le code était déjà conforme).
- `AGENTS.md` documente la nouvelle règle de positionnement des clés et les contrôles à faire après toute modification de `manifoldSplit.ts`.

### Mise à niveau

Les réglages existants sont conservés. Aucun changement de version de format n'est nécessaire : `config/settings.json` reste lisible tel quel.

---

## v1.5.2 — 2026-11-25

Patch de performance et de sécurité : l'interface ne saccade plus quand on fait varier les cotes, et la chaîne de compilation du pack portable Windows vérifie ce qu'elle télécharge.

### Performance : les cotes ne saccadent plus

Jusqu'ici, chaque mouvement de souris sur un curseur déclenchait une nouvelle géométrie **et** une reconstruction complète du maillage 3D, à une fréquence pouvant dépasser 60 fois par seconde.

Les curseurs et les champs numériques appliquent désormais la valeur par paliers (90 ms pour un curseur, 250 ms pour une saisie clavier), et l'appliquent immédiatement dès que vous relâchez la souris ou appuyez sur Entrée. **L'affichage, lui, continue de suivre la souris sans aucune latence** : le curseur, la valeur saisie et les libellés (nombre de cases, niveau de coulée, hauteur des cloisons) réagissent à l'instant.

Le maillage 3D a également été allégé : l'extraction des arêtes a été réécrite avec un résultat **bit-à-bit identique** à celui de `three.js` (contrôlé sur 4 préréglages et 300 maillages aléatoires), ce qui divise le temps de reconstruction par 2,8 à 2,9 (de 6,1 à 2,1 ms sur le bac par défaut, de 10,3 à 3,5 ms sur le godet rond).

L'aperçu de découpe ne clignote plus : l'ancienne coupe reste affichée jusqu'à ce que la nouvelle soit prête, et deux calculs Manifold ne se chevauchent plus.

Changer la couleur du filament, la transparence ou le mode filaire met désormais à jour l'affichage **en place**, sans reconstruire la géométrie. Sur un rendu logiciel (machine sans GPU), la boucle d'animation ne réveille plus le processeur toutes les 5 ms.

Les exports sont eux aussi allégés : la coupe n'est plus recalculée quand l'aperçu est déjà à jour, la mise en page n'est plus calculée deux fois, et le contrôle avant export ne recopie plus chaque triangle.

### Sécurité : la chaîne de compilation vérifie ses téléchargements

Le pack portable Windows télécharge le pont WebView2 de NuGet avant de le **compiler dans l'exécutable** livré. Ce téléchargement est maintenant vérifié par empreinte SHA-256 : si le paquet ne correspond pas exactement à la version attendue, il est rejeté, aucune DLL non vérifiée n'atteint le compilateur, et l'application bascule automatiquement sur le mode fenêtre Edge/Chrome. Le même principe s'applique au fichier HTML embarqué, dont l'intégrité est contrôlée à chaque démarrage.

Le script de compilation PowerShell temporaire porte désormais un nom unique, au lieu d'un nom fixe et prévisible dans le dossier temporaire.

Les réglages persistés (`config/settings.json`) sont validés plus strictement : une imprimante personnalisée dont le fabricant n'est pas du texte, ou dont les volumes sont hors bornes, est ignorée au chargement au lieu de faire échouer le démarrage ou de contourner les avertissements de dépassement de plateau.

Le serveur de développement n'écoute plus que sur `localhost` ; l'accès depuis le réseau local reste possible et explicite via `npm run dev:lan`.

### Mise à niveau

Les réglages existants sont conservés : une imprimante personnalisée valide reste utilisable telle quelle. Seuls les enregistrements manifestement invalides sont écartés au chargement.

Cette version ne change ni la géométrie des bacs, ni le contenu des exports STL/3MF : les fichiers produits par la v1.5.1 et par la v1.5.2 sont identiques.

---

## v1.5.1 — 2026-11-25

Patch corrective : la découpe en deux pièces est de nouveau pleinement fonctionnelle et l'export de la coupe produit une mise en page exploitable sur le plateau.

### Découpe : les deux axes fonctionnent

Dans la v1.5, le profil de la clé trapézoïdale était décrit dans le sens horaire pour le plan vertical X. La section traversante résultante était vide : la coupe échouait systématiquement avec le message « Le plan de coupe doit traverser le bac » et l'aperçu 3D restait vide. L'axe Y n'était pas concerné.

Le profil est désormais décrit dans le sens anti-horaire dans les deux cas. Vérifié sur le bac par défaut, un bac à dépouille et rebord, un godet rond avec bec verseur, un bac à cloisons, un bac empilable et un petit bac : les deux pièces sont générées, fermées et exploitables par Manifold dans tous les cas.

### Clés d'assemblage rentrées dans le bac

Les clés étaient positionnées à `2,5 mm` du bord, alors qu'elles font `10 mm` de large : elles dépassaient donc de l'enveloppe du bac de 1,35 mm sur les modèles à dépouille (2,5 mm sans dépouille) et la cavité femelle ouvrait la paroi au niveau du plan de joint.

Leur position est maintenant calculée sur la paroi extérieure **à leur hauteur**, diminuée de la demi-largeur de la clé et d'une marge de 0,8 mm : elles restent engagées dans la paroi pour l'auto-alignement, sans jamais dépasser l'enveloppe. Sur les bacs trop courts pour accueillir deux clés, la coupe est réalisée sans clé.

### Export 3MF de la coupe

Les deux pièces étaient décalées côte à côte sur X, quelle que soit l'axe de coupe : l'empreinte résultante doublait la plus grande dimension du bac (357 mm pour un bac de 160 × 110 mm, soit 107 mm hors plateau).

Elles sont désormais disposées le long du plan de coupe, avec 8 mm d'écart, puis l'ensemble est recentré sur le plateau à partir de sa boîte englobante réelle. L'empreinte d'un bac de 160 × 110 mm tombe à 188 × 125 mm (plan X) ou 175 × 139 mm (plan Y), entièrement dans le plateau d'un Prusa MK4S. Une confirmation est demandée si l'empreinte reste supérieure aux dimensions de l'imprimante.

Le centrage des 3MF ne dépend plus d'une compensation analytique réservée au bec verseur : les modèles ronds à bec sont désormais centrés au millimètre (marge 63,21 mm de chaque côté au lieu d'un décalage de 12,6 mm).

### Plan de coupe et réglages

La position du plan de coupe suit désormais les dimensions réelles du bac : elle est recalée automatiquement quand une cote change, bornée sur l'enveloppe (y compris en mode cotes intérieures) et revalidée au chargement des réglages. Un réglage ancien conservant une position hors pièce est ramené dans les limites.

Un identifiant d'imprimante inconnu — modèle retiré du catalogue, ou réglages venus d'une autre installation — retombe sur l'imprimante par défaut au lieu de laisser le sélecteur vide. Les modèles personnalisés restent reconnus.

### Interface

- Aperçu de découpe : les arêtes du bac entier ne sont plus superposées aux pièces coupées après un changement de couleur, de transparence ou de mode filaire.
- Option « empilable » : la dépouille et le rebord saisis sont mémorisés puis restaurés à la désactivation, au lieu d'être définitivement mis à zéro.

### Mise à niveau

Les réglages précédents sont conservés : seule la position du plan de coupe peut être ramenée dans les limites de la nouvelle taille de bac. Aucun autre changement de configuration n'est appliqué.

### Correction de la v1.5

Cette version corrige des défauts de la v1.5 qui affectaient la fonction de découpe ; la v1.5 reste utilisable pour les exports STL et 3MF d'un bac entier.

---

## v1.5 — 2026-11-24

### Imprimantes multi-fabricants

Choisissez un fabricant puis un modèle parmi les catalogues Prusa, Bambu Lab, Creality, Anycubic, Elegoo, QIDI et Sovol. Les volumes XYZ pilotent le plateau 3D, les alertes de compatibilité, le cadrage caméra et le centrage à l'export. Les imprimantes ajoutées manuellement sont sauvegardées avec la configuration. Les identifiants `mk4` et `xl` des paramètres existants restent reconnus.

### Contrôle et découpe

Avant un export, Bac3D Studio signale les dépassements XYZ et demande confirmation en cas de triangles invalides ou d'un maillage que Manifold ne peut pas charger comme solide fermé. Ces alertes restent non bloquantes.

Le panneau **Découpe en deux pièces** affiche maintenant l'aperçu 3D de la coupe. Choisissez un plan vertical X ou Y, sa position, le jeu des clés trapézoïdales (`0,1–0,5 mm`, défaut `0,25 mm`) et l'affichage des pièces assemblées ou écartées. Les exports de découpe produisent un 3MF avec les deux volumes espacés sur le plateau et un ZIP contenant un STL pour chaque pièce.

### Chargement et fonctionnement hors-ligne

Le viewport Three.js est chargé à la demande. Manifold et son fichier WASM sont embarqués dans le bundle portable ; aucune connexion n'est nécessaire après installation du pack.

### Mise à niveau

Les réglages précédents sont conservés. Les anciennes sélections Prusa `mk4` et `xl` sont automatiquement reprises. Aucune donnée de configuration n'est supprimée.

---

## v1.4 — 2026-11-24

**Exécutable Windows portable :** `Bac3D_Studio_v1.4.exe` (WebView2 natif, application hors-ligne)

### Améliorations & corrections

- **Estimation de capacité résine plus précise**  
  Le volume est estimé par intégration adaptative des sections horizontales, en tenant compte de la dépouille, du congé intérieur, du bec verseur et des cloisons. L’interface indique maintenant une estimation plutôt qu’une valeur exacte.
- **WebView2 renforcé**  
  L’application portable limite la navigation au document HTML local embarqué et vérifie la source des messages avant que l’hôte accède aux réglages.
- **Compilation portable plus fiable**  
  La version NuGet WebView2 `1.0.4370.26` est épinglée. Le nouvel exécutable est compilé séparément et ne remplace la version existante qu’après une compilation réussie.
- **Exports contrôlés**  
  Des exports STL et 3MF comprenant cloisons et congé intérieur ont été chargés dans PrusaSlicer 2.9.7 et signalés *manifold*.

### Application Windows portable

Lancez `release/Bac3D_Studio_v1.4.exe`. L’application reste hors-ligne et requiert le runtime Microsoft Edge WebView2 ; si WebView2 ne peut pas démarrer, le lanceur tente le navigateur installé.

---

## v1.3 — 2026-11-24

**Exécutable Windows portable :** `Bac3D_Studio_v1.3.exe` (`1,71 Mo`, 100 % hors-ligne, WebView2 natif)

### Points forts de la version 1.3

**Bac3D Studio v1.3** apporte des outils dédiés à la **coulée résine époxy** et au **rangement imprimé en 3D** (Prusa MK4 / MK4S et XL+), un rendu natif **haute netteté** sur les écrans Windows HiDPI, ainsi que plusieurs corrections géométriques et ergonomiques.

#### Nouveautés principales

- **Calculateur de capacité intérieure en mL**  
  Estime le volume utile par intégration adaptative (dépouille, congé intérieur, bec verseur et cloisons inclus) avec un curseur de niveau de coulée (`10 %` à `100 %` + raccourcis `50 / 75 / 85 / 100 %`) pour préparer la dose de résine.
- **Congé intérieur au fond (`0–10 mm`)**  
  Ajoute un arrondi tangent G1 au fond de la cavité pour un démoulage sans accroche et un nettoyage facile.
- **Nouvelles options géométriques métier**
  - **Cotes Intérieures / Extérieures (`Int. / Ext.`)** : saisissez directement les dimensions utiles de la pièce coulée ou les cotes hors-tout.
  - **Bec verseur lisse** (mode Rond) pour les godets de mélange et de coulée.
  - **Pied empilable à 45° sans supports** pour emboîter proprement plusieurs bacs de rangement.
  - **Hauteur de cloisons réglable** (`25 %` à `100 %`).
- **Vues caméra rapides**  
  Boutons `Iso`, `Dessus`, `Face` et `Côté` avec transitions fluides dans le viewport 3D.
- **Sauvegarde automatique dans `config/settings.json`**  
  Vos derniers réglages (plateau, géométrie, couleur d'aperçu et préréglage actif) sont enregistrés automatiquement à côté de l'exécutable et restaurés au lancement suivant.
- **Changelog intégré**  
  Cliquez sur le badge **`v1.3`** dans la barre supérieure pour consulter l'historique complet des versions.

### Améliorations & corrections majeures

- **Affichage ultra-net sur Windows (fin du texte flou)**  
  Prise en charge **Per-Monitor DPI v2** (manifeste Win32 + API Win32 + `AutoScaleMode.Dpi`), rendu **ClearType** natif, adaptation dynamique du `devicePixelRatio` WebGL lors d'un déplacement entre écrans et alignement au pixel entier des cotes 3D.
- **Géométrie empilable renforcée**  
  Rampe calibrée à **45,0° exact** (imprimable sans supports) et épaisseur de paroi conservée intégralement au coin du fond intérieur.
- **Export `.3MF` et cotes 3D du bec verseur**  
  Centrage exact de la boîte englobante sur le plateau PrusaSlicer (compense le dépassement `+X` du bec, y compris près des limites Prusa XL) et lignes de cote 3D alignées.
- **Précision & fiabilité**  
  Correction du calcul de capacité en `mL` avec cloisons + fort congé intérieur, validation clavier via la touche `Entrée` dans le `.EXE`, sauvegarde forcée à la fermeture (`beforeunload` / `pagehide`) et indicateur visuel ambre lorsque les dimensions ne permettent pas `Bec verseur` ou `Empilable`.
- **Interface allégée**  
  Retrait de la carte « Mes configurations » (la sauvegarde automatique dans `config/settings.json` reste active) et nom d'exécutable versionné `Bac3D_Studio_v1.3.exe`.

### Installation & utilisation (Windows portable)

1. Copiez **`Bac3D_Studio_v1.3.exe`** dans le dossier de votre choix (ou sur une clé USB).
2. Double-cliquez sur **`Bac3D_Studio_v1.3.exe`** : l'application s'ouvre en plein écran, 100 % hors-ligne.
3. Le sous-dossier `config/settings.json` est créé automatiquement au premier lancement pour mémoriser vos paramètres.

#### Prérequis
- **Windows 10 ou Windows 11** (64 bits ou 32 bits).
- **Microsoft Edge WebView2 Runtime** (préinstallé sur Windows 11 et la majorité des PC Windows 10 ; repli automatique en mode fenêtre Edge/Chrome s'il est absent).

#### Mise à jour depuis une version antérieure (`v1.0` – `v1.2`)
- Remplacez l'ancien `Bac3D_Studio.exe` par **`Bac3D_Studio_v1.3.exe`**.
- Les anciens fichiers `config/presets.json` ne sont plus nécessaires et peuvent être supprimés ; `config/settings.json` reste compatible.

---

## v1.2 — 2026-11-23

### Changements
- Suppression du sélecteur de type de filament (PP / PETG / ASA / TPU) ainsi que de l'estimation de poids et de coût (gérés directement dans PrusaSlicer).
- Simplification de la barre d'informations inférieure et du guide rapide d'export résine.

---

## v1.1 — 2026-11-23

### Améliorations & Corrections
- **Maillage 3D** : correction de la topologie pour `cornerRadius = 0` ou très faible, découpe exacte des cloisons sur les coins arrondis et cohérence du rebord supérieur.
- **Performances WebGL / React** : séparation des recalculs de géométrie et des mises à jour de matériau en place, ombres adaptées aux plateaux Prusa MK4 et XL+, et libération complète des buffers GPU.
- **Saisie & fenêtre native** : saisie numérique fluide au clavier sans blocage de frappe, amortissement `OrbitControls` dans la version `.EXE`, et ouverture maximisée au lancement.

---

## v1.0 — 2026-11-22

### Première version
- Générateur paramétrique 3D de bacs et moules pour résine époxy (formes Rectangulaire, Carré, Rond).
- Angle de dépouille, rebord supérieur, chanfrein inférieur de 1re couche et compartiments internes.
- Visualisation 3D interactive (transparence, filaire, cotation 3D, aperçu couleurs, plateaux Prusa MK4 / XL+).
- Exports `.3MF` (centré plateau PrusaSlicer) et `.STL` binaire 100 % étanches (*manifold*).
- Packaging portable Windows WebView2 100 % hors-ligne (`.EXE` autonome).
