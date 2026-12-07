# Bac3D Studio

Générateur paramétrique 3D **STL / 3MF** conçu pour les moules de coulée résine époxy et les bacs de rangement imprimés en 3D, livré en application web et en **exécutable Windows portable 100 % hors-ligne** (WebView2 natif High-DPI).

[![Version](https://img.shields.io/github/v/release/hollow-compass/Bac3D-Studio?label=version)](https://github.com/hollow-compass/Bac3D-Studio/releases/latest)
![Licence : MIT](https://img.shields.io/badge/code-MIT-blue)
![Windows x64](https://img.shields.io/badge/platform-Windows%20x64-0078D6)
![Hors-ligne](https://img.shields.io/badge/r%C3%A9seau-aucun-lightgrey)

**Version courante :** voir le badge ci-dessus (toujours aligné sur la dernière release).

**Site du projet :** [hollowcompass.dev](https://hollowcompass.dev/)

![Vue 3D de Bac3D Studio : bac rectangulaire affiché sur son plateau, avec ses cotes de construction](docs/images/vue-3d.jpg)

## Fonctionnalités

- **Formes & géométrie paramétrique** : Rectangulaire, Carré ou Rond, mode cotes **Extérieures / Intérieures (`Ext. / Int.`)**, rayon de coins, angle de dépouille, rebord supérieur, chanfrein 1re couche et **congé intérieur au fond** (`0–10 mm`).
- **Options métier** : bec verseur lisse (mode Rond), pied empilable à **45° sans supports** et compartiments internes à hauteur de cloisons réglable (`25–100 %`).
- **Calculateur résine (mL)** : estimation de capacité utile par intégration adaptative et niveau de coulée réglable (`10–100 %`).
- **Catalogue d’imprimantes** : modèles Prusa, Bambu Lab, Creality, Anycubic, Elegoo, QIDI et Sovol, ainsi que modèles personnalisés persistants.
- **Scène 3D interactive** : plateau et limites XYZ selon l’imprimante, vues rapides (`Iso`, `Dessus`, `Face`, `Côté`), transparence, filaire et cotation 3D.
- **Contrôle avant export** : quatre points vérifiés (maillage fermé, coordonnées finies, triangles dégénérés, compatibilité plateau) ; un maillage ouvert **bloque** l’export.
- **Découpe** : deux pièces à clés trapézoïdales, axe X ou Y, position du plan et jeu des clés ajustables ; exports 3MF et ZIP de STL par pièce.
- **Exports** : `.3MF` centré sur le plateau sélectionné et `.STL` binaire.
- **Version web installable (PWA)** : installation depuis le navigateur et fonctionnement hors ligne après la première visite (service worker, précache) ; mise à jour proposée via `Recharger` / `ignorer`, jamais imposée.
- **Portable Windows** : exécutable autonome, rendu net **Per-Monitor DPI v2** et sauvegarde automatique dans un dossier `config/` créé à côté de l’exécutable. Le pack de la version courante se prépare avec `npm run prepare-release`, puis l’EXE se compile avec `release/Creer_Bac3D_Portable.bat` — cette compilation télécharge le pont WebView2 depuis NuGet et demande donc une connexion ; l’EXE produit, lui, reste hors-ligne. `release/` ne contient que des artefacts locaux, volontairement non versionnés.

## Utilisation rapide (Windows)

Téléchargez la [dernière release GitHub](https://github.com/hollow-compass/Bac3D-Studio/releases/latest). Elle contient notamment :

- `Bac3D_Studio_v1.5.8.exe` — application portable, aucune installation ;
- `Bac3D_Studio.html` — application 3D autonome dans un seul fichier, à ouvrir dans un navigateur ;
- `Creer_Bac3D_Portable.bat` — le compilateur du pack, pour recompiler l’EXE depuis les sources.

L’EXE s’appuie sur le runtime Microsoft Edge WebView2, préinstallé sur Windows 11 et sur la plupart des Windows 10 ; s’il est absent, le lanceur bascule sur le navigateur installé. La compilation par le `.bat` fait exception à l’usage hors-ligne : elle télécharge le pont WebView2 depuis NuGet, donc elle demande une connexion — l’EXE produit, lui, fonctionne sans réseau.

L’exécutable n’est pas signé : Windows SmartScreen peut demander une confirmation au
premier lancement. Vérifiez l’empreinte SHA-256 ci-dessous avant d’exécuter le fichier.

**Vérifier l’intégrité du téléchargement** (PowerShell, dans le dossier de l’EXE) :

```powershell
Get-FileHash .\Bac3D_Studio_v1.5.8.exe -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Les deux empreintes doivent être identiques. `SHA256SUMS.txt` est écrit par `npm run checksums`, à lancer **après** chaque compilation de l’EXE (il signale un exécutable plus ancien que les sources).

## Développement & build

```bash
npm install
npm run dev              # Serveur de développement Vite (port 3000, localhost)
npm run dev:lan          # Idem, mais accessible depuis le réseau local
npm run lint             # Vérification TypeScript (tsc --noEmit)
npm run test:unit        # Tests unitaires Vitest (src/**/*.test.ts)
npm run verify           # Enchaîne lint, test:unit et build
npm run build:portable   # Génère public/Bac3D_Studio_Offline.html + la copie Pages docs/application.html
npm run build            # Bundle hors-ligne + build de production dist/
npm run preview          # Aperçu du build de production
npm run clean            # Supprime dist/
npm run prepare-release  # Prépare le pack release/ (bundle, .bat, LISEZMOI.txt, notes)
npm run checksums        # Écrit release/SHA256SUMS.txt (après compilation de l’EXE)
npm run codemap          # Régénère codemap.md
```

## Documentation

- [CHANGELOG.md](./CHANGELOG.md) — historique complet des versions.
- [RELEASE_NOTES.md](./RELEASE_NOTES.md) — notes de version réunies dans un document unique, de la `v1.0` à la version courante.
- Navigation dans le code — `codemap.md`, carte générée localement par `node scripts/generate-codemap.cjs` (`npm run codemap`) et volontairement non versionnée.
- [AGENTS.md](./AGENTS.md) — consignes de développement (commandes, pièges vérifiés, vérification).

## Ce que l’outil ne fait pas

- **Pas de pré-slicer** : l’application ne tranche pas, n’ajoute pas de supports et ne
  garantit pas qu’une pièce s’imprime — elle produit un `.STL` / `.3MF` que le trancheur
  arrange, oriente et valide.
- **Pas de certification d’impression** : le contrôle avant export vérifie le maillage
  fermé, les coordonnées finies, les triangles dégénérés et la compatibilité plateau ;
  il ne constitue pas une garantie de solidité ni d’aptitude à un usage donné.
- **Pas de compte ni de réseau** : aucune donnée collectée. La page web charge deux polices
  depuis Google Fonts (repli sur les polices système hors connexion) ; le bundle HTML
  autonome et l’exécutable Windows ne demandent, eux, aucune ressource distante.

## Contribuer et signaler un problème

Les rapports de bogues et les demandes passent par les
[issues GitHub](https://github.com/hollow-compass/Bac3D-Studio/issues). Les pull requests
sont examinées au cas par cas, sans engagement de délai.

Pour un problème de sécurité, ne publiez pas les détails dans une issue publique :
contactez le mainteneur depuis son [profil GitHub](https://github.com/hollow-compass).

## Licence

Le code de Bac3D-Studio est sous **licence MIT** : usage, modification et redistribution
autorisés, y compris commercialement, avec conservation de la mention de copyright et du
texte de la licence — voir [LICENSE](./LICENSE). Le périmètre exact, ce que la licence ne
couvre pas, est décrit dans [NOTICE.md](./NOTICE.md).

Les fichiers que tu génères — modèles `.STL` / `.3MF`, découpes et objets imprimés —
t’appartiennent ; cette licence ne pose aucune condition sur leur usage, leur vente ou
leur diffusion. Les ressources tierces restent sous leurs licences d’origine ; le nom, le
logo et les marques Bac3D-Studio ne sont pas couverts.

Le détail des bibliothèques, polices et ressources tierces embarquées est dans
[THIRD_PARTY.md](./THIRD_PARTY.md).
