# Changelog — Bac3D Studio

Toutes les évolutions notables de **Bac3D Studio** sont documentées dans ce fichier.

## [1.6.0] — 2026-12-12

### Internationalisation
- **Interface bilingue FR/EN** : moteur i18n typé (`src/lib/i18n/`), dictionnaires par domaine, sélecteur `FR | EN` dans l'en-tête ; la langue est persistée dans `config/settings.json` / localStorage et appliquée dès le premier rendu (aucun flash en mode WebView2).
- **Couverture complète** : en-tête, inspecteur, barre d'état, viewport 3D, dialogues, notifications, messages d'erreur de découpe et écran de secours ; noms de préréglages et couleurs de filament traduits à l'affichage.
- **Exports** : `xml:lang` du 3MF (`fr-FR` / `en-US`) et suffixes de découpe (`_coupe`/`_split`, `_pieces`/`_parts`) suivent la langue ; cotes des noms de fichiers inchangées.
- **Contenu du changelog** : les entrées historiques restent en français (source `CHANGELOG.md`) ; seul le cadre du modal est traduit.
- **Tests** : nouveau `i18n.test.ts` (parité FR/EN, unicité des clés, interpolation, bascule, données traduites) et vérification du `xml:lang` 3MF. Suite : 7 fichiers, 118 tests.

## [1.5.9] — 2026-12-07

### Interface
- **Colonne de gauche explicite** : en-tête « Réglages du bac » et onglets horizontaux libellés (Forme, Parois, Résine, Cloisons, Découpe) à la place du rail d'icônes muettes ; l'infobulle conserve le libellé long.
- **Bascules nommées** : « Cotes » (Extérieur/Intérieur) et « Forme » (Rectangulaire/Carré/Rond) remplacent deux segments anonymes séparés par un point médian.
- **Accessibilité** : sémantique de tabulation (`tablist`/`tab`/`tabpanel`), `aria-selected`, `aria-controls`, tabindex glissant (une seule tabulation active) et navigation clavier ←/→/Début/Fin ; `role=group` et `aria-pressed` sur les bascules et les préréglages.
- **Divers** : « Modèles prêts à l'emploi » remplace « 1 clic ». Bundle hors-ligne et copie Pages régénérés.

## [1.5.8] — 2026-12-07

### Découpe
- **Maillage non fermé refusé avant découpe** : `splitClosedMesh` contrôle le statut Manifold du bac, des deux pièces issues du plan et des unions de clés. Un maillage invalide lève « Maillage non fermé (…) : découpe annulée » au lieu de produire un export douteux.
- **Clés manquantes signalées** : la découpe retourne `{ parts, keyStatus, notice }`. Quand aucune clé ne peut être ancrée (paroi trop fine, plan trop près du bord), le panneau Découpe affiche « Coupe lisse : aucune clé ne peut être ancrée à ce plan… » au lieu de laisser croire à une coupe à clés.
- **Tests** : rejet d'un maillage ouvert, coupe lisse sans clé (paroi de 1 mm), statut des clés sur le cas nominal, deux axes conservés.

### Robustesse de l'interface
- **Génération protégée** : une exception de `generateBinTriangles` conserve le dernier maillage valide (vue 3D, stats et exports restent cohérents), affiche un bandeau d'erreur persistant avec « Réinitialiser les paramètres », et bloque les trois exports tant que la géométrie échoue.
- **Filet de sécurité global** : `ErrorBoundary` autour de l'application — écran de secours avec *Recharger l'application* et *Réinitialiser les réglages* au lieu d'une page blanche.
- **Stats de secours** : au tout premier rendu en échec, `computeMeshStats(INITIAL_CONFIG, [])` garde la barre d'état et le pré-vol cohérents.

### Réglages persistés
- **Schéma versionné** : `SETTINGS_SCHEMA_VERSION = 2`, écrit dans `config/settings.json` (EXE) et le stockage du navigateur, lu au chargement et migré par une table cumulative (`SETTINGS_MIGRATIONS`). Un fichier sans version est traité comme v1 ; une version future est chargée avec validation tolérante.
- **Validation stricte** : `splitEnabled` n'accepte plus qu'un booléen ; chaque champ invalide retombe individuellement sur sa valeur par défaut, sans invalider le reste.

