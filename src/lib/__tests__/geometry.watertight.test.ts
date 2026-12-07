import { describe, expect, it, vi } from 'vitest';

// `manifoldSplit.ts` importe `manifold-3d/manifold.wasm?url` : Vite le transforme en URL
// d'asset que Node ne sait pas lire. On remplace uniquement cette URL par le chemin réel du
// binaire installé ; le module `manifold-3d` et le wasm sont donc exercés pour de vrai
// (aucun faux noyau géométrique), via `locateFile` puis `fs.readFileSync` côté Emscripten.
vi.mock('manifold-3d/manifold.wasm?url', async () => {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  return { default: require.resolve('manifold-3d/manifold.wasm') };
});

import { generateBinTriangles } from '../geometry';
import { checkClosedMesh } from '../manifoldSplit';
import { PRESETS, type BacParams, type PresetKey } from '../types';

// L'étanchéité n'est vérifiée nulle part ailleurs : `geometry.test.ts` ne contrôle qu'un
// volume > 0, alors que les cloisons sont des coques distinctes qui chevauchent paroi et
// fond (`geometry.ts:472`, `:513`). Chaque cas passe par le vrai Manifold, comme à l'export.

const presetKeys = Object.keys(PRESETS) as PresetKey[];

/** Paramètres de référence : le préréglage résine par défaut, jamais réécrit. */
const base: BacParams = PRESETS.resin_default;

interface WatertightCase {
  name: string;
  params: BacParams;
}

const presetCases: WatertightCase[] = presetKeys.map((key) => ({
  name: `préréglage ${key}`,
  params: { ...PRESETS[key] },
}));

const shapeCases: WatertightCase[] = [
  {
    name: 'forme rect',
    params: { ...base, shape: 'rect' },
  },
  {
    name: 'forme square (length = width)',
    params: { ...base, shape: 'square', width: 140, length: 140 },
  },
  {
    name: 'forme round',
    params: { ...base, shape: 'round', width: 90, length: 90, height: 60, cornerRadius: 0 },
  },
];

const dividerCases: WatertightCase[] = [
  {
    name: 'cloisons 2×2, dividerHeightPct 50',
    params: { ...base, cols: 2, rows: 2, dividerHeightPct: 50 },
  },
  {
    name: 'cloisons 3×1, dividerHeightPct 50',
    params: { ...base, cols: 3, rows: 1, dividerHeightPct: 50 },
  },
];

const featureCases: WatertightCase[] = [
  {
    name: 'bec verseur sur round',
    params: { ...base, shape: 'round', width: 90, length: 90, height: 75, cornerRadius: 0, hasSpout: true },
  },
  {
    name: 'empilable sur rect (dépouille 0, lèvre 0, chanfrein 0.6)',
    params: {
      ...base,
      shape: 'rect',
      stackable: true,
      draftAngle: 0,
      lipWidth: 0,
      lipHeight: 2,
      bottomChamfer: 0.6,
    },
  },
  {
    name: 'dépouille 10°, congé 10, lèvre 15×4, cotes intérieures',
    params: {
      ...base,
      dimensionMode: 'inner',
      draftAngle: 10,
      innerFillet: 10,
      lipWidth: 15,
      lipHeight: 4,
    },
  },
];

const sizeCases: WatertightCase[] = [
  {
    name: 'cote extrême 360×360×360',
    params: { ...base, width: 360, length: 360, height: 360, cornerRadius: 40 },
  },
  {
    name: 'cote minimale 10×10×10',
    params: {
      ...base,
      width: 10,
      length: 10,
      height: 10,
      cornerRadius: 2,
      wallThickness: 1,
      bottomThickness: 1,
      bottomChamfer: 0.5,
      innerFillet: 0,
      draftAngle: 0,
      lipWidth: 0,
      lipHeight: 1.5,
    },
  },
];

const cases: WatertightCase[] = [...presetCases, ...shapeCases, ...dividerCases, ...featureCases, ...sizeCases];

describe('geometry — étanchéité du maillage', () => {
  it.each(cases)('$name produit un maillage fermé et orienté', async ({ params }) => {
    const triangles = generateBinTriangles(params);
    expect(triangles.length, `Aucun triangle généré : ${JSON.stringify(params)}`).toBeGreaterThan(0);

    const result = await checkClosedMesh(triangles);
    expect(result.closed, `Statut Manifold « ${result.message} » pour ${JSON.stringify(params)}`).toBe(true);
    expect(result.message).toBe('Maillage fermé et orienté.');
  }, 60_000);
});
