# Bac3D Studio v1.5.1 — Notes de version

Patch corrective : la découpe en deux pièces est de nouveau pleinement fonctionnelle et l'export de la coupe produit une mise en page exploitable sur le plateau.

## Découpe : les deux axes fonctionnent

Dans la v1.5, le profil de la clé trapézoïdale était décrit dans le sens horaire pour le plan vertical X. La section traversante résultante était vide : la coupe échouait systématiquement avec le message « Le plan de coupe doit traverser le bac » et l'aperçu 3D restait vide. L'axe Y n'était pas concerné.

Le profil est désormais décrit dans le sens anti-horaire dans les deux cas. Vérifié sur le bac par défaut, un bac à dépouille et rebord, un godet rond avec bec verseur, un bac à cloisons, un bac empilable et un petit bac : les deux pièces sont générées, fermées et exploitables par Manifold dans tous les cas.

## Clés d'assemblage rentrées dans le bac

Les clés étaient positionnées à `2,5 mm` du bord, alors qu'elles font `10 mm` de large : elles dépassaient donc de l'enveloppe du bac de 1,35 mm sur les modèles à dépouille (2,5 mm sans dépouille) et la cavité femelle ouvrait la paroi au niveau du plan de joint.

Leur position est maintenant calculée sur la paroi extérieure **à leur hauteur**, diminuée de la demi-largeur de la clé et d'une marge de 0,8 mm : elles restent engagées dans la paroi pour l'auto-alignement, sans jamais dépasser l'enveloppe. Sur les bacs trop courts pour accueillir deux clés, la coupe est réalisée sans clé.

## Export 3MF de la coupe

Les deux pièces étaient décalées côte à côte sur X, quelle que soit l'axe de coupe : l'empreinte résultante doublait la plus grande dimension du bac (357 mm pour un bac de 160 × 110 mm, soit 107 mm hors plateau).

Elles sont désormais disposées le long du plan de coupe, avec 8 mm d'écart, puis l'ensemble est recentré sur le plateau à partir de sa boîte englobante réelle. L'empreinte d'un bac de 160 × 110 mm tombe à 188 × 125 mm (plan X) ou 175 × 139 mm (plan Y), entièrement dans le plateau d'un Prusa MK4S. Une confirmation est demandée si l'empreinte reste supérieure aux dimensions de l'imprimante.

Le centrage des 3MF ne dépend plus d'une compensation analytique réservée au bec verseur : les modèles ronds à bec sont désormais centrés au millimètre (marge 63,21 mm de chaque côté au lieu d'un décalage de 12,6 mm).

## Plan de coupe et réglages

La position du plan de coupe suit désormais les dimensions réelles du bac : elle est recalée automatiquement quand une cote change, bornée sur l'enveloppe (y compris en mode cotes intérieures) et revalidée au chargement des réglages. Un réglage ancien conservant une position hors pièce est ramené dans les limites.

Un identifiant d'imprimante inconnu — modèle retiré du catalogue, ou réglages venus d'une autre installation — retombe sur l'imprimante par défaut au lieu de laisser le sélecteur vide. Les modèles personnalisés restent reconnus.

## Interface

- Aperçu de découpe : les arêtes du bac entier ne sont plus superposées aux pièces coupées après un changement de couleur, de transparence ou de mode filaire.
- Option « empilable » : la dépouille et le rebord saisis sont mémorisés puis restaurés à la désactivation, au lieu d'être définitivement mis à zéro.

## Mise à niveau

Les réglages précédents sont conservés : seule la position du plan de coupe peut être ramenée dans les limites de la nouvelle taille de bac. Aucun autre changement de configuration n'est appliqué.

## Correction de la v1.5

Cette version corrige des défauts de la v1.5 qui affectaient la fonction de découpe ; la v1.5 reste utilisable pour les exports STL et 3MF d'un bac entier.