### Tests et outillage
- **Étanchéité du maillage** : nouveau `geometry.watertight.test.ts` — 14 configurations (4 préréglages, 3 formes, cloisons 2×2 et 3×1, bec verseur, empilable, dépouille/congé/lèvre/cotes intérieures, 360³, 10³) passées au vrai noyau Manifold. Toutes fermées : aucune union booléenne des cloisons n'est nécessaire, le risque est couvert par un test.
- Suite complète : 6 fichiers, 104 tests. Bundle hors-ligne et copies Pages régénérés.

## [1.5.7] — 2026-12-01

### Lisibilité
- **Tailles de texte en `rem`** : les 43 tailles encore figées en pixels (`text-[8px]` … `text-[11px]`) suivent désormais la taille de base de la page au lieu d'être absolues.
- **Plancher typographique relevé d'un cran**, partout et quelle que soit la taille d'écran : 8 → 9 px, 9 → 10, 10 → 11, 10,5 → 11,5, 11 → 12. Les libellés de section passent de 10 à 11 px, même sur un écran classique.
- **Grands écrans** : la base grandit par paliers — 18 px dès 1 920 px de large, 20 px dès 2 560, 22 px dès 3 200. En 4K à 150 % de mise à l'échelle, un libellé qui mesurait 10 px en mesure 13,75 ; à 100 %, 15,1.
- **Panneau proportionnel** : `380 px` à 1 000 px de large, `477` en 1 920, `530` en 2 560, `583` en 3 840 — exprimé en `rem`, il suit la même échelle que le texte. La pastille de compatibilité plateau est traitée de la même façon.
- Bundle hors-ligne et EXE régénérés ; mesures faites sur le bundle livré, pas sur le serveur de développement.

### Documentation
- **Notes de version réunies** : les dix fichiers `RELEASE_NOTES_v<version>.md` fusionnent en un document unique `RELEASE_NOTES.md` (`v1.0` → `v1.5.7`), référencé par `prepare-release.mjs`, le README et la page de présentation.

## [1.5.6] — 2026-12-01

### Interface
- **Disposition en quatre zones** : en-tête, rail d'icônes, inspecteur à une section, scène 3D. `InspectorPanel.tsx` passe de 695 à 119 lignes ; les contrôles sont répartis dans `src/components/inspector/` (cotes épinglées, préréglages, et cinq sections : forme, parois, résine, compartiments, découpe).
- **Bandeau de cotes épinglé** : longueur, largeur et hauteur restent visibles quelle que soit la section, avec les bascules Extérieur/Intérieur et Rectangulaire/Carré/Rond. Les préréglages passent en deux colonnes pour rester lisibles.
- **Découpe déplacée dans le panneau** : le bandeau pleine largeur qui s'insérait entre l'en-tête et la scène est supprimé ; l'activer ne fait plus sauter la mise en page ni réduire la hauteur de la vue 3D.
- **Dialogue de pré-vol avant export** : `ExportDialog.tsx` remplace `window.confirm`. Il liste quatre contrôles (maillage fermé, coordonnées finies, triangles dégénérés, compatibilité plateau) avec leur niveau. Un maillage non fermé **bloque** l'export ; une indisponibilité du contrôle WASM reste un simple avertissement. La confirmation de dépôt hors plateau de la découpe utilise le même dialogue.
- **Barre d'état de 32 px** : `StatsBar.tsx` (89 lignes) cède la place à `StatusBar.tsx`. Métriques condensées, compatibilité plateau à trois niveaux — *tient* / *proche limite* (< 10 % de marge) / *dépassement* — avec marge chiffrée, et état d'enregistrement visible.
- **Deux colonnes dès 768 px** (au lieu de 1024 px) : sur une fenêtre de 1 000 px de large, l'inspecteur restait pleine largeur et repoussait la vue 3D sous la ligne de flottaison. Mesuré : panneau 380 px, scène 561 px.
- **Feuille basse sous 768 px** : l'inspecteur devient une feuille fixe repliable au-dessus de la barre d'état, avec le rail d'icônes à l'horizontale ; la vue 3D conserve la hauteur.
- **Actions secondaires regroupées** : pivoter X↔Y, imprimante personnalisée et réinitialiser passent dans un menu de l'en-tête ; les quatre exports restent groupés.

