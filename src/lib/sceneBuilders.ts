import * as THREE from 'three';
import { t } from './i18n';
import { MeshStats, PrinterKey, PrinterSpec, ShapeType, Triangle, getPrinterSpec } from './types';

export interface DimAnchor {
  pos: THREE.Vector3;
  text: string;
}

export function clearGroupResources(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0] as THREE.Mesh | THREE.Line;
    group.remove(child);
    if ('geometry' in child && child.geometry) {
      child.geometry.dispose();
    }
    if ('material' in child && child.material) {
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  }
}

export function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function rebuildPrintBedGroup(
  bedGroup: THREE.Group,
  keyLight: THREE.DirectionalLight,
  printerKey: PrinterKey,
  isSoftwareGl: boolean,
  customPrinters: PrinterSpec[] = [],
): void {
  clearGroupResources(bedGroup);
  const printer = getPrinterSpec(printerKey, customPrinters);
  const bx = printer.x;
  const by = printer.y;
  const bz = printer.z;

  const plateGeo = new THREE.BoxGeometry(bx, by, 2);
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x151d2b,
    roughness: 0.78,
    metalness: 0.2,
  });
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, 0, -1.05);
  plateMesh.receiveShadow = !isSoftwareGl;
  bedGroup.add(plateMesh);

  const gridPoints: THREE.Vector3[] = [];
  for (let x = -bx / 2; x <= bx / 2 + 0.01; x += 10) {
    gridPoints.push(new THREE.Vector3(x, -by / 2, 0.02), new THREE.Vector3(x, by / 2, 0.02));
  }
  for (let y = -by / 2; y <= by / 2 + 0.01; y += 10) {
    gridPoints.push(new THREE.Vector3(-bx / 2, y, 0.02), new THREE.Vector3(bx / 2, y, 0.02));
  }
  const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPoints);
  const gridMat = new THREE.LineBasicMaterial({ color: 0x26344a, transparent: true, opacity: 0.65 });
  bedGroup.add(new THREE.LineSegments(gridGeo, gridMat));

  const borderPts = [
    new THREE.Vector3(-bx / 2, -by / 2, 0.08),
    new THREE.Vector3(bx / 2, -by / 2, 0.08),
    new THREE.Vector3(bx / 2, by / 2, 0.08),
    new THREE.Vector3(-bx / 2, by / 2, 0.08),
  ];
  bedGroup.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(borderPts),
      new THREE.LineBasicMaterial({ color: 0xfa6831 }),
    ),
  );

  const volBox = new THREE.BoxGeometry(bx, by, bz);
  const volGeo = new THREE.EdgesGeometry(volBox);
  volBox.dispose();
  const volLines = new THREE.LineSegments(
    volGeo,
    new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35 }),
  );
  volLines.position.set(0, 0, bz / 2);
  bedGroup.add(volLines);

  if (!isSoftwareGl) {
    const extent = Math.max(bx, by) * 0.65;
    keyLight.shadow.camera.left = -extent;
    keyLight.shadow.camera.right = extent;
    keyLight.shadow.camera.top = extent;
    keyLight.shadow.camera.bottom = -extent;
    keyLight.shadow.camera.updateProjectionMatrix();
  }

  const originX = -bx / 2;
  const originY = -by / 2;
  const axisLen = 22;
  const makeAxis = (dx: number, dy: number, dz: number, col: number) => {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(originX, originY, 0.2),
      new THREE.Vector3(originX + dx, originY + dy, 0.2 + dz),
    ]);
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: col }));
  };
  bedGroup.add(makeAxis(axisLen, 0, 0, 0xef4444));
  bedGroup.add(makeAxis(0, axisLen, 0, 0x22c55e));
  bedGroup.add(makeAxis(0, 0, axisLen, 0x38bdf8));
}

/** Pas de quantification de THREE.EdgesGeometry (precisionPoints = 4). */
const EDGE_PRECISION = 1e4;
/**
 * Facteur d'encodage des clés d'arêtes : `id0 * EDGE_KEY_STRIDE + id1`.
 * Comme les identifiants restent < 2^19 (voir EDGE_FAST_MAX_CORNERS), la clé est toujours
 * un entier exact représentable en double précision (< 2^53).
 */
const EDGE_KEY_STRIDE = 1 << 26;
/**
 * Au-delà de 2^19 coins (≈ 175 000 triangles), on préfère three.js : la table d'adressage
 * ouvert garderait plusieurs Mo et ce gabarit n'est jamais atteint par le générateur de bacs.
 */
