import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { INITIAL_CONFIG } from './types';
import type { Triangle, Vec3, SplitAxis } from './types';

// Dimensions des clés d'assemblage trapézoïdales (mm)
const KEY_WIDTH_AT_PLANE = 10;
const KEY_WIDTH_AT_TIP = 6;
const KEY_DEPTH = 6;
const KEY_HEIGHT = 5;
// Marge conservée entre le bord extérieur de la clé et la paroi extérieure du bac.
const KEY_WALL_MARGIN = 0.8;
// Profondeur minimale d'ancrage de la clé dans la paroi : en dessous, la clé peut se
// détacher du bac (union de composants disjoints) et être exportée flottante.
const MIN_KEY_EMBED = 0.4;
// Recouvrement de la clé mâle dans la pièce qui la porte : sans lui, la clé n'est liée
// qu'en contact de face au plan de coupe et Manifold peut la laisser détachée.
const KEY_ROOT_OVERLAP = 0.2;

let modulePromise: Promise<any> | null = null;
async function getKernel(): Promise<any> {
  if (!modulePromise) modulePromise = import('manifold-3d').then(async ({ default: create }) => {
    const kernel = await create({ locateFile: () => wasmUrl });
    kernel.setup();
    return kernel;
  });
  return modulePromise;
}

function indexedMesh(kernel: any, triangles: Triangle[]) {
  const indices = new Map<string, number>();
  const vertices: number[] = [];
  const faces: number[] = [];
  for (const tri of triangles) {
    const face = tri.map((v) => {
      const key = v.map((n) => Math.round(n * 10000)).join(',');
      let idx = indices.get(key);
      if (idx === undefined) {
        idx = vertices.length / 3;
        indices.set(key, idx);
        vertices.push(v[0], v[1], v[2]);
      }
      return idx;
    });
    if (new Set(face).size === 3) faces.push(...face);
  }
  const props = new Float32Array(vertices);
  return new kernel.Mesh({ numProp: 3, vertProperties: props, triVerts: new Uint32Array(faces) });
}

function extractTriangles(mesh: any): Triangle[] {
  const result: Triangle[] = [];
  const p = mesh.vertProperties as Float32Array;
  const f = mesh.triVerts as Uint32Array;
  for (let i = 0; i < f.length; i += 3) {
    const point = (id: number): Vec3 => [p[id * mesh.numProp], p[id * mesh.numProp + 1], p[id * mesh.numProp + 2]];
    result.push([point(f[i]), point(f[i + 1]), point(f[i + 2])]);
  }
  return result;
}

export async function checkClosedMesh(triangles: Triangle[]): Promise<{ closed: boolean; message: string }> {
  const kernel = await getKernel();
  const mesh = indexedMesh(kernel, triangles);
  let solid: any;
  try {
    solid = new kernel.Manifold(mesh);
    const status = solid.status();
    return { closed: status === 'NoError', message: status === 'NoError' ? 'Maillage fermé et orienté.' : String(status) };
  } catch (error) {
    return { closed: false, message: error instanceof Error ? error.message : 'Maillage non fermé.' };
  } finally {
    solid?.delete?.(); mesh.delete?.();
  }
}

/**
 * Coordonnées tangentes des parois rencontrées par la ligne { axe = position, z = height }.
 * Sert à mesurer la paroi *locale* au plan de coupe (bac rond, coins arrondis, bec verseur).
 */
function tangentCrossings(triangles: Triangle[], axis: SplitAxis, position: number, z: number): number[] {
  const axisIndex = axis === 'x' ? 0 : 1;
  const tangentIndex = axis === 'x' ? 1 : 0;
  const values: number[] = [];
  for (const tri of triangles) {
    const [a, b, c] = tri;
    const det = (b[axisIndex] - a[axisIndex]) * (c[2] - a[2]) - (c[axisIndex] - a[axisIndex]) * (b[2] - a[2]);
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) continue;
    const dp = position - a[axisIndex];
    const dz = z - a[2];
    const v = (dp * (c[2] - a[2]) - dz * (c[axisIndex] - a[axisIndex])) / det;
    const w = ((b[axisIndex] - a[axisIndex]) * dz - dp * (b[2] - a[2])) / det;
    const u = 1 - v - w;
    const tol = 1e-6;
    if (u < -tol || v < -tol || w < -tol) continue;
    const value = u * a[tangentIndex] + v * b[tangentIndex] + w * c[tangentIndex];
    if (Number.isFinite(value)) values.push(value);
  }
  return values;
}