### Imprimantes
- **13 modèles 2025-2026 ajoutés** (catalogue 19 → 32) : Prusa CORE One L ; Bambu P2S, H2S, H2D ; Creality Ender-3 V3 Mega, K2, K2 Pro, Ender-5 Max ; Anycubic Kobra S1 Max ; Elegoo Centauri Carbon 2 ; QIDI Plus5, Max4 ; Sovol M1D.
- **19 modèles existants revérifiés** contre les fiches constructeur : aucune cote erronée, aucun retrait.
- Volontairement écartés faute de donnée officielle exploitable : Creality K3 (volume non publié), Anycubic Kobra 3 V2 (sources contradictoires), Bambu H2C (annoncé sans fiche), Elegoo OrangeStorm Giga (disponibilité incertaine). Le H2D est stocké à 325×320×325 (configuration mono-buse) : en double buse, le plateau total est 350×320×325.

### Documentation & outillage
- Notes de version de la v1.5.6 ajoutées ; `README.md`, `AGENTS.md`, `index.html` et le changelog intégré à l'application alignés sur la version.
- Bundle hors-ligne régénéré (`public/Bac3D_Studio_Offline.html`).

## [1.5.5] — 2026-11-29

### Maintenance
- **Dépendances** : `lucide-react` `0.546` → `1.84` (majeur ; les 12 icônes utilisées existent toujours), `vite` `8.3` → `8.4`, `@types/react` `19.3.0` → `19.3.3`, `@types/node` `22.14` → `22.20.7` (branche Node 22 conservée).
- Bundle hors-ligne et build régénérés sur ces versions. Aucun changement de géométrie, d'export ni d'interface.

## [1.5.4] — 2026-11-29

### Ajouts
- **Version web installable (PWA)** : l'application s'installe depuis le navigateur, s'ouvre sans barre d'adresse et fonctionne **hors ligne** après la première visite (service worker, précache de 16 ressources, environ 964 Ko).
- **Mise à jour proposée, jamais imposée** : un bandeau « Nouvelle version disponible » apparaît avec *Recharger* ou *ignorer*. Aucun rechargement ne se déclenche pendant une saisie ou un export.

### Modifications
- **Barre d'outils — bouton « Télécharger .EXE » retiré** : il ne téléchargeait pas l'application, mais un kit de compilation (hôte C# WebView2 et `Creer_Bac3D_Portable.bat`, nécessitant `csc.exe`). Il réapparaissait de surcroît dans l'application de bureau, qui charge la même page : il proposait de recompiler le programme en cours d'exécution.
- **`windowsPackager.ts` conservé**, toujours exposé par `bac3dCore` : la génération d'un hôte portable reste possible hors interface.

### Documentation & outillage
- `index.html` : `theme-color` et `apple-touch-icon` ajoutés, pour l'installation sur iOS.
- `vite.config.ts` : `vite-plugin-pwa` en mode `prompt` avec `injectRegister: false` ; l'enregistrement est fait à la main dans `src/pwa.ts`, ce qui permet de le désactiver sous WebView2 et dans le bundle autonome.
- Bundle hors-ligne régénéré, sans le bouton.

## [1.5.3] — 2026-11-28

### Corrections
- **Découpe — position des clés** : la clé est calée sur la paroi extérieure **locale au plan de coupe** (mesurée aux deux extrémités de son empreinte) et non plus sur la demi-empreinte globale. Sur un bac rond découpé hors du diamètre ou près d'un coin arrondi, les clés traversaient la paroi et débordaient du bac (jusqu'à 14 mm sur un godet Ø90 coupé à 40 mm du centre).
- **Découpe — clés flottantes** : les clés sont omises quand la paroi ne permet pas un ancrage d'au moins `MIN_KEY_EMBED` (0,4 mm) — paroi fine (0,8 à 1,2 mm) ou bord de forme ronde/coin très arrondi — au lieu d'être exportées en composants détachés (`NoError` mais `decompose()` > 1).
- **Découpe — union fiable** : la clé mâle recouvre sa propre pièce de `KEY_ROOT_OVERLAP` (0,2 mm) au lieu d'un simple contact de face au plan de coupe ; le logement femelle gagne 0,2 mm de profondeur (jeu axial).
- **Vérifications** : 23 configurations contrôlées (deux axes, presets, parois 0,8–2,2 mm, rond à 0/±20/±40 mm, coins r40, bec verseur, cloisons 3×3, empilable) — aucune clé hors paroi, aucun composant flottant, `intersection(piece1, piece2) = 0`.

