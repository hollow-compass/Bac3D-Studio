# Bac3D Studio v1.5.7 — Notes de version

Correctif de lisibilité. **Aucun changement de géométrie, d'export ni de disposition** : les fichiers produits et les réglages enregistrés sont identiques.

## Le problème

Deux défauts cumulés rendaient l'interface fatigante sur un grand écran :

1. Les tailles de texte étaient figées en **pixels absolus** (`10px`, `11px`) : elles ne suivaient ni la taille de la fenêtre ni la mise à l'échelle Windows.
2. Le plancher typographique était bas — 8 à 11 px pour les libellés, les en-têtes de section et les valeurs secondaires.

Sur un écran 4K à 150 %, la fenêtre fait 2 560 px de large mais le texte restait à 10 px : un sixième de la hauteur d'un écran classique pour la même information.

## Ce qui change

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

## Comment c'est vérifié

Les mesures sont prises dans des cadres de largeur imposée chargeant le bundle livré — pas sur le serveur de développement — et les valeurs du tableau sont lues dans le navigateur (`font-size` calculée), pas estimées.

## Ce qui ne change pas

Réglages enregistrés, préréglages, géométrie, capacité résine, découpe et clés trapézoïdales, exports `.STL` / `.3MF` : inchangés. La disposition en quatre zones, la feuille basse sous 768 px et le dialogue de pré-vol de la v1.5.6 restent tels quels.

## Compatibilité

Aucune action de votre part. La version web installable et le pack portable Windows restent fournis comme avant.
