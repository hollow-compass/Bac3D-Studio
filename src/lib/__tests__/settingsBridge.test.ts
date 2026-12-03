import { afterEach, describe, expect, it } from 'vitest';
import {
  CONFIG_LS_SETTINGS_KEY,
  INITIAL_CONFIG,
  PRESETS,
  type BacConfig,
} from '../types';
import { loadInitialConfig, parseSavedSettings, serializeSettings } from '../settingsBridge';

const validConfig: BacConfig = {
  ...INITIAL_CONFIG,
  printer: 'bambu-a1',
  customPrinters: [
    { id: 'atelier-1', manufacturer: 'Atelier', name: 'Grand plateau', x: 200, y: 210, z: 220 },
  ],
  splitEnabled: true,
  splitAxis: 'y',
  splitPosition: 12.5,
  keyClearance: 0.35,
  filamentColor: '#10b981',
  activePreset: 'resin_xl',
  shape: 'rect',
  dimensionMode: 'outer',
  width: 180,
  length: 130,
  height: 30,
  cornerRadius: 8,
  wallThickness: 2.4,
  bottomThickness: 2.4,
  bottomChamfer: 0.8,
  innerFillet: 2.0,
  draftAngle: 5.0,
  lipWidth: 4.0,
  lipHeight: 2.2,
  cols: 2,
  rows: 2,
  dividerHeightPct: 60,
  hasSpout: false,
  stackable: false,
  fillLevelPct: 80,
};

const serializedFields = [
  'printer',
  'customPrinters',
  'splitEnabled',
  'splitAxis',
  'splitPosition',
  'keyClearance',
  'filamentColor',
  'activePreset',
  'shape',
  'dimensionMode',
  'width',
  'length',
  'height',
  'cornerRadius',
  'wallThickness',
  'bottomThickness',
  'bottomChamfer',
  'innerFillet',
  'draftAngle',
  'lipWidth',
  'lipHeight',
  'cols',
  'rows',
  'dividerHeightPct',
  'hasSpout',
  'stackable',
  'fillLevelPct',
] as const;

describe('settingsBridge — aller-retour', () => {
  it('préserve chaque champ sérialisé', () => {
    const restored = parseSavedSettings(JSON.parse(serializeSettings(validConfig)));
    expect(restored).not.toBeNull();
    for (const field of serializedFields) {
      expect(restored![field]).toEqual(validConfig[field]);
    }
  });

  it('les bascules d’affichage non sérialisées retombent sur les valeurs par défaut', () => {
    const restored = parseSavedSettings(JSON.parse(serializeSettings({ ...validConfig, xray: true, wireframe: true, showDimensions: false })));
    expect(restored!.xray).toBe(INITIAL_CONFIG.xray);
    expect(restored!.wireframe).toBe(INITIAL_CONFIG.wireframe);
    expect(restored!.showDimensions).toBe(INITIAL_CONFIG.showDimensions);
  });
});

describe('settingsBridge — validation de la couleur', () => {
  it('accepte une couleur hexadécimale à six chiffres', () => {
    const restored = parseSavedSettings({ params: PRESETS.resin_default, filamentColor: '#fa6831' });
    expect(restored!.filamentColor).toBe('#fa6831');
  });

  it.each([
    '#GGGGGG',
    'FA6831',
    '#FA683',
    '#FA68311',
    '#FA6831 ',
    'red',
    '',
  ])('rejette %s et retombe sur la couleur par défaut', (color) => {
    const restored = parseSavedSettings({ params: PRESETS.resin_default, filamentColor: color });
    expect(restored!.filamentColor).toBe(INITIAL_CONFIG.filamentColor);
  });

  it('rejette une couleur qui n’est pas une chaîne', () => {
    const restored = parseSavedSettings({ params: PRESETS.resin_default, filamentColor: 42 });
    expect(restored!.filamentColor).toBe(INITIAL_CONFIG.filamentColor);
  });
});

