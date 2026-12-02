# Ressources tierces — Bac3D-Studio

Ce fichier recense les composants et ressources créés par des tiers, embarqués dans
Bac3D-Studio. Le code de l'application est sous licence MIT (voir [LICENSE](./LICENSE)) ;
les fichiers générés par l'utilisateur lui appartiennent.

## Bibliothèques embarquées

| Composant | Version | Licence | Titulaire | Source |
| --- | --- | --- | --- | --- |
| React / React DOM | 19.3 | MIT | Meta Platforms, Inc. et contributeurs | https://react.dev |
| three.js | 0.187 | MIT | three.js authors | https://threejs.org |
| manifold-3d | 3.5.5 | Apache-2.0 | Emmett Lalish | https://github.com/elalish/manifold |
| lucide-react (icônes Lucide) | 1.84 | ISC | Lucide contributors | https://lucide.dev |
| Tailwind CSS (CSS compilé) | 4.3 | MIT | Tailwind Labs, Inc. | https://tailwindcss.com |
| Vite (runtime et bundling) | 8.4 | MIT | Yuxi (Evan) You et contributeurs Vite | https://vite.dev |
| vite-plugin-pwa (service worker généré) | 2.0 | MIT | Contributeurs vite-plugin-pwa | https://vite-pwa-org.netlify.app |

Outils de construction non redistribués : TypeScript (Apache-2.0, Microsoft),
`@vitejs/plugin-react` (MIT), `@types/*` (MIT/Apache-2.0 selon le paquet).

Le fichier `release/Bac3D_Studio.html` est un bundle autonome : il embarque le code de
React, three.js, manifold-3d et Lucide, sous les licences ci-dessus.

## Polices

| Police | Licence | Titulaire | Chargement |
| --- | --- | --- | --- |
| Plus Jakarta Sans | SIL Open Font License 1.1 | The Plus Jakarta Sans Project Authors (Tokotype) | CDN Google Fonts |
| JetBrains Mono | SIL Open Font License 1.1 | The JetBrains Mono Project Authors | CDN Google Fonts |

Les fichiers de police ne sont pas redistribués avec l'application : ils sont chargés
depuis `fonts.googleapis.com` et retombent sur les polices système hors connexion. Les
textes OFL 1.1 sont disponibles auprès de Google Fonts et dans les dépôts amont cités.

## Ressources graphiques

- Icônes d'interface : Lucide (ISC), importées depuis `lucide-react`.
- Icônes PWA et favicon : produites pour le projet, aucun asset tiers.
- Aucun modèle 3D, texture, son ou image tiers.

## Textes de licence

### MIT

```
Copyright (c) <année> <titulaire indiqué ci-dessus>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### ISC (Lucide)

```
Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of
Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors
2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
```

Le texte complet d'Apache-2.0 (manifold-3d) est fourni avec le paquet npm et disponible
sur https://www.apache.org/licenses/LICENSE-2.0.