### Documentation & outillage
- **Recettes du codemap** : extensions et dossiers déduits du projet (fini `src\*.js` et le dossier `electron` inexistant) ; correction dans le moteur partagé du codemap, copie du projet identique au bit près.
- **`tsconfig.json`** : `strict` activé (le code était déjà strict-clean) ; `public/Bac3D_Studio_Offline.html` documenté comme versionné.
- **Documentation** : rôles `codemap.config.json` corrigés (plus de « poids » ni de champ « filament »), invariant de positionnement des clés réécrit, procédure de vérification de `manifoldSplit.ts` complétée dans `AGENTS.md`.

## [1.5.2] — 2026-11-25

### Performance
- **Curseurs et champs numériques** : la valeur n'est plus appliquée à chaque événement de souris. Les commits sont coalescés (90 ms pour les curseurs, 250 ms pour la saisie clavier) et appliqués immédiatement au relâchement ; le curseur et la valeur affichée suivent la souris sans latence.
- **Maillage 3D** : l'extraction des arêtes a été réécrite (résultat bit-à-bit identique à `three.js`, vérifié sur 4 préréglages et 300 maillages aléatoires). La reconstruction passe de 6,1 à 2,1 ms sur le bac par défaut et de 10,3 à 3,5 ms sur le godet rond, soit **2,8× à 2,9× plus rapide**.
- **Aperçu de découpe** : il ne clignote plus (l'aperçu précédent reste affiché tant que le nouveau n'est pas prêt) et une seule coupe Manifold est exécutée à la fois : les calculs ne s'empilent plus.
- **Couleur, X-ray et filaire** : les matériaux sont désormais mis à jour en place, sans reconstruction du maillage (13 à 21 ms économisés par clic).
- **Rendu logiciel** : la boucle de synchronisation passe de 5 ms à une frame (`requestAnimationFrame`) et les cotes projetées ne sont écrites dans le DOM que lorsque leur valeur change.
- **Exports** : la coupe n'est plus recalculée si l'aperçu correspond, la mise en page n'est plus calculée deux fois, et le contrôle avant export ne fait plus deux passes avec copie de chaque triangle.
- **Géométrie 3D différée** : les maillages intermédiaires d'un glissement de curseur sont fusionnés avant reconstruction.

### Sécurité
- **Téléchargement du pont WebView2** : le paquet NuGet `Microsoft.Web.WebView2 1.0.4370.26` est vérifié par empreinte SHA-256 avant extraction. En cas d'écart, le paquet est rejeté et aucune DLL non vérifiée n'est compilée dans l'exécutable (repli automatique sur le mode Edge/Chrome).
- **Script de compilation** : le script PowerShell temporaire porte un nom unique (GUID) au lieu d'un nom fixe et prévisible.
- **HTML embarqué** : son intégrité est contrôlée par SHA-256 à chaque démarrage, et non plus par la seule taille et la date de modification.
- **Réglages persistés** : les imprimantes personnalisées sont validées (fabricant textuel, volumes de 0 à 2000 mm, 100 entrées maximum). Un fichier de réglages falsifié ne peut plus briquer l'application au démarrage ni neutraliser les avertissements de dépassement de plateau.
- **Recherche d'imprimante** : plus aucune résolution par la chaîne de prototypes (`__proto__`, `constructor`).
- **Version applicative** : assainie avant interpolation dans les scripts C#/PowerShell/batch générés.
- **Serveur de développement** : il n'écoute plus que sur `localhost` par défaut ; l'exposition au réseau passe par `npm run dev:lan`.
- **Dépendances** : `resolved` et `integrity` (SHA-512) ajoutés aux 52 entrées du lockfile qui en étaient dépourvues.

