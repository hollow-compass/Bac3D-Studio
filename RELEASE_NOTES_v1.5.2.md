# Bac3D Studio v1.5.2 — Notes de version

Patch de performance et de sécurité : l'interface ne saccade plus quand on fait varier les cotes, et la chaîne de compilation du pack portable Windows vérifie ce qu'elle télécharge.

## Performance : les cotes ne saccadent plus

Jusqu'ici, chaque mouvement de souris sur un curseur déclenchait une nouvelle géométrie **et** une reconstruction complète du maillage 3D, à une fréquence pouvant dépasser 60 fois par seconde.

Les curseurs et les champs numériques appliquent désormais la valeur par paliers (90 ms pour un curseur, 250 ms pour une saisie clavier), et l'appliquent immédiatement dès que vous relâchez la souris ou appuyez sur Entrée. **L'affichage, lui, continue de suivre la souris sans aucune latence** : le curseur, la valeur saisie et les libellés (nombre de cases, niveau de coulée, hauteur des cloisons) réagissent à l'instant.

Le maillage 3D a également été allégé : l'extraction des arêtes a été réécrite avec un résultat **bit-à-bit identique** à celui de `three.js` (contrôlé sur 4 préréglages et 300 maillages aléatoires), ce qui divise le temps de reconstruction par 2,8 à 2,9 (de 6,1 à 2,1 ms sur le bac par défaut, de 10,3 à 3,5 ms sur le godet rond).

L'aperçu de découpe ne clignote plus : l'ancienne coupe reste affichée jusqu'à ce que la nouvelle soit prête, et deux calculs Manifold ne se chevauchent plus.

Changer la couleur du filament, la transparence ou le mode filaire met désormais à jour l'affichage **en place**, sans reconstruire la géométrie. Sur un rendu logiciel (machine sans GPU), la boucle d'animation ne réveille plus le processeur toutes les 5 ms.

Les exports sont eux aussi allégés : la coupe n'est plus recalculée quand l'aperçu est déjà à jour, la mise en page n'est plus calculée deux fois, et le contrôle avant export ne recopie plus chaque triangle.

## Sécurité : la chaîne de compilation vérifie ses téléchargements

Le pack portable Windows télécharge le pont WebView2 de NuGet avant de le **compiler dans l'exécutable** livré. Ce téléchargement est maintenant vérifié par empreinte SHA-256 : si le paquet ne correspond pas exactement à la version attendue, il est rejeté, aucune DLL non vérifiée n'atteint le compilateur, et l'application bascule automatiquement sur le mode fenêtre Edge/Chrome. Le même principe s'applique au fichier HTML embarqué, dont l'intégrité est contrôlée à chaque démarrage.

Le script de compilation PowerShell temporaire porte désormais un nom unique, au lieu d'un nom fixe et prévisible dans le dossier temporaire.

Les réglages persistés (`config/settings.json`) sont validés plus strictement : une imprimante personnalisée dont le fabricant n'est pas du texte, ou dont les volumes sont hors bornes, est ignorée au chargement au lieu de faire échouer le démarrage ou de contourner les avertissements de dépassement de plateau.

Le serveur de développement n'écoute plus que sur `localhost` ; l'accès depuis le réseau local reste possible et explicite via `npm run dev:lan`.

## Mise à niveau

Les réglages existants sont conservés : une imprimante personnalisée valide reste utilisable telle quelle. Seuls les enregistrements manifestement invalides sont écartés au chargement.

Cette version ne change ni la géométrie des bacs, ni le contenu des exports STL/3MF : les fichiers produits par la v1.5.1 et par la v1.5.2 sont identiques.
