/**
 * Chaînes des composants `src/components/**` hors inspector (préfixe `ui.*`).
 * Fichier possédé par une seule passe d'extraction ; voir `src/lib/i18n/index.ts`.
 */
export const fr = {
  // --- StatusBar ------------------------------------------------------------------------------
  'ui.status.base': 'Base',
  'ui.status.top': 'Haut',
  'ui.status.baseTitle': 'Dimensions Base (Z=0) : {dims} mm',
  'ui.status.topTitle': 'Hors-tout Haut (Dépouille + Rebord) : {dims} mm',
  'ui.status.resin': 'Résine',
  'ui.status.resinPct': 'Résine {pct}%',
  'ui.status.resinTitle': 'Capacité estimée totale (100 %) : {capacity} mL · Résine estimée ({pct} %) : {fill} mL',
  'ui.status.volume': 'Volume',
  'ui.status.volumeTitle': 'Volume du modèle : {volume} cm³',
  'ui.status.triangles': 'Triangles',
  'ui.status.trianglesOne': '{n} triangle',
  'ui.status.trianglesMany': '{n} triangles',
  'ui.status.overTitle': 'Dépassement du plateau sur {axes} · {printer} ({x}×{y}×{z} mm)',
  'ui.status.fitTitle': 'Compatible plateau {printer} ({x}×{y}×{z} mm) · marges X {mx} mm, Y {my} mm, Z {mz} mm',
  'ui.status.over': 'Dépassement · {axes}',
  'ui.status.tight': 'Proche limite · marge {margin} mm',
  'ui.status.fits': 'Tient sur {printer} · marge {margin} mm',
  'ui.status.savedTitle': 'Tous les réglages sont enregistrés.',
  'ui.status.savingTitle': 'Enregistrement des réglages en cours…',
  'ui.status.saved': 'Enregistré',
  'ui.status.saving': 'Enregistrement…',

  // --- SectionTabs ----------------------------------------------------------------------------
  'ui.tabs.sectionsAria': 'Sections des réglages',
  'ui.tabs.shape': 'Forme & dimensions',
  'ui.tabs.shapeShort': 'Forme',
  'ui.tabs.walls': 'Parois & démoulage',
  'ui.tabs.wallsShort': 'Parois',
  'ui.tabs.resin': 'Résine',
  'ui.tabs.resinShort': 'Résine',
  'ui.tabs.dividers': 'Cloisons & compartiments',
  'ui.tabs.dividersShort': 'Cloisons',
  'ui.tabs.dividersPanel': 'Compartiments internes',
  'ui.tabs.split': 'Découpe en deux pièces',
  'ui.tabs.splitShort': 'Découpe',

  // --- InspectorPanel -------------------------------------------------------------------------
  'ui.inspector.title': 'Réglages du bac',
  'ui.inspector.sheetCollapse': 'Replier les réglages',
  'ui.inspector.sheetExpand': 'Déplier les réglages',

  // --- ChangelogModal (chrome uniquement, contenu CHANGELOG en FR) -----------------------------
  'ui.changelog.title': 'Changelog — Bac3D Studio',
  'ui.changelog.closeAria': 'Fermer le changelog',
  'ui.changelog.footer': 'Également disponible dans CHANGELOG.md',
  'ui.changelog.current': 'Actuelle',

  // --- ErrorBoundary --------------------------------------------------------------------------
  'ui.error.title': 'L’application a rencontré une erreur',
  'ui.error.body': 'Une erreur inattendue a interrompu l’affichage. Vos réglages enregistrés ne sont pas perdus.',
  'ui.error.reload': 'Recharger l’application',
  'ui.error.resetSettings': 'Réinitialiser les réglages',

  // --- BinViewport3D --------------------------------------------------------------------------
  'ui.viewport.iso': 'Iso',
  'ui.viewport.top': 'Dessus',
  'ui.viewport.front': 'Face',
  'ui.viewport.side': 'Côté',
  'ui.viewport.xray': 'Transparence',
  'ui.viewport.wireframe': 'Filaire',
  'ui.viewport.dimensions': 'Cotation 3D',
  'ui.viewport.reset': 'Recentrer',
  'ui.viewport.resetTitle': 'Recentrer la vue 3D',
  'ui.viewport.preview': 'Aperçu :',
  'ui.viewport.webglTitle': 'Rendu WebGL temporairement indisponible',
  'ui.viewport.webglBody': 'Vos exports .STL et .3MF restent pleinement fonctionnels.',
} as const;