## [1.5.1] — 2026-11-25

### Corrections
- **Découpe sur l'axe X** : le profil de clé était orienté dans le mauvais sens, la section traversante devenait vide et la coupe échouait avec « Le plan de coupe doit traverser le bac ». Les deux axes (X et Y) produisent maintenant deux pièces/manifold.
- **Clés d'assemblage** : leur position est recalée sur la paroi extérieure à leur hauteur (marge de 0,8 mm). Elles ne débordent plus hors du bac et ne percent plus la paroi au niveau du plan de joint.
- **Export 3MF de la coupe** : les deux pièces sont disposées le long du plan de coupe (au lieu d'être doublées sur la plus grande dimension) puis recentrées sur la boîte englobante réelle. Une confirmation est demandée si l'empreinte dépasse le plateau.
- **Centrage 3MF** : le centrage utilise la boîte englobante réelle, ce qui supprime le décalage de 12,6 mm sur les modèles à bec verseur.
- **Position du plan de coupe** : recalée automatiquement quand les cotes changent, bornée sur l'enveloppe réelle du bac (y compris en mode cotes intérieures) et revalidée au chargement des réglages.
- **Aperçu de découpe** : les arêtes du bac entier ne sont plus superposées aux pièces coupées lors d'un changement de couleur, de transparence ou de filaire.
- **Option « empilable »** : la dépouille et le rebord saisis sont mémorisés puis restaurés à la désactivation.
- **Réglages** : un identifiant d'imprimante inconnu (modèle retiré) retombe sur l'imprimante par défaut au lieu de laisser le sélecteur vide.

### Documentation & outillage
- Titre et métadonnées de `index.html` alignés sur la version courante.
- `prepare-release.mjs` déduit le fichier de notes de version de `APP_VERSION` au lieu d'un nom figé.
- **Compilation Windows** : la version d'assemblage .NET est normalisée (`1.5.1` → `1.5.1.0`). Un numéro de version à trois composantes produisait `1.5.1.0.0`, refusé par `csc.exe` (CS0647) : l'exécutable ne compilait plus.

## [1.5] — 2026-11-24

### Nouveautés
- **Catalogue multi-fabricants** : Prusa, Bambu Lab, Creality, Anycubic, Elegoo, QIDI et Sovol ; dimensions du plateau liées au modèle sélectionné.
- **Imprimantes personnalisées** : fabricant, modèle et volume XYZ persistés avec les réglages.
- **Contrôle avant export** : dépassements XYZ et vérification du maillage Manifold, avec choix de poursuivre ou d'annuler.
- **Découpe verticale** : aperçu 3D dynamique, pièces assemblées ou séparées, clés trapézoïdales, axe et position réglables, jeu de 0,1 à 0,5 mm ; export 3MF et ZIP des STL.
- **Chargement différé** du viewport 3D ; ressources Manifold intégrées au pack local.

### Compatibilité
- Les identifiants historiques `mk4` et `xl` sont conservés pour restaurer les réglages précédents.
- Le bundle web d'entrée est séparé du viewport 3D pour rester sous 500 kB (hors chunk chargé à la demande).

## [1.4] — 2026-11-24

### Améliorations & Corrections
- **Calcul de capacité** : intégration adaptative des sections pour une estimation plus précise tenant compte de la dépouille, du congé, du bec verseur et des cloisons.
- **Sécurité WebView2** : navigation limitée au document HTML local embarqué et validation de la source des messages reçus par l’hôte.
- **Build portable reproductible** : version WebView2 épinglée à `1.0.4370.26` et remplacement de l’exécutable uniquement après compilation réussie.
- **Validation des exports** : STL et 3MF avec cloisons et congé chargés dans PrusaSlicer 2.9.7 et signalés *manifold*.
- **Exécutable** : nouvelle version portable `Bac3D_Studio_v1.4.exe`.

## [1.3] — 2026-11-24

### Nouveautés
- **Calculateur de capacité intérieure (mL)** : estimation du volume utile par intégration adaptative, tenant compte de la dépouille, du congé intérieur, du bec verseur et des cloisons, avec curseur de niveau de coulée (`10–100 %`, raccourcis `50 / 75 / 85 / 100 %`).
- **Congé intérieur au fond (`0–10 mm`)** : arc tangent G1 pour faciliter le démoulage résine et le nettoyage.
- **Options géométriques métier** : mode **cotes intérieures / extérieures** (`Int. / Ext.`), **bec verseur** lisse (mode Rond), **pied empilable à 45° sans supports**, et **hauteur des cloisons réglable** (`25–100 %`).
- **Vues caméra rapides** (`Iso`, `Dessus`, `Face`, `Côté`) avec transitions fluides dans la scène 3D.
- **Persistance automatique** des réglages dans `config/settings.json` à côté de l'exécutable portable (et `localStorage` en version web).
- **Exécutable versionné** `Bac3D_Studio_v1.3.exe` avec icône multi-résolution (`16–256 px`) embarquée.
- **Fenêtre Changelog intégrée** accessible d'un clic sur le badge `v1.3` dans l'en-tête.

### Améliorations & Corrections
- **Correction du texte flou sous Windows** : activation de **Per-Monitor DPI v2** (manifeste Win32 + API Win32 + `AutoScaleMode.Dpi`), rendu natif **ClearType**, mise à jour dynamique du `devicePixelRatio` WebGL en multi-écran et arrondi au pixel entier des cotes 3D projetées.
- **Mode Empilable corrigé** : rampe exacte à **45,0°** sans supports et épaisseur de paroi préservée sans étranglement au coin du fond intérieur.
- **Bec verseur corrigé** : centrage exact de la boîte englobante à l'export `.3MF` (plus de débordement plateau sur Prusa XL) et lignes de cote 3D asymétriques alignées.
- **Capacité en mL corrigée** avec cloisons + congé intérieur (suppression des cloisons fantômes hors section).
- **Fiabilité de la persistance** : sauvegarde immédiate à la fermeture (`beforeunload` / `pagehide`), restauration du préréglage actif, isolation de `config/settings.json` face au cache `localStorage`, et extraction HTML à horodatage exact.
- **Ergonomie** : validation au clavier par `Entrée` sur les champs numériques du `.EXE`, indication visuelle ambre lorsque `Bec verseur` ou `Empilable` ne peut pas s'appliquer aux dimensions choisies, et suppression de la section « Mes configurations » pour alléger l'interface.

---

## [1.2] — 2026-11-23

### Changements
- Suppression du sélecteur de type de filament (PP / PETG / ASA / TPU) ainsi que de l'estimation de poids et de coût (gérés directement dans PrusaSlicer).
- Simplification de la barre d'informations inférieure et du guide rapide d'export résine.

---

## [1.1] — 2026-11-23

### Améliorations & Corrections
- **Maillage 3D** : correction de la topologie pour `cornerRadius = 0` ou très faible, découpe exacte des cloisons sur les coins arrondis et cohérence du rebord supérieur.
- **Performances WebGL / React** : séparation des recalculs de géométrie et des mises à jour de matériau en place, ombres adaptées aux plateaux Prusa MK4 et XL+, et libération complète des buffers GPU.
- **Saisie & fenêtre native** : saisie numérique fluide au clavier sans blocage de frappe, amortissement `OrbitControls` dans la version `.EXE`, et ouverture maximisée au lancement.

---

## [1.0] — 2026-11-22

### Première version
- Générateur paramétrique 3D de bacs et moules pour résine époxy (formes Rectangulaire, Carré, Rond).
- Angle de dépouille, rebord supérieur, chanfrein inférieur de 1re couche et compartiments internes.
- Visualisation 3D interactive (transparence, filaire, cotation 3D, aperçu couleurs, plateaux Prusa MK4 / XL+).
- Exports `.3MF` (centré plateau PrusaSlicer) et `.STL` binaire 100 % étanches (*manifold*).
- Packaging portable Windows WebView2 100 % hors-ligne (`.EXE` autonome).
