# Bac3D Studio v1.5.7

Générateur paramétrique 3D **STL / 3MF** conçu pour les moules de coulée résine époxy et les bacs de rangement imprimés en 3D, livré en application web et en **exécutable Windows portable 100 % hors-ligne** (WebView2 natif High-DPI).

## Fonctionnalités

- **Formes & géométrie paramétrique** : Rectangulaire, Carré ou Rond, mode cotes **Extérieures / Intérieures (`Ext. / Int.`)**, rayon de coins, angle de dépouille, rebord supérieur, chanfrein 1re couche et **congé intérieur au fond** (`0–10 mm`).
- **Options métier** : bec verseur lisse (mode Rond), pied empilable à **45° sans supports** et compartiments internes à hauteur de cloisons réglable (`25–100 %`).
- **Calculateur résine (mL)** : estimation de capacité utile par intégration adaptative et niveau de coulée réglable (`10–100 %`).
- **Catalogue d'imprimantes** : modèles Prusa, Bambu Lab, Creality, Anycubic, Elegoo, QIDI et Sovol, ainsi que modèles personnalisés persistants.
- **Scène 3D interactive** : plateau et limites XYZ selon l'imprimante, vues rapides (`Iso`, `Dessus`, `Face`, `Côté`), transparence, filaire et cotation 3D.
- **Contrôle avant export** : compatibilité XYZ et validation Manifold du maillage ; confirmation explicite en cas d'alerte.
- **Découpe** : deux pièces à clés trapézoïdales, axes X/Y, position et jeu ajustables ; exports 3MF et ZIP de STL par pièce.
- **Exports** : `.3MF` centré sur le plateau sélectionné et `.STL` binaire.
- **Version web installable (PWA)** : installation depuis le navigateur et fonctionnement hors ligne après la première visite (service worker, précache) ; mise à jour proposée via `Recharger` / `ignorer`, jamais imposée.
- **Portable Windows** : exécutable autonome — **dernière version compilée** `Bac3D_Studio_v1.5.7.exe`, rendu net **Per-Monitor DPI v2** et sauvegarde automatique dans `release/config/` ; le pack de la version courante se prépare avec `npm run prepare-release`, puis l'EXE se compile avec `release/Creer_Bac3D_Portable.bat`. `release/` ne contient que des artefacts locaux, volontairement non versionnés.

## Utilisation rapide (Windows)

Lancez `release/Bac3D_Studio_v1.5.7.exe` (dernière version compilée) — aucune installation ni connexion internet requise. Le téléchargement officiel est la [release GitHub v1.5.7](https://github.com/hollow-compass/Bac3D-Studio/releases/latest) ; s'il est absent du dossier `release/` (artefacts non versionnés), régénérez le pack avec `npm run prepare-release`.

**Vérifier l'intégrité du téléchargement** (PowerShell, depuis `release/`) :

```powershell
Get-FileHash .\Bac3D_Studio_v1.5.7.exe -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Les deux empreintes doivent être identiques. `release/SHA256SUMS.txt` est écrit par `npm run checksums`, à lancer **après** chaque compilation de l'EXE (il signale un exécutable plus ancien que les sources).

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
npm run checksums        # Écrit release/SHA256SUMS.txt (après compilation de l'EXE)
npm run codemap          # Régénère codemap.md
```

## Documentation

- [CHANGELOG.md](./CHANGELOG.md) — historique complet des versions (`v1.0` → `v1.5.7`).
- [RELEASE_NOTES.md](./RELEASE_NOTES.md) — notes de version, de la `v1.0` à la `v1.5.7`, réunies dans un document unique (la `v1.5.7` traite de la lisibilité de l'interface sur grand écran).
- [codemap.md](./codemap.md) — index de navigation du code (ancres `fichier:ligne`, structure des gros fichiers, contrat DOM, invariants métier). Généré par `node scripts/generate-codemap.cjs`.
- [AGENTS.md](./AGENTS.md) — consignes de développement (commandes, pièges vérifiés, vérification).

## Licence

Le code de Bac3D-Studio est sous **licence MIT** : usage, modification et redistribution
autorisés, y compris commercialement, avec conservation de la mention de copyright et du
texte de la licence — voir [LICENSE](./LICENSE). Le périmètre exact, ce que la licence ne
couvre pas, est décrit dans [NOTICE.md](./NOTICE.md).

Les fichiers que tu génères — modèles `.STL` / `.3MF`, découpes et objets imprimés —
t'appartiennent ; cette licence ne pose aucune condition sur leur usage, leur vente ou
leur diffusion. Les ressources tierces restent sous leurs licences d'origine ; le nom, le
logo et les marques Bac3D-Studio ne sont pas couverts.

Le détail des bibliothèques, polices et ressources tierces embarquées est dans
[THIRD_PARTY.md](./THIRD_PARTY.md).