type Key = keyof typeof fr;

export const en: { [K in Key]: string } = {
  'ui.status.base': 'Base',
  'ui.status.top': 'Top',
  'ui.status.baseTitle': 'Base dimensions (Z=0): {dims} mm',
  'ui.status.topTitle': 'Overall top (draft + rim): {dims} mm',
  'ui.status.resin': 'Resin',
  'ui.status.resinPct': 'Resin {pct}%',
  'ui.status.resinTitle': 'Estimated total capacity (100%): {capacity} mL · Estimated resin ({pct}%): {fill} mL',
  'ui.status.volume': 'Volume',
  'ui.status.volumeTitle': 'Model volume: {volume} cm³',
  'ui.status.triangles': 'Triangles',
  'ui.status.trianglesOne': '{n} triangle',
  'ui.status.trianglesMany': '{n} triangles',
  'ui.status.overTitle': 'Build plate overflow on {axes} · {printer} ({x}×{y}×{z} mm)',
  'ui.status.fitTitle': 'Fits {printer} plate ({x}×{y}×{z} mm) · margins X {mx} mm, Y {my} mm, Z {mz} mm',
  'ui.status.over': 'Overflow · {axes}',
  'ui.status.tight': 'Near limit · margin {margin} mm',
  'ui.status.fits': 'Fits {printer} · margin {margin} mm',
  'ui.status.savedTitle': 'All settings are saved.',
  'ui.status.savingTitle': 'Saving settings…',
  'ui.status.saved': 'Saved',
  'ui.status.saving': 'Saving…',

  'ui.tabs.sectionsAria': 'Settings sections',
  'ui.tabs.shape': 'Shape & dimensions',
  'ui.tabs.shapeShort': 'Shape',
  'ui.tabs.walls': 'Walls & demolding',
  'ui.tabs.wallsShort': 'Walls',
  'ui.tabs.resin': 'Resin',
  'ui.tabs.resinShort': 'Resin',
  'ui.tabs.dividers': 'Dividers & compartments',
  'ui.tabs.dividersShort': 'Dividers',
  'ui.tabs.dividersPanel': 'Inner compartments',
  'ui.tabs.split': 'Split into two parts',
  'ui.tabs.splitShort': 'Split',

  'ui.inspector.title': 'Bin settings',
  'ui.inspector.sheetCollapse': 'Collapse settings',
  'ui.inspector.sheetExpand': 'Expand settings',

  'ui.changelog.title': 'Changelog — Bac3D Studio',
  'ui.changelog.closeAria': 'Close changelog',
  'ui.changelog.footer': 'Also available in CHANGELOG.md',
  'ui.changelog.current': 'Current',

  'ui.error.title': 'The application encountered an error',
  'ui.error.body': 'An unexpected error interrupted rendering. Your saved settings are not lost.',
  'ui.error.reload': 'Reload the application',
  'ui.error.resetSettings': 'Reset settings',

  'ui.viewport.iso': 'Iso',
  'ui.viewport.top': 'Top',
  'ui.viewport.front': 'Front',
  'ui.viewport.side': 'Side',
  'ui.viewport.xray': 'Transparency',
  'ui.viewport.wireframe': 'Wireframe',
  'ui.viewport.dimensions': '3D dimensions',
  'ui.viewport.reset': 'Recenter',
  'ui.viewport.resetTitle': 'Recenter the 3D view',
  'ui.viewport.preview': 'Preview:',
  'ui.viewport.webglTitle': 'WebGL rendering temporarily unavailable',
  'ui.viewport.webglBody': 'Your .STL and .3MF exports remain fully functional.',
};
