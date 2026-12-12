import { getLang } from './i18n';
import {
  APP_VERSION,
  BacConfig,
  CONFIG_LS_SETTINGS_KEY,
  INITIAL_CONFIG,
  PARAM_LIMITS,
  PRINTERS,
  PrinterKey,
  PrinterSpec,
  SplitAxis,
  clamp,
  extractBacParams,
  isPresetKey,
  sanitizeBacParams,
} from './types';

interface WebViewBridge {
  postMessage: (msg: string) => void;
  addEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
  removeEventListener?: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
}

export function getWebViewBridge(): WebViewBridge | null {
  const w = window as unknown as { chrome?: { webview?: WebViewBridge } };
  return w.chrome?.webview ?? null;
}

/**
 * Version du schéma des réglages persistés, indépendante de `APP_VERSION`.
 * À incrémenter à chaque évolution de structure et à accompagner d'une entrée
 * dans `SETTINGS_MIGRATIONS`.
 */
export const SETTINGS_SCHEMA_VERSION = 2;

/**
 * Table de migrations cumulatives : la clé est la version de départ, la valeur
 * transforme des réglages de cette version vers la suivante.
 * `1 → 2` est une migration identitaire (aucun renommage de champ pour l'instant),
 * conservée pour disposer du point d'accroche dès la première évolution réelle.
 */
const SETTINGS_MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  1: (raw) => ({ ...raw }),
};

/**
 * Applique les migrations de schéma d'une version connue vers `SETTINGS_SCHEMA_VERSION`.
 * Une version future (supérieure à la version courante) n'est pas migrée : le
 * chargement reste tolérant et la validation champ par champ fait le tri.
 */
export function migrateSavedSettings(raw: Record<string, unknown>, fromVersion: number): Record<string, unknown> {
  let current = raw;
  for (let version = fromVersion; version < SETTINGS_SCHEMA_VERSION; version += 1) {
    const migrate = SETTINGS_MIGRATIONS[version];
    if (!migrate) break;
    current = migrate(current);
  }
  return current;
}

export function serializeSettings(cfg: BacConfig): string {
  return JSON.stringify(
    {
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      version: APP_VERSION,
      printer: cfg.printer,
      customPrinters: cfg.customPrinters,
      splitEnabled: cfg.splitEnabled,
      splitAxis: cfg.splitAxis,
      splitPosition: cfg.splitPosition,
      keyClearance: cfg.keyClearance,
      filamentColor: cfg.filamentColor,
      activePreset: cfg.activePreset,
      lang: cfg.lang,
      params: extractBacParams(cfg),
    },
    null,
    2,
  );
}

/** Nombre maximal d'imprimantes personnalisées retenues depuis les réglages persistés. */
const MAX_CUSTOM_PRINTERS = 100;
/** Borne UI d'un volume de plateau en mm (cf. src/App.tsx, addCustomPrinter). */
const MAX_PRINTER_AXIS_MM = 2000;

/** Valide une imprimante personnalisée persistée ; retourne null si elle est inutilisable. */
function parseSavedPrinter(raw: unknown): PrinterSpec | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;

  const id = p.id;
  const name = p.name;
  if (typeof id !== 'string' || id.trim().length === 0) return null;
  if (typeof name !== 'string' || name.trim().length === 0) return null;

  let manufacturer = 'Personnalisé';
  if (p.manufacturer !== undefined && p.manufacturer !== null) {
    if (typeof p.manufacturer !== 'string') return null;
    manufacturer = p.manufacturer;
  }

  const x = p.x;
  const y = p.y;
  const z = p.z;
  const isAxis = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= MAX_PRINTER_AXIS_MM;
  if (!isAxis(x) || !isAxis(y) || !isAxis(z)) return null;

  return { id, manufacturer, name, x, y, z };
}