const EDGE_FAST_MAX_CORNERS = 1 << 19;
/** Angle (degrés) au-delà duquel une arête est affichée : chemin rapide et repli three.js doivent partager la même valeur. */
const EDGE_THRESHOLD_DEG = 26;

/**
 * Extraction d'arêtes équivalente à `new THREE.EdgesGeometry(geometry, thresholdAngle)`.
 *
 * On reproduit à l'identique l'algorithme de three.js (quantification des sommets à 1e-4,
 * appariement des arêtes opposées, seuil d'angle dièdre, arêtes de bord conservées), mais :
 * - les clés d'arêtes sont des entiers (id0 * 2^26 + id1) au lieu de chaînes concaténées ;
 * - les normales de face sont calculées à la volée, sans allouer de Vector3/Triangle.
 * Les coordonnées écrites sont toujours celles du triangle qui a créé l'arête, donc les
 * positions produites sont bit-à-bit identiques à celles de three.js.
 *
 * @returns les positions (x, y, z par sommet, 2 sommets par segment) ou `null` si le maillage
 * dépasse les bornes du chemin rapide (taille ou coordonnées) ; l'appelant retombe alors sur three.js.
 */
function extractEdgePositions(positions: Float32Array, thresholdAngle: number): Float32Array | null {
  const triangleCount = Math.floor(positions.length / 9);
  if (triangleCount === 0) return new Float32Array(0);
  const cornerCount = triangleCount * 3;
  if (cornerCount > EDGE_FAST_MAX_CORNERS) return null;

  const thresholdDot = Math.cos((Math.PI / 180) * thresholdAngle);

  // Les coordonnées quantifiées doivent tenir dans un entier 32 bits pour la table d'adressage
  // ouvert : on borne à ±20 000 mm (très au-delà de tout plateau d'impression).
  for (let i = 0; i < positions.length; i++) {
    const v = positions[i];
    if (v > 20000 || v < -20000) return null;
  }

  // Internement des sommets par adressage ouvert : même critère d'égalité que les hashs
  // textuels de three.js (coordonnées quantifiées à 1e-4), mais sans allouer de chaînes.
  let capacity = 16;
  while (capacity <= cornerCount) capacity *= 2;
  const tableMask = capacity - 1;
  const tableUsed = new Uint8Array(capacity);
  const tableX = new Int32Array(capacity);
  const tableY = new Int32Array(capacity);
  const tableZ = new Int32Array(capacity);
  const tableId = new Int32Array(capacity);
  let vertexCount = 0;

  const internVertex = (x: number, y: number, z: number): number => {
    const qx = Math.round(x * EDGE_PRECISION) | 0;
    const qy = Math.round(y * EDGE_PRECISION) | 0;
    const qz = Math.round(z * EDGE_PRECISION) | 0;
    let hash = Math.imul(qx, 0x8da6b343) ^ Math.imul(qy, 0xd8163841) ^ Math.imul(qz, 0xcb1ab31f);
    hash = (hash ^ (hash >>> 16)) >>> 0;
    let slot = hash & tableMask;
    for (;;) {
      if (tableUsed[slot] === 0) {
        tableUsed[slot] = 1;
        tableX[slot] = qx;
        tableY[slot] = qy;
        tableZ[slot] = qz;
        tableId[slot] = vertexCount;
        return vertexCount++;
      }
      if (tableX[slot] === qx && tableY[slot] === qy && tableZ[slot] === qz) return tableId[slot];
      slot = (slot + 1) & tableMask;
    }
  };

  // Clé d'arête -> index d'entrée dans edgeData, ou -1 quand l'arête a été appariée (annulée).
  const edgeMap = new Map<number, number>();
  // 9 nombres par entrée : (x,y,z) du sommet 0, (x,y,z) du sommet 1, normale de la face.
  const edgeData: number[] = [];
  const vertices: number[] = [];

  const ids = [0, 0, 0];
  const xs = [0, 0, 0];
  const ys = [0, 0, 0];
  const zs = [0, 0, 0];

  for (let t = 0; t < triangleCount; t++) {
    const o = t * 9;
    const ax = positions[o];
    const ay = positions[o + 1];
    const az = positions[o + 2];
    const bx = positions[o + 3];
    const by = positions[o + 4];
    const bz = positions[o + 5];
    const cx = positions[o + 6];
    const cy = positions[o + 7];
    const cz = positions[o + 8];

    xs[0] = ax; ys[0] = ay; zs[0] = az;
    xs[1] = bx; ys[1] = by; zs[1] = bz;
    xs[2] = cx; ys[2] = cy; zs[2] = cz;

    // Même critère de regroupement de sommets que three.js : quantification à 1e-4.
    ids[0] = internVertex(ax, ay, az);
    ids[1] = internVertex(bx, by, bz);
    ids[2] = internVertex(cx, cy, cz);

    // Triangle dégénéré : ignoré, comme dans THREE.EdgesGeometry.
    if (ids[0] === ids[1] || ids[1] === ids[2] || ids[2] === ids[0]) continue;

    // Normale de face : réplique exacte de THREE.Triangle.getNormal().
    // target = c - b, puis target × (a - b), puis normalisation.
    const cbx = cx - bx;
    const cby = cy - by;
    const cbz = cz - bz;
    const abx = ax - bx;
    const aby = ay - by;
    const abz = az - bz;
    let nx = cby * abz - cbz * aby;
    let ny = cbz * abx - cbx * abz;
    let nz = cbx * aby - cby * abx;
    const lengthSq = nx * nx + ny * ny + nz * nz;
    if (lengthSq > 0) {
      const inverse = 1 / Math.sqrt(lengthSq);
      nx *= inverse;
      ny *= inverse;
      nz *= inverse;
    } else {
      nx = 0;
      ny = 0;
      nz = 0;
    }

    for (let j = 0; j < 3; j++) {
      const jNext = j === 2 ? 0 : j + 1;
      const id0 = ids[j];
      const id1 = ids[jNext];
      const edgeKey = id0 * EDGE_KEY_STRIDE + id1;
      const reverseKey = id1 * EDGE_KEY_STRIDE + id0;
      const sibling = edgeMap.get(reverseKey);

      if (sibling !== undefined && sibling >= 0) {
        const base = sibling * 9;
        if (nx * edgeData[base + 6] + ny * edgeData[base + 7] + nz * edgeData[base + 8] <= thresholdDot) {
          vertices.push(xs[j], ys[j], zs[j], xs[jNext], ys[jNext], zs[jNext]);
        }
        edgeMap.set(reverseKey, -1);
      } else if (!edgeMap.has(edgeKey)) {
        const entryIndex = edgeData.length / 9;
        edgeData.push(xs[j], ys[j], zs[j], xs[jNext], ys[jNext], zs[jNext], nx, ny, nz);
        edgeMap.set(edgeKey, entryIndex);
      }
    }
  }

  // Arêtes de bord restantes, dans l'ordre d'insertion (comme la Map de three.js).
  for (const entryIndex of edgeMap.values()) {
    if (entryIndex < 0) continue;
    const base = entryIndex * 9;
    vertices.push(
      edgeData[base],
      edgeData[base + 1],
      edgeData[base + 2],
      edgeData[base + 3],
      edgeData[base + 4],
      edgeData[base + 5],
    );
  }

  return new Float32Array(vertices);
}