/**
 * Paroi extérieure et intérieure au plan de coupe, à la hauteur de la clé, pour un côté donné.
 * Les valeurs sont triées et dédoublonnées : la plus grande est la face extérieure, la suivante
 * est la face intérieure (les cloisons éventuelles donnent des valeurs plus petites).
 */
function localWallExtent(
  triangles: Triangle[],
  axis: SplitAxis,
  position: number,
  z: number,
  side: 1 | -1,
): { outer: number; inner: number } | null {
  const sorted = tangentCrossings(triangles, axis, position, z)
    .map((value) => side * value)
    .filter((value) => value > 0)
    .sort((a, b) => b - a)
    .filter((value, index, all) => index === 0 || all[index - 1] - value > 1e-3);
  return sorted.length >= 2 ? { outer: sorted[0], inner: sorted[1] } : null;
}

/** État des clés d'assemblage réellement posées par la découpe. */
export type KeyStatus = 'both' | 'single' | 'none';

/** Résultat de `splitClosedMesh` : les deux pièces et l'état des clés d'assemblage. */
export interface SplitResult {
  parts: [Triangle[], Triangle[]];
  keyStatus: KeyStatus;
  notice: string | null;
}

const NOTICE_NO_KEY =
  'Coupe lisse : aucune clé ne peut être ancrée à ce plan (paroi trop fine ou plan trop près du bord).';
const NOTICE_SINGLE_KEY =
  'Une seule clé a pu être ancrée : la seconde manque de matière de ce côté du plan.';

