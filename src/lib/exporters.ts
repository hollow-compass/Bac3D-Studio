import { generateBinTriangles, resolveBinGeometry } from './geometry';
import { locale } from './i18n';
import { BacParams, PrinterKey, PrinterSpec, SplitAxis, Triangle, Vec3, getPrinterSpec } from './types';

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

interface Bounds2D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Accumule la boîte englobante XY d'un sommet (bornes vides : min = +∞, max = -∞). */
function extendBounds(b: Bounds2D, v: Vec3): void {
  if (v[0] < b.minX) b.minX = v[0];
  if (v[0] > b.maxX) b.maxX = v[0];
  if (v[1] < b.minY) b.minY = v[1];
  if (v[1] > b.maxY) b.maxY = v[1];
}

function boundsOfVertices(vertices: readonly Vec3[]): Bounds2D {
  const b: Bounds2D = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const v of vertices) extendBounds(b, v);
  return b;
}

function boundsOfTriangles(parts: Iterable<Triangle[]>): Bounds2D {
  const b: Bounds2D = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const part of parts) {
    for (const tri of part) {
      for (const v of tri) extendBounds(b, v);
    }
  }
  return b;
}

export function getExportFilename(cfg: BacParams, ext: 'stl' | '3mf'): string {
  const g = resolveBinGeometry(cfg);
  const dimTag = g.isRound
    ? `D${Math.round(g.W)}xH${Math.round(g.H)}`
    : `${Math.round(g.W)}x${Math.round(g.L)}x${Math.round(g.H)}`;
  const draftTag = g.draftDeg > 0 ? `_dep${g.draftDeg}deg` : '';
  return `Bac3D_${dimTag}${draftTag}.${ext}`;
}

export function exportSTLBlob(cfg: BacParams, precomputedTris?: Triangle[]): Blob {
  const tris = precomputedTris ?? generateBinTriangles(cfg);
  const numTris = tris.length;
  const buffer = new ArrayBuffer(84 + numTris * 50);
  const view = new DataView(buffer);

  const header = 'Binary STL exported by Bac3D Studio (units: mm)';
  for (let i = 0; i < 80; i++) {
    view.setUint8(i, i < header.length ? header.charCodeAt(i) : 0);
  }
  view.setUint32(80, numTris, true);

  let offset = 84;
  for (let i = 0; i < numTris; i++) {
    const [a, b, c] = tris[i];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);

    view.setFloat32(offset + 12, a[0], true);
    view.setFloat32(offset + 16, a[1], true);
    view.setFloat32(offset + 20, a[2], true);

    view.setFloat32(offset + 24, b[0], true);
    view.setFloat32(offset + 28, b[1], true);
    view.setFloat32(offset + 32, b[2], true);

    view.setFloat32(offset + 36, c[0], true);
    view.setFloat32(offset + 40, c[1], true);
    view.setFloat32(offset + 44, c[2], true);

    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return new Blob([buffer], { type: 'application/sla' });
}

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

export function computeCRC32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipArchive(files: ZipEntryInput[], mimeType = 'application/zip'): Blob {
  const encoder = new TextEncoder();
  const localParts: BlobPart[] = [];
  const centralParts: BlobPart[] = [];
  let localOffset = 0;

  for (const f of files) {
    const nameBytes = encoder.encode(f.name);
    const data = f.data;
    const crc = computeCRC32(data);
    const size = data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x0021, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader as unknown as BlobPart, data as unknown as BlobPart);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x0021, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, localOffset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader as unknown as BlobPart);
    localOffset += localHeader.length + size;
  }

  const centralDirOffset = localOffset;
  let centralDirSize = 0;
  for (const cp of centralParts) centralDirSize += (cp as Uint8Array).byteLength;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, centralDirOffset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd as unknown as BlobPart], { type: mimeType });
}

