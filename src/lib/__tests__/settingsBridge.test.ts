import { afterEach, describe, expect, it } from 'vitest';
import {
  CONFIG_LS_SETTINGS_KEY,
  INITIAL_CONFIG,
  PRESETS,
  type BacConfig,
} from '../types';
import { loadInitialConfig, parseSavedSettings, serializeSettings, SETTINGS_SCHEMA_VERSION } from '../settingsBridge';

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
  'lang',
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

describe('settingsBridge — version de schéma et migrations', () => {
  it('écrit la version de schéma en plus de la version applicative', () => {
    const json = JSON.parse(serializeSettings(validConfig)) as Record<string, unknown>;
    expect(json.schemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
    expect(typeof json.version).toBe('string');
  });

  it('charge un fichier legacy sans schemaVersion', () => {
    const legacy = {
      version: '1.5.7',
      printer: 'bambu-a1',
      splitEnabled: true,
      splitAxis: 'y',
      splitPosition: 12.5,
      keyClearance: 0.35,
      filamentColor: '#10b981',
      params: { ...PRESETS.resin_default, width: 180 },
    };
    const restored = parseSavedSettings(legacy);
    expect(restored).not.toBeNull();
    expect(restored!.printer).toBe('bambu-a1');
    expect(restored!.width).toBe(180);
    expect(restored!.splitEnabled).toBe(true);
    expect(restored!.splitAxis).toBe('y');
    expect(restored!.splitPosition).toBe(12.5);
    expect(restored!.keyClearance).toBe(0.35);
    expect(restored!.filamentColor).toBe('#10b981');
  });

  it('charge un fichier d’une version de schéma future sans lever ni perdre les champs connus', () => {
    const future = {
      schemaVersion: 99,
      version: '9.9.9',
      printer: 'bambu-a1',
      splitEnabled: true,
      params: { ...PRESETS.resin_default, width: 180, length: 150 },
    };
    let restored: BacConfig | null = null;
    expect(() => {
      restored = parseSavedSettings(future);
    }).not.toThrow();
    expect(restored).not.toBeNull();
    expect(restored!.printer).toBe('bambu-a1');
    expect(restored!.width).toBe(180);
    expect(restored!.length).toBe(150);
    expect(restored!.splitEnabled).toBe(true);
  });

  it.each(['deux', null, undefined, {}, []])('traite un schemaVersion corrompu (%s) comme la version 1', (schemaVersion) => {
    const restored = parseSavedSettings({
      schemaVersion,
      version: '1.5.7',
      printer: 'bambu-a1',
      params: { ...PRESETS.resin_default, width: 180 },
    });
    expect(restored).not.toBeNull();
    expect(restored!.printer).toBe('bambu-a1');
    expect(restored!.width).toBe(180);
  });

  it('conserve les paramètres et la version de schéma lors d’un aller-retour', () => {
    const serialized = serializeSettings(validConfig);
    const raw = JSON.parse(serialized) as Record<string, unknown>;
    expect(raw.schemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
    const restored = parseSavedSettings(raw);
    expect(restored).not.toBeNull();
    for (const field of serializedFields) {
      expect(restored![field]).toEqual(validConfig[field]);
    }
    expect((JSON.parse(serializeSettings(restored!)) as Record<string, unknown>).schemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
  });
});

describe('settingsBridge — validation stricte des champs', () => {
  it('accepte un splitEnabled booléen', () => {
    const restored = parseSavedSettings({ params: PRESETS.resin_default, splitEnabled: true });
    expect(restored!.splitEnabled).toBe(true);
    const disabled = parseSavedSettings({ params: PRESETS.resin_default, splitEnabled: false });
    expect(disabled!.splitEnabled).toBe(false);
  });

  it.each([
    ['chaîne', 'true'],
    ['nombre', 1],
    ['null', null],
    ['objet', {}],
  ])('rejette un splitEnabled de type inattendu (%s) et retombe sur la valeur par défaut', (_label, splitEnabled) => {
    const restored = parseSavedSettings({
      params: PRESETS.resin_default,
      splitEnabled,
      printer: 'bambu-a1',
    });
    expect(restored!.splitEnabled).toBe(INITIAL_CONFIG.splitEnabled);
    // Le reste du fichier reste exploitable.
    expect(restored!.printer).toBe('bambu-a1');
  });

  it('un champ corrompu isolé n’invalide pas les autres', () => {
    const restored = parseSavedSettings({
      params: { ...PRESETS.resin_default, width: 180 },
      printer: 42,
      splitEnabled: 'true',
      filamentColor: '#10b981',
    });
    expect(restored).not.toBeNull();
    expect(restored!.printer).toBe(INITIAL_CONFIG.printer);
    expect(restored!.splitEnabled).toBe(INITIAL_CONFIG.splitEnabled);
    expect(restored!.width).toBe(180);
    expect(restored!.filamentColor).toBe('#10b981');
  });

  it('borne toujours splitPosition autour du plan de coupe', () => {
    const restored = parseSavedSettings({
      params: { ...PRESETS.resin_default, width: 200, dimensionMode: 'outer' },
      splitAxis: 'x',
      splitPosition: 10000,
    });
    expect(restored!.splitPosition).toBe(99);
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