export function buildBinMeshPair(
  triangles: Triangle[],
  display: { filamentColor: string; xray: boolean; wireframe: boolean },
  isSoftwareGl: boolean,
): { binMesh: THREE.Mesh; binEdges: THREE.LineSegments } {
  const positions = new Float32Array(triangles.length * 9);
  for (let i = 0; i < triangles.length; i++) {
    const [a, b, c] = triangles[i];
    const base = i * 9;
    positions[base] = a[0];
    positions[base + 1] = a[1];
    positions[base + 2] = a[2];
    positions[base + 3] = b[0];
    positions[base + 4] = b[1];
    positions[base + 5] = b[2];
    positions[base + 6] = c[0];
    positions[base + 7] = c[1];
    positions[base + 8] = c[2];
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(display.filamentColor),
    roughness: 0.36,
    metalness: 0.08,
    transparent: display.xray,
    opacity: display.xray ? 0.42 : 1.0,
    wireframe: display.wireframe,
    side: THREE.FrontSide,
  });

  const binMesh = new THREE.Mesh(geometry, material);
  binMesh.castShadow = !isSoftwareGl;
  binMesh.receiveShadow = !isSoftwareGl;

  const fastEdgePositions = extractEdgePositions(positions, EDGE_THRESHOLD_DEG);
  let edgesGeo: THREE.BufferGeometry;
  if (fastEdgePositions) {
    edgesGeo = new THREE.BufferGeometry();
    edgesGeo.setAttribute('position', new THREE.BufferAttribute(fastEdgePositions, 3));
  } else {
    // Maillage hors bornes du chemin rapide : repli sur l'implémentation three.js.
    edgesGeo = new THREE.EdgesGeometry(geometry, EDGE_THRESHOLD_DEG);
  }
  const edgesMat = new THREE.LineBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: display.xray ? 0.35 : 0.48,
  });
  const binEdges = new THREE.LineSegments(edgesGeo, edgesMat);
  binEdges.visible = !display.wireframe;

  return { binMesh, binEdges };
}

