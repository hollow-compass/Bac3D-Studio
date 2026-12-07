# Hub code-map (hors projet)

Le moteur des code maps de cet atelier est partagé, dans le dossier parent :

    ..\.codemap\

Ce dossier commence par un point et se trouve hors du projet : les outils
confinés à la racine du dépôt (`glob`, `grep`) ne l'atteignent pas.
**L'ouvrir par son chemin absolu, ou depuis le dossier parent (`..`).**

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

    node scripts/generate-codemap.cjs
    node scripts/generate-codemap.cjs --check
