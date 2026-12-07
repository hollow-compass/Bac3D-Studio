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

import { checkClosedMesh, splitClosedMesh } from '../manifoldSplit';
import type { Triangle, Vec3 } from '../types';

/** Boîte fermée et orientée vers l'extérieur, ou cavité intérieure si `inward`. */
function box(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  inward = false,
): Triangle[] {
  const v: Vec3[] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces = inward
    ? [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 5, 1], [0, 4, 5],
       [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4]]
    : [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4],
       [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return faces.map((f) => [v[f[0]], v[f[1]], v[f[2]]] as Triangle);
}

/** Volume signé par divergence (positif pour un maillage orienté vers l'extérieur). */
function signedVolume(triangles: Triangle[]): number {
  let total = 0;
  for (const [a, b, c] of triangles) {
    total +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return total;
}

function bounds(triangles: Triangle[], axis: 0 | 1 | 2): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const tri of triangles) {
    for (const point of tri) {
      min = Math.min(min, point[axis]);
      max = Math.max(max, point[axis]);
    }
  }
  return [min, max];
}

describe('manifoldSplit', () => {
  describe('checkClosedMesh', () => {
    it('accepte une boîte fermée et correctement orientée', async () => {
      const result = await checkClosedMesh(box(-20, -15, -10, 20, 15, 10));
      expect(result).toEqual({ closed: true, message: 'Maillage fermé et orienté.' });
    });

    it('refuse un maillage ouvert', async () => {
      // Une face retirée : le bord n'est plus un bord de variété fermée.
      const open = box(-20, -15, -10, 20, 15, 10).slice(0, 11);
      const result = await checkClosedMesh(open);
      expect(result.closed).toBe(false);
      expect(result.message).not.toHaveLength(0);
      expect(result.message).not.toBe('Maillage fermé et orienté.');
    });

    it('refuse un maillage non variété (face inversée)', async () => {
      const triangles = box(-20, -15, -10, 20, 15, 10);
      const [a, b, c] = triangles[0];
      triangles[0] = [a, c, b];
      const result = await checkClosedMesh(triangles);
      expect(result.closed).toBe(false);
    });
  });

  describe('splitClosedMesh', () => {
    // Boîte pleine 40 x 30 x 20 mm centrée sur l'origine : volume 24 000 mm³.
    const solid = () => box(-20, -15, -10, 20, 15, 10);

    it('coupe sur X autour de l’origine et ferme les deux moitiés', async () => {
      const source = solid();
      const { parts: [positive, negative] } = await splitClosedMesh(source, 'x', 0, 20, 40);

      expect(positive.length).toBeGreaterThan(0);
      expect(negative.length).toBeGreaterThan(0);

      // Le plan est traversant : aucune des deux moitiés ne contient de face ouverte.
      expect(await checkClosedMesh(positive)).toEqual({
        closed: true,
        message: 'Maillage fermé et orienté.',
      });
      expect(await checkClosedMesh(negative)).toEqual({
        closed: true,
        message: 'Maillage fermé et orienté.',
      });

      // Chaque moitié est du bon côté du plan (normale +X pour la première).
      expect(bounds(positive, 0)[0]).toBeGreaterThanOrEqual(-1e-6);
      expect(bounds(negative, 0)[1]).toBeLessThanOrEqual(1e-6);

      const intersection = Math.max(
        0,
        Math.min(bounds(positive, 0)[1], bounds(negative, 0)[1]) -
          Math.max(bounds(positive, 0)[0], bounds(negative, 0)[0]),
      );
      expect(intersection).toBeLessThanOrEqual(1e-6);

      // Conservation du volume : 2 x 12 000 mm³, sans recouvrement.
      expect(signedVolume(positive)).toBeCloseTo(12000, 4);
      expect(signedVolume(negative)).toBeCloseTo(12000, 4);
      expect(signedVolume(positive) + signedVolume(negative)).toBeCloseTo(
        signedVolume(source),
        4,
      );
    });

    it('coupe sur Y autour de l’origine et ferme les deux moitiés', async () => {
      const source = solid();
      const { parts: [positive, negative] } = await splitClosedMesh(source, 'y', 0, 20, 30);

      expect(await checkClosedMesh(positive)).toEqual({
        closed: true,
        message: 'Maillage fermé et orienté.',
      });
      expect(await checkClosedMesh(negative)).toEqual({
        closed: true,
        message: 'Maillage fermé et orienté.',
      });

      expect(bounds(positive, 1)[0]).toBeGreaterThanOrEqual(-1e-6);
      expect(bounds(negative, 1)[1]).toBeLessThanOrEqual(1e-6);

      // 40 x 15 x 20 mm de chaque côté : 12 000 mm³.
      expect(signedVolume(positive)).toBeCloseTo(12000, 4);
      expect(signedVolume(negative)).toBeCloseTo(12000, 4);
      expect(signedVolume(positive) + signedVolume(negative)).toBeCloseTo(
        signedVolume(source),
        4,
      );
    });

    it('respecte une position de coupe décentrée', async () => {
      const source = solid();
      const { parts: [positive, negative] } = await splitClosedMesh(source, 'x', 10, 20, 40);

      expect(bounds(positive, 0)[0]).toBeCloseTo(10, 6);
      expect(bounds(negative, 0)[1]).toBeCloseTo(10, 6);
      // Tranche de 10 mm à droite (10 x 30 x 20) et 30 mm à gauche.
      expect(signedVolume(positive)).toBeCloseTo(6000, 4);
      expect(signedVolume(negative)).toBeCloseTo(18000, 4);
      expect(signedVolume(positive) + signedVolume(negative)).toBeCloseTo(
        signedVolume(source),
        4,
      );
    });

    it('taille des clés dans un bac creux, sans créer de moitié ouverte', async () => {
      // Paroi de 2,5 mm jugée assez épaisse pour ancrer les clés (marge 0,8 + ancrage 0,4).
      const source = [
        ...box(-50, -40, 0, 50, 40, 60),
        ...box(-47.5, -37.5, 2.5, 47.5, 37.5, 57.5, true),
      ];
      const reference = signedVolume(source);
      expect(reference).toBeCloseTo(88125, 4);
      expect((await checkClosedMesh(source)).closed).toBe(true);

      for (const [axis, span] of [['x', 100], ['y', 80]] as const) {
        const { parts: [first, second], keyStatus, notice } = await splitClosedMesh(
          source,
          axis,
          0,
          60,
          span,
        );
        // Paroi assez épaisse des deux côtés : les deux clés sont ancrées, sans avertissement.
        expect(keyStatus).toBe('both');
        expect(notice).toBeNull();
        expect(await checkClosedMesh(first)).toEqual({
          closed: true,
          message: 'Maillage fermé et orienté.',
        });
        expect(await checkClosedMesh(second)).toEqual({
          closed: true,
          message: 'Maillage fermé et orienté.',
        });

        // Les clés mâles ajoutent de la matière, les cavités femelles en retirent avec le jeu.
        // Le volume total reste celui du bac à moins de 2 % près (pas de perte ni de doublon).
        const sum = signedVolume(first) + signedVolume(second);
        expect(sum).toBeGreaterThan(reference);
        expect(Math.abs(sum - reference) / reference).toBeLessThan(0.02);
      }
    });

    it('refuse un maillage ouvert avant de découper', async () => {
      // Une face retirée : le maillage n'est pas une variété fermée, la découpe doit être refusée
      // plutôt que produire un export invalide en silence.
      const open = solid().slice(0, 11);
      await expect(splitClosedMesh(open, 'x', 0, 20, 40)).rejects.toThrow(/fermé/i);
    });

    it('signale une coupe lisse quand aucune clé ne peut être ancrée', async () => {
      // Paroi de 1 mm : sous KEY_WALL_MARGIN (0,8) + MIN_KEY_EMBED (0,4), aucune clé ne peut
      // être ancrée. La découpe doit rester possible, mais avec un avertissement explicite.
      const source = [
        ...box(-50, -40, 0, 50, 40, 60),
        ...box(-49, -39, 1, 49, 39, 59, true),
      ];
      expect((await checkClosedMesh(source)).closed).toBe(true);

      const { parts: [first, second], keyStatus, notice } = await splitClosedMesh(source, 'x', 0, 60, 100);
      expect(keyStatus).toBe('none');
      expect(notice).not.toBeNull();
      expect(notice).toMatch(/Coupe lisse/);
      // Coupe lisse : les deux pièces restent non vides et fermées.
      expect(first.length).toBeGreaterThan(0);
      expect(second.length).toBeGreaterThan(0);
      expect(await checkClosedMesh(first)).toEqual({
        closed: true,
        message: 'Maillage fermé et orienté.',
      });
      expect(await checkClosedMesh(second)).toEqual({
        closed: true,
        message: 'Maillage fermé et orienté.',
      });
      const sum = signedVolume(first) + signedVolume(second);
      expect(Math.abs(sum - signedVolume(source)) / signedVolume(source)).toBeLessThan(0.02);
    });

    it('refuse un plan qui ne traverse pas le bac', async () => {
      await expect(splitClosedMesh(solid(), 'x', 1000, 20, 40)).rejects.toThrow(
        'Le plan de coupe doit traverser le bac.',
      );
    });
  });
});
