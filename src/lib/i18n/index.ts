import { useSyncExternalStore } from 'react';
import { APP_VERSION, type Lang, type PresetKey } from '../types';
import { en as appEn, fr as appFr } from './dict.app';
import { en as inspEn, fr as inspFr } from './dict.insp';
import { en as libEn, fr as libFr } from './dict.lib';
import { en as uiEn, fr as uiFr } from './dict.ui';

/**
 * i18n minimaliste de Bac3D Studio — FR par défaut, EN en option.
 *
 * - Les dictionnaires sont découpés par domaine (`dict.app`, `dict.insp`, `dict.ui`, `dict.lib`)
 *   pour rester éditables en parallèle sans conflit.
 * - `t()` est typé sur les clés du dictionnaire FR : une clé absente ou mal orthographiée
 *   échoue à `tsc`. Chaque dictionnaire EN est typé sur son FR (`{ [K in keyof typeof fr]: string }`),
 *   ce qui garantit la parité de traduction.
 * - Les valeurs acceptent des placeholders `{nom}` remplacés par `t('clé', { nom: valeur })`.
 * - La langue courante vit hors de React (magasin module) : `useLang()` s'abonne via
 *   `useSyncExternalStore`, ce qui évite un Context à traverser tout l'arbre.
 * - La persistance suit deux chemins : `BacConfig.lang` (fichier de réglages / localStorage de
 *   l'app) et une clé localStorage dédiée (`bac3d_studio_lang`), lisible de façon synchrone avant
 *   le premier rendu — indispensable en mode WebView2 où le fichier de réglages arrive en asynchrone.
 */

const LANG_LS_KEY = 'bac3d_studio_lang';

const fr = { ...appFr, ...inspFr, ...uiFr, ...libFr } as const;
export type I18nKey = keyof typeof fr;

const en: { [K in I18nKey]: string } = { ...appEn, ...inspEn, ...uiEn, ...libEn };

const dictionaries: Record<Lang, { [K in I18nKey]: string }> = { fr, en };

export const SUPPORTED_LANGS: readonly Lang[] = ['fr', 'en'];

let currentLang: Lang = 'fr';
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return currentLang;
}

/** Locale BCP-47 correspondante, pour `toLocaleString`, `xml:lang`, etc. */
export function locale(): string {
  return currentLang === 'fr' ? 'fr-FR' : 'en-US';
}

function applyDocumentLang(): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang;
    document.title = t('app.doc.title', { version: APP_VERSION });
  }
}

function readStoredLang(): Lang | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const value = localStorage.getItem(LANG_LS_KEY);
    return value === 'fr' || value === 'en' ? value : null;
  } catch {
    return null;
  }
}

/** À appeler une fois avant le premier rendu (main.tsx). Lit l'indice localStorage synchrone. */
export function initLang(): void {
  const stored = readStoredLang();
  if (stored) currentLang = stored;
  applyDocumentLang();
}

/** Change la langue, la persiste et notifie les composants abonnés. */
export function setLang(lang: Lang): void {
  if (lang !== 'fr' && lang !== 'en') return;
  if (lang === currentLang) {
    applyDocumentLang();
    return;
  }
  currentLang = lang;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_LS_KEY, lang);
  } catch {
    // quota / stockage désactivé : la session reste traduite, la préférence n'est pas retenue
  }
  applyDocumentLang();
  listeners.forEach((listener) => listener());
}

function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Langue courante dans un composant React ; re-rend à chaque changement. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLang, getLang);
}

/** Traduit une clé, avec interpolations `{placeholder}` optionnelles. */
export function t(key: I18nKey, vars?: Record<string, string | number>): string {
  const template = dictionaries[currentLang][key] ?? fr[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

// --- Helpers de données traduites (évitent des clés dynamiques non vérifiables) -----------------

const PRESET_TITLE_KEYS = {
  resin_default: 'lib.preset.resin_default.title',
  resin_xl: 'lib.preset.resin_xl.title',
  resin_cup: 'lib.preset.resin_cup.title',
  standard_bin: 'lib.preset.standard_bin.title',
} as const satisfies Record<PresetKey, I18nKey>;

const PRESET_SUBTITLE_KEYS = {
  resin_default: 'lib.preset.resin_default.subtitle',
  resin_xl: 'lib.preset.resin_xl.subtitle',
  resin_cup: 'lib.preset.resin_cup.subtitle',
  standard_bin: 'lib.preset.standard_bin.subtitle',
} as const satisfies Record<PresetKey, I18nKey>;

export function presetTitle(key: PresetKey): string {
  return t(PRESET_TITLE_KEYS[key]);
}

export function presetSubtitle(key: PresetKey): string {
  return t(PRESET_SUBTITLE_KEYS[key]);
}

const FILAMENT_TITLE_KEYS: Record<string, I18nKey> = {
  '#FA6831': 'lib.filament.prusaOrange',
  '#38BDF8': 'lib.filament.cyan',
  '#E2E8F0': 'lib.filament.ppNatural',
  '#10B981': 'lib.filament.emerald',
  '#334155': 'lib.filament.carbon',
};

/** Nom traduit d'une couleur de filament ; `fallback` reste la source de vérité si inconnue. */
export function filamentTitle(hex: string, fallback = hex): string {
  const key = FILAMENT_TITLE_KEYS[hex.toUpperCase()];
  return key ? t(key) : fallback;
}
