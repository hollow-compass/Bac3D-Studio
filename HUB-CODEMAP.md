# Hub code-map (hors projet)

Le moteur des code maps de cet atelier est partagé, dans le dossier parent :

    I:\IA Apps\.codemap\

Ce dossier commence par un point et se trouve hors du projet : une recherche
relative (`glob`, `grep`, `codemap/`, `../.codemap`) ne le trouve pas.
**L'ouvrir par chemin absolu.**

| Fichier | Rôle |
|---|---|
| `I:\IA Apps\.codemap\README.md` | mode d'emploi du moteur (lire en premier) |
| `I:\IA Apps\.codemap\codemap-engine.cjs` | moteur source (~900 lignes, Node sans dépendance) |
| `I:\IA Apps\.codemap\sync.cjs` | recopie le moteur dans `scripts/generate-codemap.cjs` |
| `I:\IA Apps\.codemap\pointers.cjs` | crée les fichiers d'entrée agents (CLAUDE.md, GEMINI.md, …) |

## Carte de ce projet

- `codemap.md` — index de navigation généré ; **ne pas éditer à la main**.
- `codemap.config.json` — surcharges curées (rôles, table d'ancrage, invariants).
- `scripts/generate-codemap.cjs` — copie locale du moteur.

Après une modification structurelle :

    node scripts/generate-codemap.cjs
    node scripts/generate-codemap.cjs --check