export function export3MFBlob(cfg: BacParams, printerKey: PrinterKey, precomputedTris?: Triangle[]): Blob {
  const tris = precomputedTris ?? generateBinTriangles(cfg);
  const vertexMap = new Map<string, number>();
  const vertices: Vec3[] = [];
  const triIndices: Array<[number, number, number]> = [];

  const getVertexIndex = (pt: Vec3): number => {
    const key = `${pt[0].toFixed(4)},${pt[1].toFixed(4)},${pt[2].toFixed(4)}`;
    let idx = vertexMap.get(key);
    if (idx === undefined) {
      idx = vertices.length;
      vertexMap.set(key, idx);
      vertices.push(pt);
    }
    return idx;
  };

  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const v1 = getVertexIndex(a);
    const v2 = getVertexIndex(b);
    const v3 = getVertexIndex(c);
    if (v1 !== v2 && v2 !== v3 && v1 !== v3) {
      triIndices.push([v1, v2, v3]);
    }
  }

  const customPrinters = 'customPrinters' in cfg && Array.isArray(cfg.customPrinters)
    ? cfg.customPrinters as PrinterSpec[] : [];
  const printer = getPrinterSpec(printerKey, customPrinters);
  // Centrage exact de la boîte englobante réelle sur le plateau : prend en compte le bec verseur
  // et fonctionne aussi pour un assemblage de plusieurs pièces (découpe).
  const bounds = boundsOfVertices(vertices);
  const hasGeometry = vertices.length > 0;
  const cx = (hasGeometry ? printer.x * 0.5 - (bounds.minX + bounds.maxX) * 0.5 : 0).toFixed(3);
  const cy = (hasGeometry ? printer.y * 0.5 - (bounds.minY + bounds.maxY) * 0.5 : 0).toFixed(3);

  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n' +
    '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n' +
    '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n' +
    '</Types>\n';

  const relsXml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n' +
    '  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n' +
    '</Relationships>\n';

  const xmlParts: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>\n',
    `<model unit="millimeter" xml:lang="${locale()}" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n`,
    '  <metadata name="Title">Bac3D Studio</metadata>\n',
    '  <metadata name="Designer">Bac3D Studio</metadata>\n',
    '  <resources>\n',
    '    <object id="1" type="model">\n',
    '      <mesh>\n',
    '        <vertices>\n',
  ];

  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i];
    xmlParts.push(`          <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}"/>\n`);
  }

  xmlParts.push('        </vertices>\n        <triangles>\n');

  for (let i = 0; i < triIndices.length; i++) {
    const t = triIndices[i];
    xmlParts.push(`          <triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}"/>\n`);
  }

  xmlParts.push(
    '        </triangles>\n',
    '      </mesh>\n',
    '    </object>\n',
    '  </resources>\n',
    '  <build>\n',
    `    <item objectid="1" transform="1 0 0 0 1 0 0 0 1 ${cx} ${cy} 0.000"/>\n`,
    '  </build>\n',
    '</model>\n',
  );

  const encoder = new TextEncoder();
  return buildZipArchive(
    [
      { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
      { name: '_rels/.rels', data: encoder.encode(relsXml) },
      { name: '3D/3dmodel.model', data: encoder.encode(xmlParts.join('')) },
    ],
    'application/vnd.ms-package.3dmanufacturing-3dmodel+xml',
  );
}

export interface SplitLayout {
  parts: [Triangle[], Triangle[]];
  /** Empreinte au sol des deux pièces une fois disposées côte à côte (mm). */
  width: number;
  length: number;
}

/**
 * Dispose les deux pièces de part et d'autre d'un écart, le long de l'axe de coupe :
 * l'empreinte au sol reste ainsi proche de celle du bac d'origine (au lieu de doubler
 * la plus grande dimension).
 */
export function layoutSplitParts(parts: [Triangle[], Triangle[]], axis: SplitAxis = 'x', gap = 8): SplitLayout {
  const bounds = parts.map((part) => boundsOfTriangles([part]));

  const shifts = [0, 0];
  if (Number.isFinite(bounds[0].minX) && Number.isFinite(bounds[1].minX)) {
    shifts[0] = axis === 'x'
      ? -(bounds[0].maxX + gap / 2)
      : -(bounds[0].maxY + gap / 2);
    shifts[1] = axis === 'x'
      ? gap / 2 - bounds[1].minX
      : gap / 2 - bounds[1].minY;
  }

  const moved = parts.map((part, index) => part.map((tri) => tri.map((v) => (
    axis === 'x' ? [v[0] + shifts[index], v[1], v[2]] : [v[0], v[1] + shifts[index], v[2]]
  ) as Vec3))) as [Triangle[], Triangle[]];

  const total = boundsOfTriangles(moved);

  return {
    parts: moved,
    width: Number.isFinite(total.minX) ? total.maxX - total.minX : 0,
    length: Number.isFinite(total.minY) ? total.maxY - total.minY : 0,
  };
}

/**
 * `precomputedLayout` évite un second `layoutSplitParts` (copie profonde de tous les triangles)
 * quand l'appelant a déjà mis les pièces en page — typiquement l'aperçu de découpe.
 * L'appelant garantit alors que ce layout correspond bien à `parts` et à `axis`.
 */
export function exportSplit3MFBlob(
  cfg: BacParams,
  printerKey: PrinterKey,
  parts: [Triangle[], Triangle[]],
  axis: SplitAxis = 'x',
  precomputedLayout?: SplitLayout,
): Blob {
  const layout = precomputedLayout ?? layoutSplitParts(parts, axis);
  return export3MFBlob(cfg, printerKey, [...layout.parts[0], ...layout.parts[1]]);
}

export async function exportSplitStlZip(cfg: BacParams, parts: [Triangle[], Triangle[]]): Promise<Blob> {
  const [a, b] = await Promise.all(parts.map(async (part) => new Uint8Array(await exportSTLBlob(cfg, part).arrayBuffer())));
  return buildZipArchive([{ name: 'Bac3D_piece_1.stl', data: a }, { name: 'Bac3D_piece_2.stl', data: b }]);
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
