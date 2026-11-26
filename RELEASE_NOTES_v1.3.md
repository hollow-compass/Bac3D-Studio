# Notes de version — Bac3D Studio v1.3

**Date de sortie :** 24 novembre 2026  
**Exécutable Windows portable :** `Bac3D_Studio_v1.3.exe` (`1,71 Mo`, 100 % hors-ligne, WebView2 natif)

---

## Points forts de la version 1.3

**Bac3D Studio v1.3** apporte des outils dédiés à la **coulée résine époxy** et au **rangement imprimé en 3D** (Prusa MK4 / MK4S et XL+), un rendu natif **haute netteté** sur les écrans Windows HiDPI, ainsi que plusieurs corrections géométriques et ergonomiques.

### Nouveautés principales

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

---

## Améliorations & corrections majeures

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

---

## Installation & utilisation (Windows portable)

1. Copiez **`Bac3D_Studio_v1.3.exe`** dans le dossier de votre choix (ou sur une clé USB).
2. Double-cliquez sur **`Bac3D_Studio_v1.3.exe`** : l'application s'ouvre en plein écran, 100 % hors-ligne.
3. Le sous-dossier `config/settings.json` est créé automatiquement au premier lancement pour mémoriser vos paramètres.

### Prérequis
- **Windows 10 ou Windows 11** (64 bits ou 32 bits).
- **Microsoft Edge WebView2 Runtime** (préinstallé sur Windows 11 et la majorité des PC Windows 10 ; repli automatique en mode fenêtre Edge/Chrome s'il est absent).

### Mise à jour depuis une version antérieure (`v1.0` – `v1.2`)
- Remplacez l'ancien `Bac3D_Studio.exe` par **`Bac3D_Studio_v1.3.exe`**.
- Les anciens fichiers `config/presets.json` ne sont plus nécessaires et peuvent être supprimés ; `config/settings.json` reste compatible.

---

Pour l'historique exhaustif depuis la v1.0, consultez [CHANGELOG.md](./CHANGELOG.md).
