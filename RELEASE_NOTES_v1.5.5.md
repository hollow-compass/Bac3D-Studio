# Bac3D Studio v1.5.5 — Notes de version

Mise à jour de maintenance : aucune nouveauté fonctionnelle, aucun changement de géométrie ni d'export.

## Dépendances

- `lucide-react` passe en 1.84 (changement de version majeure côté bibliothèque d'icônes). Les douze icônes utilisées par l'interface existent toujours à l'identique : rien ne change visuellement.
- `vite` passe en 8.4, avec `@types/react` 19.3.3 et `@types/node` 22.20.7 (branche Node 22 conservée, alignée sur le runtime de build).

## Ce qui ne change pas

Les réglages enregistrés, les presets, le catalogue d'imprimantes, les exports `.STL` / `.3MF` et la découpe en deux pièces sont inchangés. Le bundle hors-ligne est simplement régénéré sur ces versions.

## Compatibilité

Aucune action de votre part. La version web installable et le pack portable Windows restent fournis comme avant.
