# Bac3D Studio v1.5.4 — Notes de version

Bac3D devient installable et fonctionne hors ligne, sans rien changer à la génération d'un bac. Et la barre d'outils perd un bouton qui n'avait pas sa place.

## Version web installable

L'application peut désormais s'installer depuis le navigateur : elle obtient une icône, s'ouvre dans sa propre fenêtre, sans barre d'adresse, et **fonctionne hors ligne après la première visite**. Tout est mis en cache au premier chargement, y compris le moteur de géométrie — un bac déjà généré se rouvre et s'exporte sans réseau.

Rien à installer, rien à compiler : le navigateur fait le travail.

## Mise à jour quand vous le décidez

Une nouvelle version ne remplace jamais celle en cours sans prévenir. Un bandeau discret apparaît en bas de l'écran :

> Nouvelle version disponible — **Recharger** · ignorer

Si vous êtes en train de régler une cote ou d'exporter un `.STL`, rien ne bouge : la mise à jour attend. Elle s'applique quand vous cliquez, ou au prochain démarrage si vous ignorez le bandeau.

## Le bouton « Télécharger .EXE » disparaît

Il ne faisait pas ce que son nom suggérait. Il générait une archive contenant l'hôte C# et un script `Creer_Bac3D_Portable.bat`, à compiler soi-même avec les outils .NET — un kit de fabrication, présenté comme un téléchargement.

Il avait surtout un défaut plus gênant : l'application de bureau charge la même page que la version web. Le bouton y réapparaissait donc, et proposait de recompiler le programme déjà en cours d'exécution.

Le générateur d'hôte portable n'est pas supprimé pour autant : il reste disponible dans le code, hors de l'interface.

## Compatibilité

Aucun changement pour la géométrie, les presets, les imprimantes enregistrées, les exports `.STL` / `.3MF` ni la découpe en deux pièces. Les réglages enregistrés dans un navigateur le restent.

La version Windows est fournie à part, comme avant.
