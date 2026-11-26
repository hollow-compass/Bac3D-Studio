# Bac3D Studio v1.5 — Notes de version

## Imprimantes multi-fabricants

Choisissez un fabricant puis un modèle parmi les catalogues Prusa, Bambu Lab, Creality, Anycubic, Elegoo, QIDI et Sovol. Les volumes XYZ pilotent le plateau 3D, les alertes de compatibilité, le cadrage caméra et le centrage à l'export. Les imprimantes ajoutées manuellement sont sauvegardées avec la configuration. Les identifiants `mk4` et `xl` des paramètres existants restent reconnus.

## Contrôle et découpe

Avant un export, Bac3D Studio signale les dépassements XYZ et demande confirmation en cas de triangles invalides ou d'un maillage que Manifold ne peut pas charger comme solide fermé. Ces alertes restent non bloquantes.

Le panneau **Découpe en deux pièces** affiche maintenant l'aperçu 3D de la coupe. Choisissez un plan vertical X ou Y, sa position, le jeu des clés trapézoïdales (`0,1–0,5 mm`, défaut `0,25 mm`) et l'affichage des pièces assemblées ou écartées. Les exports de découpe produisent un 3MF avec les deux volumes espacés sur le plateau et un ZIP contenant un STL pour chaque pièce.

## Chargement et fonctionnement hors-ligne

Le viewport Three.js est chargé à la demande. Manifold et son fichier WASM sont embarqués dans le bundle portable ; aucune connexion n'est nécessaire après installation du pack.

## Mise à niveau

Les réglages précédents sont conservés. Les anciennes sélections Prusa `mk4` et `xl` sont automatiquement reprises. Aucune donnée de configuration n'est supprimée.
