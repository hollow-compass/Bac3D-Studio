# Hub code-map (hors projet)

Le moteur des code maps de cet atelier est partagé, dans le dossier parent du projet :

    ..\.codemap\

Ce dossier commence par un point et se trouve hors du projet : une recherche
relative (`glob`, `grep`, `codemap/`, `../.codemap`) ne le trouve pas.
**L'ouvrir par son chemin absolu** : les chemins ci-dessous sont relatifs au
dossier parent de ce dépôt, à préfixer par son chemin absolu.

| Fichier | Rôle |
|---|---|
| `..\.codemap\README.md` | mode d'emploi du moteur (lire en premier) |
| `..\.codemap\codemap-engine.cjs` | moteur source (~900 lignes, Node sans dépendance) |
| `..\.codemap\sync.cjs` | recopie le moteur dans `scripts/generate-codemap.cjs` |
| `..\.codemap\pointers.cjs` | crée les fichiers d'entrée agents (CLAUDE.md, GEMINI.md, …) |

## Carte de ce projet

- `codemap.md` — index de navigation généré ; **ne pas éditer à la main**.
- `codemap.config.json` — surcharges curées (rôles, table d'ancrage, invariants).
- `scripts/generate-codemap.cjs` — copie locale du moteur.

Après une modification structurelle :

    npm run codemap
    node scripts/generate-codemap.cjs --check
