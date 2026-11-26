import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { Triangle, Vec3, SplitAxis } from './types';

// Dimensions des clés d'assemblage trapézoïdales (mm)
const KEY_WIDTH_AT_PLANE = 10;
const KEY_WIDTH_AT_TIP = 6;
const KEY_DEPTH = 6;
const KEY_HEIGHT = 5;
// Marge conservée entre le bord extérieur de la clé et la paroi extérieure du bac.
const KEY_WALL_MARGIN = 0.8;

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

export async function splitClosedMesh(
  triangles: Triangle[],
  axis: SplitAxis,
  position: number,
  height: number,
  span: number,
  clearance = 0.25,
  draftDeg = 0,
): Promise<[Triangle[], Triangle[]]> {
  const kernel = await getKernel();
  const mesh = indexedMesh(kernel, triangles);
  const solid = new kernel.Manifold(mesh);
  try {
    const [positive, negative] = solid.splitByPlane(axis === 'x' ? [1, 0, 0] : [0, 1, 0], position);
    try {
      const keyZ = Math.max(3, Math.min(height - 8, height * 0.55));
      const tanDraft = Math.tan(((Number.isFinite(draftDeg) ? draftDeg : 0) * Math.PI) / 180);
      const keyHalfAtPlane = (KEY_WIDTH_AT_PLANE + clearance) / 2;
      // Le bord extérieur de la clé est aligné sur la paroi extérieure à la hauteur de la clé :
      // aucun débordement hors du bac et pas d'ouverture traversante dans la paroi au plan de joint.
      const outerHalfAtKeyZ = span / 2 + keyZ * tanDraft;
      const keyCenter = outerHalfAtKeyZ - keyHalfAtPlane - KEY_WALL_MARGIN;
      const centers = keyCenter > KEY_WIDTH_AT_PLANE ? [-keyCenter, keyCenter] : [];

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
        return [first, second];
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
        const prism = crossSection.extrude(KEY_HEIGHT).translate(axis === 'x' ? [position, tangent, keyZ] : [tangent, position, keyZ]);
        crossSection.delete();
        return prism;
      };
      const maleKeys = centers.map((c) => makeKey(false, c));
      const femaleKeys = centers.map((c) => makeKey(true, c));
      const maleUnion = kernel.Manifold.union([positive, ...maleKeys]);
      const cavityUnion = kernel.Manifold.union(femaleKeys);
      const keyedNegative = kernel.Manifold.difference(negative, cavityUnion);
      try {
        const first = extract(maleUnion);
        const second = extract(keyedNegative);
        if (!first.length || !second.length) throw new Error('Le plan de coupe doit traverser le bac.');
        return [first, second];
      } finally {
        maleUnion.delete(); cavityUnion.delete(); keyedNegative.delete();
        maleKeys.forEach((key: any) => key.delete()); femaleKeys.forEach((key: any) => key.delete());
      }
    } finally { positive.delete(); negative.delete(); }
  } finally { solid.delete(); mesh.delete?.(); }
}
