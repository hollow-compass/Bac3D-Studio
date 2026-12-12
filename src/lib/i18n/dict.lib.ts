/**
 * Chaînes portées par `src/lib/**` (presets, couleurs, découpe, cotes 3D, PWA, suffixes d'export).
 * Domaine `lib.*` — voir `src/lib/i18n/index.ts` pour le contrat.
 */
export const fr = {
  'lib.preset.resin_default.title': 'Coulure Résine Époxy',
  'lib.preset.resin_default.subtitle': '160×110×22 · Dép. 6°',
  'lib.preset.resin_xl.title': 'Plateau Coulure XL',
  'lib.preset.resin_xl.subtitle': '300×240×25 · Dép. 7°',
  'lib.preset.resin_cup.title': 'Godet Mélange Rond',
  'lib.preset.resin_cup.subtitle': 'Ø90×75 · Bec verseur',
  'lib.preset.standard_bin.title': 'Bac Rangement Empilable',
  'lib.preset.standard_bin.subtitle': '120×80×45 · Empilable',

  'lib.filament.prusaOrange': 'Orange Prusa',
  'lib.filament.cyan': 'Cyan Technique',
  'lib.filament.ppNatural': 'PP Naturel Translucide',
  'lib.filament.emerald': 'Vert Émeraude',
  'lib.filament.carbon': 'Gris Carbone',

  'lib.split.closed': 'Maillage fermé et orienté.',
  'lib.split.open': 'Maillage non fermé.',
  'lib.split.notice.noKey': 'Coupe lisse : aucune clé ne peut être ancrée à ce plan (paroi trop fine ou plan trop près du bord).',
  'lib.split.notice.singleKey': 'Une seule clé a pu être ancrée : la seconde manque de matière de ce côté du plan.',
  'lib.split.error.notClosed': 'Maillage non fermé ({detail}) : découpe annulée.',
  'lib.split.error.splitInvalid': 'La coupe a produit un maillage invalide ({status}) : découpe annulée.',
  'lib.split.error.keysInvalid': 'Les clés ont produit un maillage invalide ({status}) : découpe annulée.',
  'lib.split.error.plane': 'Le plan de coupe doit traverser le bac.',
  'lib.split.error.kernel': 'erreur du noyau',

  'lib.scene.baseRound': 'Ø Base {value} mm',
  'lib.scene.baseX': 'Base X {value} mm',
  'lib.scene.topRound': 'Ø Haut {value} mm',
  'lib.scene.topX': 'Haut X {value} mm',
  'lib.scene.baseY': 'Base Y {value} mm',
  'lib.scene.z': 'Z {value} mm',

  'lib.pwa.update': 'Nouvelle version disponible',
  'lib.pwa.reload': 'Recharger',
  'lib.pwa.dismiss': 'Ignorer cette mise à jour',
} as const;

type Key = keyof typeof fr;

export const en: { [K in Key]: string } = {
  'lib.preset.resin_default.title': 'Epoxy Resin Casting',
  'lib.preset.resin_default.subtitle': '160×110×22 · Draft 6°',
  'lib.preset.resin_xl.title': 'XL Casting Tray',
  'lib.preset.resin_xl.subtitle': '300×240×25 · Draft 7°',
  'lib.preset.resin_cup.title': 'Round Mixing Cup',
  'lib.preset.resin_cup.subtitle': 'Ø90×75 · Pour spout',
  'lib.preset.standard_bin.title': 'Stackable Storage Bin',
  'lib.preset.standard_bin.subtitle': '120×80×45 · Stackable',

  'lib.filament.prusaOrange': 'Prusa Orange',
  'lib.filament.cyan': 'Technical Cyan',
  'lib.filament.ppNatural': 'Translucent Natural PP',
  'lib.filament.emerald': 'Emerald Green',
  'lib.filament.carbon': 'Carbon Grey',

  'lib.split.closed': 'Mesh is closed and consistently oriented.',
  'lib.split.open': 'Mesh is not closed.',
  'lib.split.notice.noKey': 'Smooth cut: no key can be anchored at this plane (wall too thin or plane too close to the edge).',
  'lib.split.notice.singleKey': 'Only one key could be anchored: there is not enough material for the second on this side of the plane.',
  'lib.split.error.notClosed': 'Mesh is not closed ({detail}): split cancelled.',
  'lib.split.error.splitInvalid': 'The split produced an invalid mesh ({status}): split cancelled.',
  'lib.split.error.keysInvalid': 'The keys produced an invalid mesh ({status}): split cancelled.',
  'lib.split.error.plane': 'The cut plane must cross the bin.',
  'lib.split.error.kernel': 'kernel error',

  'lib.scene.baseRound': 'Ø Base {value} mm',
  'lib.scene.baseX': 'Base X {value} mm',
  'lib.scene.topRound': 'Ø Top {value} mm',
  'lib.scene.topX': 'Top X {value} mm',
  'lib.scene.baseY': 'Base Y {value} mm',
  'lib.scene.z': 'Z {value} mm',

  'lib.pwa.update': 'New version available',
  'lib.pwa.reload': 'Reload',
  'lib.pwa.dismiss': 'Dismiss this update',
};
