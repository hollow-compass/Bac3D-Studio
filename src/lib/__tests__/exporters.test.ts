import { afterEach, describe, expect, it } from 'vitest';
import { PRESETS, type Triangle } from '../types';
import { setLang } from '../i18n';
import { generateBinTriangles } from '../geometry';
import {
  buildZipArchive,
  computeCRC32,
  export3MFBlob,
  exportSTLBlob,
} from '../exporters';

const encoder = new TextEncoder();
const singleTriangle: Triangle[] = [[[0, 0, 0], [10, 0, 0], [0, 10, 0]]];

async function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

describe('exporters — STL binaire', () => {
  it('respecte la disposition binaire 84 + 50 × triangles', async () => {
    const blob = exportSTLBlob(PRESETS.resin_default, singleTriangle);
    expect(blob.type).toBe('application/sla');
    expect(blob.size).toBe(84 + 50 * 1);

    const bytes = await bytesOf(blob);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(80, true)).toBe(1);

    const header = new TextDecoder().decode(bytes.subarray(0, 35));
    expect(header).toBe('Binary STL exported by Bac3D Studio');
  });

  it('déclare le nombre réel de triangles du maillage généré', async () => {
    const tris = generateBinTriangles(PRESETS.standard_bin);
    const blob = exportSTLBlob(PRESETS.standard_bin, tris);
    expect(blob.size).toBe(84 + 50 * tris.length);

    const view = new DataView(await blob.arrayBuffer());
    expect(view.getUint32(80, true)).toBe(tris.length);
  });
});

describe('exporters — CRC32', () => {
  it('retrouve le vecteur de contrôle standard', () => {
    // Vecteur publié : CRC32("123456789") = 0xCBF43926.
    expect(computeCRC32(encoder.encode('123456789'))).toBe(0xcbf43926);
    expect(computeCRC32(new Uint8Array(0))).toBe(0);
  });
});

describe('exporters — archive ZIP', () => {
  it('émet l’en-tête local et l’entrée du répertoire central', async () => {
    const data = encoder.encode('hello STL');
    const blob = buildZipArchive([{ name: 'piece.stl', data }]);
    const bytes = await bytesOf(blob);
    const view = new DataView(bytes.buffer);

    // En-tête de fichier local.
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(14, true)).toBe(computeCRC32(data));
    expect(view.getUint32(18, true)).toBe(data.length);
    expect(view.getUint32(22, true)).toBe(data.length);

    // Fin du répertoire central (22 octets, sans commentaire).
    const eocd = bytes.length - 22;
    expect(view.getUint32(eocd, true)).toBe(0x06054b50);
    expect(view.getUint16(eocd + 8, true)).toBe(1);
    expect(view.getUint16(eocd + 10, true)).toBe(1);

    const centralOffset = view.getUint32(eocd + 16, true);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);
    expect(view.getUint16(centralOffset + 28, true)).toBe('piece.stl'.length);
    expect(view.getUint32(centralOffset + 16, true)).toBe(computeCRC32(data));
    expect(view.getUint32(centralOffset + 20, true)).toBe(data.length);
    expect(view.getUint32(centralOffset + 24, true)).toBe(data.length);
    expect(view.getUint32(centralOffset + 42, true)).toBe(0);
  });
});

describe('exporters — 3MF', () => {
  afterEach(() => {
    setLang('fr');
  });

  it('retourne un blob 3MF non vide avec le type attendu', async () => {
    const blob = export3MFBlob(PRESETS.resin_default, 'mk4', singleTriangle);
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe('application/vnd.ms-package.3dmanufacturing-3dmodel+xml');

    const bytes = await bytesOf(blob);
    expect(new DataView(bytes.buffer).getUint32(0, true)).toBe(0x04034b50);
  });

  it('déclare xml:lang selon la langue active', async () => {
    const readModel = async (): Promise<string> =>
      new TextDecoder().decode(await bytesOf(export3MFBlob(PRESETS.resin_default, 'mk4', singleTriangle)));

    setLang('fr');
    expect(await readModel()).toContain('xml:lang="fr-FR"');

    setLang('en');
    expect(await readModel()).toContain('xml:lang="en-US"');
  });
});
