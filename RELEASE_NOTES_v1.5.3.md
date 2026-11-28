# Bac3D Studio v1.5.3 — Notes de version

Correctifs de la découpe en deux pièces : les clés d'assemblage sont désormais calées sur la paroi réelle du bac, et elles ne peuvent plus être exportées détachées.

## Découpe : les clés suivent la paroi

La position des clés était calculée à partir de la demi-empreinte globale du bac, ce qui n'est exact que pour une paroi plane. Sur un **bac rond découpé hors du diamètre** ou près d'un **coin arrondi**, la paroi est plus proche du centre que cette valeur : les clés traversaient la paroi et ressortaient du bac (jusqu'à **14 mm** de débordement mesuré sur un godet de 90 mm coupé à 40 mm du centre), ou se retrouvaient détachées.

La position est maintenant mesurée sur la **paroi extérieure locale au plan de coupe**, aux deux extrémités de l'empreinte de la clé. Elle est aussi bornée par la paroi intérieure : si la clé ne peut pas pénétrer la paroi d'au moins **0,4 mm**, elle n'est pas posée et la coupe reste lisse. Cela couvre les parois fines (0,8 à 1,2 mm), les bords des formes rondes et les coins très arrondis.

## Découpe : plus de clé flottante

La clé mâle recouvre désormais sa propre pièce de **0,2 mm** au lieu de n'être liée qu'en contact de face au plan de coupe : l'union est volumique et fiable, quel que soit l'endroit de la découpe. Le logement femelle conserve son jeu de 0,1 à 0,5 mm en largeur et gagne 0,2 mm en profondeur.

Contrôles effectués sur 23 configurations (4 préréglages, les deux axes, parois de 0,8 à 2,2 mm, godet rond à 0, ±20 et ±40 mm, coins de rayon 40 mm, bec verseur, cloisons 3×3, empilable) : les deux pièces sont `NoError` chez Manifold, ne contiennent **aucun composant flottant**, ne dépassent **jamais** de la paroi et leur intersection est **vide** — chaque clé entre dans son logement.

## Ce qui change dans les exports

- **STL / 3MF d'une pièce** : géométrie inchangée.
- **Découpe** : la clé mâle est décalée de 0,2 mm vers sa pièce (recouvrement) ; les clés sont omises sur les parois trop fines et près du bord des formes rondes ou des grands congés. Les pièces déjà imprimées avec la v1.5.2 restent compatibles : le jeu d'assemblage ne diminue pas.

## Documentation & outillage

- Les recettes de recherche de `codemap.md` utilisent les extensions et les dossiers réellement présents dans le projet (fini `src\*.js` et le dossier `electron` inexistant) ; correction faite dans le moteur partagé `I:\IA Apps\.codemap\codemap-engine.cjs`, donc reprise par les autres projets à leur prochaine synchronisation.
- `tsconfig.json` active `strict` (le code était déjà conforme).
- `AGENTS.md` documente la nouvelle règle de positionnement des clés et les contrôles à faire après toute modification de `manifoldSplit.ts`.

## Mise à niveau

Les réglages existants sont conservés. Aucun changement de version de format n'est nécessaire : `config/settings.json` reste lisible tel quel.
