import { afterEach, describe, expect, it } from 'vitest';
import {
  filamentTitle,
  getLang,
  locale,
  presetSubtitle,
  presetTitle,
  setLang,
  t,
} from '../i18n';
import { fr as appFr, en as appEn } from '../i18n/dict.app';
import { fr as inspFr, en as inspEn } from '../i18n/dict.insp';
import { fr as libFr, en as libEn } from '../i18n/dict.lib';
import { fr as uiFr, en as uiEn } from '../i18n/dict.ui';

const dictionaries = [
  { name: 'app', fr: appFr, en: appEn },
  { name: 'insp', fr: inspFr, en: inspEn },
  { name: 'ui', fr: uiFr, en: uiEn },
  { name: 'lib', fr: libFr, en: libEn },
] as const;

afterEach(() => {
  setLang('fr');
});

describe('i18n — dictionnaires', () => {
  it.each(dictionaries)('$name : chaque clé FR possède une traduction EN', ({ fr, en }) => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
  });

  it('aucune clé n’est dupliquée d’un domaine à l’autre (la composition ne doit rien masquer)', () => {
    const all = dictionaries.flatMap((dict) => Object.keys(dict.fr));
    expect(new Set(all).size).toBe(all.length);
  });

  it('les valeurs sont non vides dans les deux langues', () => {
    for (const dict of dictionaries) {
      const enDict = dict.en as Record<string, string>;
      for (const [key, frValue] of Object.entries(dict.fr)) {
        expect(frValue.trim().length, `${dict.name} FR ${key}`).toBeGreaterThan(0);
        expect(enDict[key]?.trim().length, `${dict.name} EN ${key}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('i18n — traduction et interpolation', () => {
  it('traduit dans la langue courante et remplace les placeholders', () => {
    setLang('fr');
    expect(t('app.export.exceeds', { axes: 'X, Y' })).toBe('Dépassement sur X, Y');

    setLang('en');
    expect(t('app.export.exceeds', { axes: 'X, Y' })).toBe('Overflow on X, Y');
  });

  it('laisse intact un placeholder sans valeur fournie', () => {
    expect(t('lib.scene.baseX', {})).toBe('Base X {value} mm');
  });

  it('expose la locale BCP-47 correspondante', () => {
    setLang('fr');
    expect(locale()).toBe('fr-FR');
    setLang('en');
    expect(locale()).toBe('en-US');
  });
});

describe('i18n — changement de langue', () => {
  it('bascule la langue courante', () => {
    setLang('en');
    expect(getLang()).toBe('en');
    expect(t('common.cancel')).toBe('Cancel');
  });

  it('ignore une langue non supportée', () => {
    setLang('fr');
    // @ts-expect-error vérifie le garde-fou d'exécution
    setLang('de');
    expect(getLang()).toBe('fr');
  });
});

describe('i18n — données traduites', () => {
  it('traduit les titres et sous-titres de préréglages', () => {
    setLang('fr');
    expect(presetTitle('resin_default')).toBe('Coulure Résine Époxy');
    expect(presetSubtitle('resin_default')).toBe('160×110×22 · Dép. 6°');

    setLang('en');
    expect(presetTitle('resin_default')).toBe('Epoxy Resin Casting');
    expect(presetSubtitle('resin_default')).toBe('160×110×22 · Draft 6°');
  });

  it('traduit une couleur de filament et retombe sur le libellé fourni si inconnue', () => {
    setLang('en');
    expect(filamentTitle('#fa6831')).toBe('Prusa Orange');
    expect(filamentTitle('#FFFFFF', 'Fallback')).toBe('Fallback');
  });
});