export function rebuildDimensionsGroup(
  dimGroup: THREE.Group,
  showDimensions: boolean,
  shape: ShapeType,
  stats: MeshStats,
): Record<string, DimAnchor | null> {
  clearGroupResources(dimGroup);
  if (!showDimensions) return {};

  const isRound = shape === 'round';
  const anchors: Record<string, DimAnchor | null> = {};

  const addDimSegment = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    ext1: THREE.Vector3,
    ext2: THREE.Vector3,
    color: number,
  ) => {
    const geo = new THREE.BufferGeometry().setFromPoints([ext1, p1, p1, p2, p2, ext2]);
    dimGroup.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color })));
  };

  const offset = 14;
  const yFrontBase = -stats.baseL * 0.5 - offset;
  const yFrontTop = -stats.topL * 0.5 - offset;
  const xRightBase = stats.baseW * 0.5 + offset;
  const xLeftTop = stats.topMinX - offset;

  addDimSegment(
    new THREE.Vector3(-stats.baseW * 0.5, yFrontBase, 0.3),
    new THREE.Vector3(stats.baseW * 0.5, yFrontBase, 0.3),
    new THREE.Vector3(-stats.baseW * 0.5, -stats.baseL * 0.5, 0.3),
    new THREE.Vector3(stats.baseW * 0.5, -stats.baseL * 0.5, 0.3),
    0x38bdf8,
  );
  anchors.baseX = {
    pos: new THREE.Vector3(0, yFrontBase, 0.3),
    text: isRound
      ? t('lib.scene.baseRound', { value: stats.baseW.toFixed(1) })
      : t('lib.scene.baseX', { value: stats.baseW.toFixed(1) }),
  };

  if (Math.abs(stats.topW - stats.baseW) > 0.15) {
    addDimSegment(
      new THREE.Vector3(stats.topMinX, yFrontTop, stats.height),
      new THREE.Vector3(stats.topMaxX, yFrontTop, stats.height),
      new THREE.Vector3(stats.topMinX, -stats.topL * 0.5, stats.height),
      new THREE.Vector3(stats.topMaxX, -stats.topL * 0.5, stats.height),
      0xfa6831,
    );
    anchors.topX = {
      pos: new THREE.Vector3((stats.topMinX + stats.topMaxX) * 0.5, yFrontTop, stats.height),
      text: isRound && !stats.hasSpout
        ? t('lib.scene.topRound', { value: stats.topW.toFixed(1) })
        : t('lib.scene.topX', { value: stats.topW.toFixed(1) }),
    };
  } else {
    anchors.topX = null;
  }

  if (!isRound) {
    addDimSegment(
      new THREE.Vector3(xRightBase, -stats.baseL * 0.5, 0.3),
      new THREE.Vector3(xRightBase, stats.baseL * 0.5, 0.3),
      new THREE.Vector3(stats.baseW * 0.5, -stats.baseL * 0.5, 0.3),
      new THREE.Vector3(stats.baseW * 0.5, stats.baseL * 0.5, 0.3),
      0x38bdf8,
    );
    anchors.baseY = {
      pos: new THREE.Vector3(xRightBase, 0, 0.3),
      text: t('lib.scene.baseY', { value: stats.baseL.toFixed(1) }),
    };
  } else {
    anchors.baseY = null;
  }

  addDimSegment(
    new THREE.Vector3(xLeftTop, -stats.topL * 0.5, 0),
    new THREE.Vector3(xLeftTop, -stats.topL * 0.5, stats.height),
    new THREE.Vector3(-stats.baseW * 0.5, -stats.baseL * 0.5, 0),
    new THREE.Vector3(stats.topMinX, -stats.topL * 0.5, stats.height),
    0x34d399,
  );
  anchors.heightZ = {
    pos: new THREE.Vector3(xLeftTop, -stats.topL * 0.5, stats.height * 0.5),
    text: t('lib.scene.z', { value: stats.height.toFixed(1) }),
  };

  return anchors;
}
