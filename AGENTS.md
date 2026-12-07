# AGENTS.md - Bac3D Studio

Générateur paramétrique STL/3MF pour résine époxy (coulis à moulage) et bacs de rangement 3D multi-fabricants (v1.5.8).

## Read this first: `codemap.md`

`codemap.md` est l'index de navigation du code : ancres `fichier:ligne` (tâche → où modifier), structure des fichiers volumineux, contrat DOM, invariants métier, recettes de recherche. **Le lire avant d'explorer le dépôt.**

- Régénérer : `node scripts/generate-codemap.cjs` (après toute modif structurelle ; les ancres sont re-localisées à chaque run, la carte ne peut pas dériver).
- Surcharges curées : `codemap.config.json` (rôles, table d'ancrage, invariants).

## Git

- Branche `main`, remote `origin` = `github.com/hollow-compass/Bac3D-Studio` (public). Identité en config **locale** du dépôt (`git config user.name` / `user.email`), pas en global.
- Chaque version livrée est publiée en **GitHub Release** : tag annoté `v<version>` + `Bac3D_Studio_v<version>.exe`, `SHA256SUMS.txt`, `Bac3D_Studio.html`, `Creer_Bac3D_Portable.bat`, `LISEZMOI.txt`, `CHANGELOG.md`, `RELEASE_NOTES.md`, `LICENSE`, `NOTICE.md`, `THIRD_PARTY.md`. `release/` reste ignoré par Git.
- `git` = MinGit portable (`%LOCALAPPDATA%\Programs\MinGit\cmd`) : absent du PATH des shells déjà ouverts, présent dans les nouveaux.
- Jamais versionnés (`.gitignore`) : `node_modules/`, `dist/`, `release/`, `build/`, `coverage/`, `*.tsbuildinfo`, `codemap.md`.
- `codemap.md` est **généré** : après une modif structurelle, `node scripts/generate-codemap.cjs --check` (exit 1 = carte périmée), régénérer — mais ne pas commiter la carte.
- Hook `pre-commit` (`.githooks/`) : bloque le commit si `codemap.md` est périmé. Régénérer plutôt que contourner avec `--no-verify`.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Vite dev, port 3000 (localhost seulement) |
| `npm run dev:lan` | Idem, mais exposé sur le réseau local |
| `npm run lint` | `tsc --noEmit` (attendu 0 erreur) |
| `npm run build:portable` | Bundle offline IIFE → `public/Bac3D_Studio_Offline.html` |
| `npm run build` | Portable + `vite build` → `dist/` |
| `npm run preview` | Aperçu de `dist/` |
| `npm run clean` | Supprime `dist/` (`scripts/clean.mjs`, multiplateforme) |
| `npm run prepare-release` | Prépare le pack `release/` (bundle, `.bat`, `LISEZMOI.txt`, notes, licence) |
| `npm run checksums` | Écrit `release/SHA256SUMS.txt` — **après** compilation de l'EXE |
| `npm run codemap` | Régénère `codemap.md` (alias de `node scripts/generate-codemap.cjs`) |

## Vérifications

`npm run test:unit` exécute Vitest (fichiers `src/**/*.test.ts`, environnement Node). `npm run verify` enchaîne `lint`, `test:unit` et `build`.
Toute logique pure de `src/lib/*` (géométrie, exports, réglages, génération Windows) doit être couverte par un test unitaire sous `src/lib/__tests__/`.
Vérifier avec `lint` + `test:unit` + `build`.
Après un changement dans `geometry.ts` : sanity-check manuel (compilation `tsc --ignoreConfig` vers un dossier temp, puis volumes/capacités sur les presets — méthode de l'audit récent).
Après un changement dans `manifoldSplit.ts` : vérifier en plus que la découpe fonctionne sur **les deux axes** (X *et* Y) et que les deux pièces sont `NoError` chez Manifold — un profil de `CrossSection` horaire rend la section vide et fait échouer toute la coupe. Contrôler aussi qu'aucune clé ne dépasse de la paroi, qu'aucune pièce ne contient de composant flottant (`decompose()` = 1 hors cloisons) et que l'intersection des deux pièces est vide (chaque clé entre dans son logement).

## Pièges vérifiés

1. `release/` = artefacts production (EXE, html, icône, `config/settings.json`) — ne pas écraser à la main. Après chaque compilation, `npm run checksums` régénère `release/SHA256SUMS.txt` ; le script signale un EXE plus ancien que les sources.
2. Sur PowerShell de cet environnement, `npm`, `npx`, `head`, `tail`, `ls -la` cassés : utiliser `node <chemin>` directement.
3. Ne pas désactiver le contrôle `checkClosedMesh` dans `App.confirmExport` sans vérifier manuellement la géométrie.
4. Les deux copies hors-ligne (`public/Bac3D_Studio_Offline.html`, `docs/application.html`) sortent identiques du même `build` : comparer leur SHA-256 après un `build:portable`. `public/Bac3D_Studio_Offline.html` **est versionné** (contrairement à `dist/`) : après un build, commiter sa mise à jour. `docs/application.html` (copie destinée à GitHub Pages) est écrite par le même script — même règle.
5. Le profil de clé doit rester **anti-horaire** : `CrossSection` rejette un contour horaire (aire nulle → prisme vide → union vide).
6. Les clés sont positionnées sur la paroi extérieure **locale au plan de coupe** (`localWallExtent` dans `manifoldSplit.ts`) moins la demi-largeur de clé (jeu compris) moins `KEY_WALL_MARGIN` : la demi-empreinte globale `span / 2` ne vaut que pour une paroi plane, sinon la clé traverse ou quitte la paroi d'un bac rond ou d'un coin arrondi. Les clés sont omises quand l'ancrage est < `MIN_KEY_EMBED` (0,4 mm) et la clé mâle recouvre sa propre pièce de `KEY_ROOT_OVERLAP` (0,2 mm) : sans ces garde-fous, Manifold exporte des clés flottantes (`NoError` mais composants disjoints).
7. Les notes de version forment un **document unique**, `RELEASE_NOTES.md` (racine, recopié dans `release/`) : en cas de bump, y insérer une section `## v<APP_VERSION> — <date>` en tête. Ne pas créer de fichier par version.
8. Le `.bat` de compilation télécharge le pont WebView2 depuis NuGet : la **compilation** exige un accès internet, l'EXE produit reste hors-ligne.
9. `windowsPackager.toAssemblyVersion()` normalise `APP_VERSION` en version d'assemblage .NET (`1.5` → `1.5.0.0`, `1.5.1` → `1.5.1.0`) : sans cela, un bump à trois composantes fait échouer `csc.exe` (CS0647).
10. Pour compiler l'EXE sans rester bloqué sur le `pause` du `.bat`, extraire puis exécuter le payload PowerShell. Trois pièges, tous vérifiés :

- le payload lit **`$env:BAT_DIR`** (`$env:BAT_DIR.TrimEnd('\')`) : sans cette variable il meurt sur « Impossible d'appeler une méthode dans une expression Null » ;
- un `powershell -Command "…"` imbriqué voit ses `$c` / `$p` expansés par le shell appelant : extraire dans le shell courant, pas dans une commande imbriquée ;
- `& $p` est refusé si l'`ExecutionPolicy` est restrictive : passer par `powershell -File`.

```powershell
$env:BAT_DIR  = "<release>"                                    # obligatoire
$env:BAT_FILE = "<release>\Creer_Bac3D_Portable.bat"
$c = [IO.File]::ReadAllText($env:BAT_FILE, [Text.Encoding]::UTF8)
$m = '#__' + 'PS_START__'
$p = Join-Path $env:TEMP 'Bac3D_Compile.ps1'
[IO.File]::WriteAllText($p, $c.Substring($c.LastIndexOf($m)), [Text.Encoding]::UTF8)
powershell -NoProfile -ExecutionPolicy Bypass -File $p
```

Le script affiche `[SUCCES] Bac3D_Studio_v<version>.exe (…) creer avec succes` ; en cas d'échec il affiche `[ERREUR DE COMPILATION]` suivi du message .NET.

11. Le SHA-256 du paquet NuGet WebView2 est **épinglé** dans `src/lib/windowsPackager.ts` (`$expectedNupkgSha256`) : toute changement de version de `Microsoft.Web.WebView2` exige de recalculer l'empreinte (télécharger le `.nupkg` et hasher le fichier), sinon le `.bat` rejette le paquet et bascule sur le mode Edge/Chrome.

## Concepts 1 ligne chacun

- **Géométrie** : `BacParams` → `resolveBinGeometry` → `generateBinTriangles` (formes rect/square/round, `dimensionMode` Ext/Int, parois, chanfrein, congé, dépouille, rebord, cloisons, bec verseur, empilable).
- **Exports** : `exporters.ts` — STL binaire, ZIP 3MF, découpe STL/3MF, `layoutSplitParts` (mise en page des deux pièces le long du plan de coupe).
- **Découpe** : `manifoldSplit.ts` — pièces-clés trapèdes (jeu 0,1–0,5 mm, paramètre `keyClearance`).
- **Offline** : `build-portable.mjs` (bundle IIFE) + `windowsPackager.ts` (templates C#/PS générant EXE).

## Version

`v1.5.8` — `APP_VERSION` dans `src/lib/types.ts` est la source lue par `build-portable.mjs` et `prepare-release.mjs` ; `package.json`, `index.html`, `docs/index.html` et `README.md` en portent une copie à aligner au bump. Changelog : `CHANGELOG.md`.