export async function splitClosedMesh(
  triangles: Triangle[],
  axis: SplitAxis,
  position: number,
  height: number,
  span: number,
  clearance = INITIAL_CONFIG.keyClearance,
  draftDeg = 0,
): Promise<SplitResult> {
  const kernel = await getKernel();
  const mesh = indexedMesh(kernel, triangles);
  let solid: any;
  try {
    // Un maillage ouvert ne doit jamais partir en découpe : Manifold le signalerait plus tard
    // (ou exporterait une pièce invalide en silence). On refuse explicitement.
    try {
      solid = new kernel.Manifold(mesh);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'erreur du noyau';
      throw new Error(`Maillage non fermé (${detail}) : découpe annulée.`);
    }
    const meshStatus = solid.status();
    if (meshStatus !== 'NoError') {
      throw new Error(`Maillage non fermé (${meshStatus}) : découpe annulée.`);
    }

    const [positive, negative] = solid.splitByPlane(axis === 'x' ? [1, 0, 0] : [0, 1, 0], position);
    try {
      const posStatus = positive.status();
      const negStatus = negative.status();
      const splitStatus = posStatus !== 'NoError' ? posStatus : negStatus;
      if (splitStatus !== 'NoError') {
        throw new Error(`La coupe a produit un maillage invalide (${splitStatus}) : découpe annulée.`);
      }
      const keyZ = Math.max(3, Math.min(height - 8, height * 0.55));
      const tanDraft = Math.tan(((Number.isFinite(draftDeg) ? draftDeg : 0) * Math.PI) / 180);
      const keyHalfAtPlane = (KEY_WIDTH_AT_PLANE + clearance) / 2;
      // Le bord extérieur de chaque clé est aligné sur la paroi extérieure *locale* au plan de
      // coupe : sur un bac rond décentré ou près d'un coin arrondi, la paroi est plus proche du
      // centre que la demi-empreinte globale `span / 2`, et une clé calée sur celle-ci traverserait
      // la paroi (ou s'en détacherait). La mesure est faite aux deux extrémités de l'empreinte en
      // profondeur (la paroi d'une forme convexe y est plus étroite d'un côté ou de l'autre selon
      // le signe de la position). Aucune clé n'est posée si la paroi est trop fine pour l'ancrer :
      // mieux vaut une coupe lisse qu'une clé flottante dans l'export.
      const depthStart = position - KEY_DEPTH;
      const depthEnd = position + KEY_ROOT_OVERLAP;
      const keyCenterFor = (side: 1 | -1): number | null => {
        const plane = localWallExtent(triangles, axis, position, keyZ, side);
        const start = localWallExtent(triangles, axis, depthStart, keyZ, side);
        const end = localWallExtent(triangles, axis, depthEnd, keyZ, side);
        if (!plane || !start || !end) return null;
        const wall = plane.outer - plane.inner;
        if (wall < KEY_WALL_MARGIN + MIN_KEY_EMBED) return null;
        const outer = Math.min(plane.outer, start.outer, end.outer);
        // Ancrage réel au plan de coupe : la clé doit pénétrer la paroi d'au moins
        // MIN_KEY_EMBED, sinon elle n'est liée que par contact de face (clé flottante).
        const embed = outer - KEY_WALL_MARGIN - plane.inner;
        if (embed < MIN_KEY_EMBED) return null;
        const globalLimit = span / 2 + keyZ * tanDraft - keyHalfAtPlane - KEY_WALL_MARGIN;
        const center = Math.min(outer - keyHalfAtPlane - KEY_WALL_MARGIN, globalLimit);
        return center > KEY_WIDTH_AT_PLANE ? side * center : null;
      };
      const centers = [keyCenterFor(1), keyCenterFor(-1)].filter((c): c is number => c !== null);

      const extract = (part: any): Triangle[] => {
        const partMesh = part.getMesh();
        try {
          return extractTriangles(partMesh);
        } finally {
          partMesh.delete?.();
        }
      };

      if (centers.length === 0) {
        const first = extract(positive);
        const second = extract(negative);
        if (!first.length || !second.length) throw new Error('Le plan de coupe doit traverser le bac.');
        return { parts: [first, second], keyStatus: 'none', notice: NOTICE_NO_KEY };
      }

      const makeKey = (female: boolean, tangent: number) => {
        const halfAtPlane = (KEY_WIDTH_AT_PLANE + (female ? clearance : 0)) / 2;
        const halfAtTip = (KEY_WIDTH_AT_TIP + (female ? clearance : 0)) / 2;
        // Profil toujours anti-horaire (CrossSection rejette un contour horaire) :
        // l'axe X inverse l'ordre des sommets par rapport à l'axe Y.
        const profile = axis === 'x'
          ? [[0, -halfAtPlane], [0, halfAtPlane], [-KEY_DEPTH, halfAtTip], [-KEY_DEPTH, -halfAtTip]]
          : [[-halfAtPlane, 0], [-halfAtTip, -KEY_DEPTH], [halfAtTip, -KEY_DEPTH], [halfAtPlane, 0]];
        const crossSection = new kernel.CrossSection([profile]);
        // Clé mâle : KEY_ROOT_OVERLAP de matière dans la pièce qui la porte, sinon l'union ne
        // tient qu'en contact de face au plan de coupe. La cavité femelle reste au plan exact
        // (jeu axial = KEY_ROOT_OVERLAP avec la pointe de la clé).
        const depthOffset = female ? 0 : KEY_ROOT_OVERLAP;
        const prism = crossSection.extrude(KEY_HEIGHT).translate(
          axis === 'x' ? [position + depthOffset, tangent, keyZ] : [tangent, position + depthOffset, keyZ],
        );
        crossSection.delete();
        return prism;
      };
      const maleKeys = centers.map((c) => makeKey(false, c));
      const femaleKeys = centers.map((c) => makeKey(true, c));
      const maleUnion = kernel.Manifold.union([positive, ...maleKeys]);
      const cavityUnion = kernel.Manifold.union(femaleKeys);
      const keyedNegative = kernel.Manifold.difference(negative, cavityUnion);
      try {
        const keyStatus: KeyStatus = centers.length >= 2 ? 'both' : 'single';
        const maleStatus = maleUnion.status();
        const negativeStatus = keyedNegative.status();
        const keyedStatus = maleStatus !== 'NoError' ? maleStatus : negativeStatus;
        if (keyedStatus !== 'NoError') {
          throw new Error(`Les clés ont produit un maillage invalide (${keyedStatus}) : découpe annulée.`);
        }
        const first = extract(maleUnion);
        const second = extract(keyedNegative);
        if (!first.length || !second.length) throw new Error('Le plan de coupe doit traverser le bac.');
        return {
          parts: [first, second],
          keyStatus,
          notice: keyStatus === 'both' ? null : NOTICE_SINGLE_KEY,
        };
      } finally {
        maleUnion.delete(); cavityUnion.delete(); keyedNegative.delete();
        maleKeys.forEach((key: any) => key.delete()); femaleKeys.forEach((key: any) => key.delete());
      }
    } finally { positive.delete(); negative.delete(); }
  } finally { solid?.delete?.(); mesh.delete?.(); }
}