describe('settingsBridge — validation des imprimantes personnalisées', () => {
  const printer = { id: 'p1', manufacturer: 'Atelier', name: 'Perso', x: 200, y: 200, z: 200 };

  it('conserve une imprimante valide et la sélectionne', () => {
    const restored = parseSavedSettings({
      params: PRESETS.resin_default,
      printer: 'p1',
      customPrinters: [printer],
    });
    expect(restored!.customPrinters).toEqual([printer]);
    expect(restored!.printer).toBe('p1');
  });

  it.each([
    ['axe x hors borne', { ...printer, x: 2001 }],
    ['axe z nul', { ...printer, z: 0 }],
    ['axe y négatif', { ...printer, y: -1 }],
    ['axe non fini', { ...printer, x: Number.POSITIVE_INFINITY }],
    ['identifiant vide', { ...printer, id: '   ' }],
    ['nom absent', { ...printer, name: undefined }],
    ['fabricant non textuel', { ...printer, manufacturer: 7 }],
  ])('rejette une imprimante avec %s', (_label, invalid) => {
    const restored = parseSavedSettings({
      params: PRESETS.resin_default,
      printer: 'p1',
      customPrinters: [invalid],
    });
    expect(restored!.customPrinters).toEqual([]);
    // L’imprimante sélectionnée n’existe plus : repli sur le catalogue.
    expect(restored!.printer).toBe(INITIAL_CONFIG.printer);
  });

  it('plafonne le nombre d’imprimantes personnalisées à 100', () => {
    const many = Array.from({ length: 101 }, (_, index) => ({
      ...printer,
      id: `p${index}`,
      name: `Perso ${index}`,
    }));
    const restored = parseSavedSettings({ params: PRESETS.resin_default, customPrinters: many });
    expect(restored!.customPrinters).toHaveLength(100);
    expect(restored!.customPrinters[99].id).toBe('p99');
  });
});

describe('settingsBridge — champs absents ou inconnus', () => {
  it('retombe sur les valeurs par défaut', () => {
    const restored = parseSavedSettings({
      params: {},
      printer: 'inconnue',
      splitAxis: 'z',
      filamentColor: 'rouge',
      activePreset: 'inexistant',
      keyClearance: 'souple',
      splitPosition: 'milieu',
      shape: 'hexagone',
    });
    expect(restored).not.toBeNull();
    expect(restored!.width).toBe(PRESETS.resin_default.width);
    expect(restored!.length).toBe(PRESETS.resin_default.length);
    expect(restored!.shape).toBe('rect');
    expect(restored!.printer).toBe(INITIAL_CONFIG.printer);
    expect(restored!.splitAxis).toBe('x');
    expect(restored!.splitPosition).toBe(0);
    expect(restored!.keyClearance).toBe(INITIAL_CONFIG.keyClearance);
    expect(restored!.filamentColor).toBe(INITIAL_CONFIG.filamentColor);
    expect(restored!.activePreset).toBeNull();
  });

  it('borne les valeurs numériques hors limites', () => {
    const restored = parseSavedSettings({ params: { ...PRESETS.resin_default, width: 10000, height: -5 } });
    expect(restored!.width).toBe(360);
    expect(restored!.height).toBe(10);
  });

  it.each([null, undefined, 42, 'texte', [], {}])('ignore une charge utile invalide (%s)', (raw) => {
    expect(() => parseSavedSettings(raw)).not.toThrow();
    expect(parseSavedSettings(raw)).toBeNull();
  });
});

describe('settingsBridge — JSON malformé', () => {
  const scope = globalThis as unknown as { window: unknown };
  const originalWindow = scope.window;

  afterEach(() => {
    scope.window = originalWindow;
  });

  function stubLocalStorage(getItem: () => string | null): void {
    scope.window = {
      localStorage: {
        getItem,
        setItem() {},
      },
    };
  }

  it('ne lève pas quand le JSON enregistré est corrompu', () => {
    stubLocalStorage(() => '{ "printer": "mk4", ');
    expect(() => loadInitialConfig()).not.toThrow();
    expect(loadInitialConfig()).toEqual(INITIAL_CONFIG);
  });

  it('ne lève pas quand le stockage local est inaccessible', () => {
    stubLocalStorage(() => {
      throw new Error('stockage bloqué');
    });
    expect(() => loadInitialConfig()).not.toThrow();
    expect(loadInitialConfig()).toEqual(INITIAL_CONFIG);
  });

  it('charge des réglages valides depuis le stockage local', () => {
    stubLocalStorage(() => serializeSettings(validConfig));
    const loaded = loadInitialConfig();
    expect(loaded.printer).toBe(validConfig.printer);
    expect(loaded.width).toBe(validConfig.width);
  });

  it('utilise la clé de stockage attendue', () => {
    const seen: Array<string | null> = [];
    stubLocalStorage(() => {
      seen.push(CONFIG_LS_SETTINGS_KEY);
      return null;
    });
    expect(loadInitialConfig()).toEqual(INITIAL_CONFIG);
    expect(seen).toContain(CONFIG_LS_SETTINGS_KEY);
  });
});
