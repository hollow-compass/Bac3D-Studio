import { describe, expect, it } from 'vitest';
import { PRESETS, type PresetKey } from '../types';
import {
  computeInternalCapacityMl,
  computeMeshVolumeCm3,
  generateBinTriangles,
  resolveBinGeometry,
} from '../geometry';

const presetKeys = Object.keys(PRESETS) as PresetKey[];

describe('geometry — presets', () => {
  it('expose les quatre préréglages réels', () => {
    expect(presetKeys).toEqual(['resin_default', 'resin_xl', 'resin_cup', 'standard_bin']);
  });

  describe.each(presetKeys)('%s', (key) => {
    const cfg = PRESETS[key];

    it('a une géométrie résolue finie et déterministe', () => {
      const first = resolveBinGeometry(cfg);
      const second = resolveBinGeometry(cfg);
      expect(second).toEqual(first);

      for (const value of Object.values(first)) {
        if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
      }
      expect(first.W).toBeGreaterThan(0);
      expect(first.L).toBeGreaterThan(0);
      expect(first.H).toBeGreaterThan(first.zFloor);
    });

    it('produit un volume de maillage fini et strictement positif', () => {
      const tris = generateBinTriangles(cfg);
      const volume = computeMeshVolumeCm3(tris);
      expect(Number.isFinite(volume)).toBe(true);
      expect(volume).toBeGreaterThan(0);
    });

    it('estime une capacité intérieure dans les bornes du bac', () => {
      const g = resolveBinGeometry(cfg);
      const capacity = computeInternalCapacityMl(g, 100);
      const boundingBoxMl = (g.W * g.L * g.H) / 1000;
      const innerBoxMl = (g.innerW * g.innerL * g.innerH) / 1000;

      expect(Number.isFinite(capacity)).toBe(true);
      expect(capacity).toBeGreaterThan(0);
      // La dépouille élargit la cavité vers le haut : la capacité peut dépasser
      // légèrement le prisme intérieur au fond, mais jamais la boîte englobante.
      expect(capacity).toBeLessThanOrEqual(boundingBoxMl);
      expect(capacity).toBeGreaterThanOrEqual(innerBoxMl * 0.7);

      expect(computeInternalCapacityMl(g, 0)).toBe(0);
      expect(computeInternalCapacityMl(g, 50)).toBeLessThan(capacity);
    });

    it('produit un maillage triangulaire bien formé', () => {
      const tris = generateBinTriangles(cfg);
      expect(tris.length).toBeGreaterThan(0);
      // Chaque entrée est un triangle : exactement 3 sommets de 3 coordonnées.
      const vertexCount = tris.length * 3;
      expect(vertexCount % 3).toBe(0);
      for (const tri of tris) {
        expect(tri).toHaveLength(3);
        for (const vertex of tri) {
          expect(vertex).toHaveLength(3);
          for (const coordinate of vertex) expect(Number.isFinite(coordinate)).toBe(true);
        }
      }
    });
  });
});