export function parseSavedSettings(raw: unknown): BacConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawObj = raw as Record<string, unknown>;
  const schemaVersion =
    typeof rawObj.schemaVersion === 'number' && Number.isFinite(rawObj.schemaVersion)
      ? rawObj.schemaVersion
      : 1;
  const obj = migrateSavedSettings(rawObj, schemaVersion);
  const hasPayload = Boolean(obj.params) || typeof obj.width === 'number' || typeof obj.shape === 'string';
  if (!hasPayload) return null;

  const savedPrinter = typeof obj.printer === 'string' ? obj.printer : 'mk4';
  const customPrinters: PrinterSpec[] = [];
  if (Array.isArray(obj.customPrinters)) {
    for (const entry of obj.customPrinters) {
      if (customPrinters.length >= MAX_CUSTOM_PRINTERS) break;
      const spec = parseSavedPrinter(entry);
      if (spec) customPrinters.push(spec);
    }
  }
  const printer: PrinterKey = Object.prototype.hasOwnProperty.call(PRINTERS, savedPrinter) || customPrinters.some((p) => p.id === savedPrinter)
    ? savedPrinter
    : INITIAL_CONFIG.printer;
  const filamentColor =
    typeof obj.filamentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.filamentColor)
      ? obj.filamentColor
      : INITIAL_CONFIG.filamentColor;
  const params = sanitizeBacParams(obj.params ?? obj);
  const splitAxis: SplitAxis = obj.splitAxis === 'y' ? 'y' : 'x';
  const extraWall = params.dimensionMode === 'inner' ? 2 * params.wallThickness : 0;
  const axisSpan = splitAxis === 'x' ? params.width + extraWall : params.length + extraWall;
  const splitLimit = Math.max(1, axisSpan / 2 - 1);
  const rawSplit = typeof obj.splitPosition === 'number' && Number.isFinite(obj.splitPosition) ? obj.splitPosition : 0;

  return {
    ...INITIAL_CONFIG,
    ...params,
    printer,
    customPrinters,
    splitEnabled: typeof obj.splitEnabled === 'boolean' ? obj.splitEnabled : INITIAL_CONFIG.splitEnabled,
    splitAxis,
    splitPosition: clamp(rawSplit, -splitLimit, splitLimit),
    keyClearance: typeof obj.keyClearance === 'number' && Number.isFinite(obj.keyClearance)
      ? clamp(obj.keyClearance, PARAM_LIMITS.keyClearance.min, PARAM_LIMITS.keyClearance.max)
      : INITIAL_CONFIG.keyClearance,
    filamentColor,
    activePreset: isPresetKey(obj.activePreset) ? obj.activePreset : null,
    // Un ancien fichier sans `lang` hérite de la langue déjà active (indice localStorage), pas de « fr ».
    lang: obj.lang === 'en' || obj.lang === 'fr' ? obj.lang : getLang(),
  };
}

/**
 * Charge la configuration initiale :
 * - En mode WebView2 (.EXE), attend config/settings.json (évite la pollution par localStorage global).
 * - En mode navigateur web, lit localStorage immédiatement.
 */
export function loadInitialConfig(): BacConfig {
  if (getWebViewBridge()) return INITIAL_CONFIG;
  try {
    const raw = window.localStorage.getItem(CONFIG_LS_SETTINGS_KEY);
    if (raw) {
      const parsed = parseSavedSettings(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // ignore invalid saved settings
  }
  return INITIAL_CONFIG;
}

export function persistSettingsNow(cfg: BacConfig): void {
  const json = serializeSettings(cfg);
  const bridge = getWebViewBridge();
  if (bridge) {
    try {
      bridge.postMessage('SAVE_SETTINGS:' + json);
    } catch {
      // ignore WebView2 bridge errors
    }
    return;
  }
  try {
    window.localStorage.setItem(CONFIG_LS_SETTINGS_KEY, json);
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Initialise la synchronisation avec config/settings.json côté hôte Windows WebView2.
 * Retourne une fonction de nettoyage pour useEffect.
 */
export function initWebViewSettingsSync(
  onLoaded: (cfg: BacConfig) => void,
  onReady: (shouldWriteDefaults: boolean) => void,
): () => void {
  const bridge = getWebViewBridge();
  if (!bridge) {
    onReady(false);
    return () => {};
  }

  let active = true;
  const handleMessage = (ev: { data: unknown }) => {
    if (!active) return;
    try {
      const data = (typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data) as Record<string, unknown>;
      if (!data || data.type !== 'configLoaded') return;
      const loaded = parseSavedSettings(data.settings);
      if (loaded) {
        onLoaded(loaded);
        onReady(false);
      } else {
        onReady(true);
      }
    } catch {
      onReady(false);
    }
  };

  bridge.addEventListener('message', handleMessage);
  try {
    bridge.postMessage('LOAD_CONFIG');
  } catch {
    onReady(false);
  }

  return () => {
    active = false;
    bridge.removeEventListener?.('message', handleMessage);
  };
}
