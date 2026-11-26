# Notes de version — Bac3D Studio v1.4

**Date de sortie :** 24 novembre 2026  
**Exécutable Windows portable :** `Bac3D_Studio_v1.4.exe` (WebView2 natif, application hors-ligne)

---

## Améliorations & corrections

- **Estimation de capacité résine plus précise**  
  Le volume est estimé par intégration adaptative des sections horizontales, en tenant compte de la dépouille, du congé intérieur, du bec verseur et des cloisons. L’interface indique maintenant une estimation plutôt qu’une valeur exacte.
- **WebView2 renforcé**  
  L’application portable limite la navigation au document HTML local embarqué et vérifie la source des messages avant que l’hôte accède aux réglages.
- **Compilation portable plus fiable**  
  La version NuGet WebView2 `1.0.4370.26` est épinglée. Le nouvel exécutable est compilé séparément et ne remplace la version existante qu’après une compilation réussie.
- **Exports contrôlés**  
  Des exports STL et 3MF comprenant cloisons et congé intérieur ont été chargés dans PrusaSlicer 2.9.7 et signalés *manifold*.

## Application Windows portable

Lancez `release/Bac3D_Studio_v1.4.exe`. L’application reste hors-ligne et requiert le runtime Microsoft Edge WebView2 ; si WebView2 ne peut pas démarrer, le lanceur tente le navigateur installé.

Pour l’historique des versions, consultez [CHANGELOG.md](./CHANGELOG.md). Les notes de la version précédente restent disponibles dans [RELEASE_NOTES_v1.3.md](./RELEASE_NOTES_v1.3.md).
