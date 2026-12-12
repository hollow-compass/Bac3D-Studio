export type PrinterKey = string;
export type ShapeType = 'rect' | 'square' | 'round';
export type DimensionMode = 'outer' | 'inner';
export type CameraViewKey = 'iso' | 'top' | 'front' | 'side';
export type PresetKey = 'resin_default' | 'resin_xl' | 'resin_cup' | 'standard_bin';
export type SplitAxis = 'x' | 'y';
export type Lang = 'fr' | 'en';

export interface PrinterSpec {
  id?: string;
  manufacturer?: string;
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface BacParams {
  shape: ShapeType;
  dimensionMode: DimensionMode;
  width: number;
  length: number;
  height: number;
  cornerRadius: number;
  wallThickness: number;
  bottomThickness: number;
  bottomChamfer: number;
  innerFillet: number;
  draftAngle: number;
  lipWidth: number;
  lipHeight: number;
  cols: number;
  rows: number;
  dividerHeightPct: number;
  hasSpout: boolean;
  stackable: boolean;
  fillLevelPct: number;
}

export interface BacConfig extends BacParams {
  printer: PrinterKey;
  customPrinters: PrinterSpec[];
  splitEnabled: boolean;
  splitAxis: SplitAxis;
  splitPosition: number;
  keyClearance: number;
  filamentColor: string;
  xray: boolean;
  wireframe: boolean;
  showDimensions: boolean;
  activePreset: PresetKey | null;
  lang: Lang;
}

export type Vec3 = [number, number, number];
export type Triangle = [Vec3, Vec3, Vec3];

export interface MeshStats {
  baseW: number;
  baseL: number;
  topW: number;
  topL: number;
  topMinX: number;
  topMaxX: number;
  height: number;
  innerW: number;
  innerL: number;
  innerH: number;
  hasSpout: boolean;
  stackable: boolean;
  volumeCm3: number;
  capacityMl: number;
  resinFillMl: number;
  fillLevelPct: number;
  triangleCount: number;
  exceeds: string[];
  isCompatible: boolean;
}

export interface ChangelogSection {
  title: string;
  items: readonly string[];
}

export interface ChangelogEntry {
  version: string;
  date: string;
  tag?: string;
  sections: readonly ChangelogSection[];
}

export const APP_VERSION = '1.6.0';
export const CONFIG_LS_SETTINGS_KEY = 'bac3d_studio_settings_v1';

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    version: '1.6.0', date: '2026-12-12', tag: 'Actuelle', sections: [
      {
        title: 'Internationalisation',
        items: [
          'Interface bilingue FR/EN : sélecteur dans l’en-tête, langue enregistrée avec les réglages et appliquée dès le premier rendu.',
          'Tous les textes de l’interface sont traduits : inspecteur, barre d’état, vue 3D, dialogues, notifications et messages d’erreur.',
          'Le 3MF déclare xml:lang selon la langue active et les suffixes des exports de découpe suivent la langue ; les cotes des noms de fichiers restent neutres.',
          'Les entrées historiques du changelog restent en français ; seul le cadre du modal est traduit.',
        ],
      },
    ],
  },
  {
    version: '1.5.9', date: '2026-12-07', sections: [
      {
        title: 'Interface',
        items: [
          'La colonne de gauche s’annonce : en-tête « Réglages du bac » et onglets nommés (Forme, Parois, Résine, Cloisons, Découpe) à la place des icônes muettes.',
          'Les bascules anonymes deviennent deux lignes libellées : « Cotes » (Extérieur/Intérieur) et « Forme » (Rectangulaire/Carré/Rond).',
          'Onglets accessibles au clavier (flèches, Début/Fin) avec une sémantique ARIA de tabulation.',
        ],
      },
    ],
  },
  {
    version: '1.5.8', date: '2026-12-07', sections: [
      {
        title: 'Découpe',
        items: [
          'Un maillage non fermé est refusé avant la découpe : plus d’export de pièces invalides en silence.',
          'Quand aucune clé ne peut être ancrée, le panneau Découpe l’annonce (« coupe lisse ») au lieu de laisser croire à une coupe à clés.',
        ],
      },
      {
        title: 'Robustesse',
        items: [
          'Une erreur de génération conserve le dernier maillage valide, affiche un bandeau et propose de rétablir les réglages ; l’export est bloqué.',
          'Un écran de secours remplace la page blanche en cas d’erreur inattendue : recharger ou réinitialiser les réglages.',
        ],
      },
      {
        title: 'Réglages',
        items: [
          'Les réglages enregistrés portent une version de schéma : les prochaines évolutions migreront la configuration au lieu de la perdre.',
        ],
      },
    ],
  },
  {
    version: '1.5.7', date: '2026-12-01', sections: [
      {
        title: 'Lisibilité',
        items: [
          'Toutes les tailles de texte passent de pixels absolus à rem : elles suivent la taille de base au lieu d’être figées.',
          'Le petit texte remonte d’un cran partout (8→9, 9→10, 10→11, 10,5→11,5, 11→12 px), y compris sur un écran classique.',
          'Paliers pour les grands écrans : 18 px de base dès 1920 px de large, 20 px dès 2560, 22 px dès 3200. En 4K à 150 %, les libellés passent de 10 à 13,75 px.',
          'Le panneau de réglages et la pastille de compatibilité sont exprimés en rem : 380 px à 1 000 px de large, 530 px en 2 560, 583 px en 3 840.',
        ],
      },
    ],
  },
  {
    version: '1.5.6', date: '2026-12-01', sections: [
      {
        title: 'Interface',
        items: [
          'Nouvelle disposition en quatre zones : en-tête, rail d’icônes, inspecteur à une section et scène 3D. Le panneau de réglages passe de 695 à 119 lignes, réparti en cinq sections (forme, parois, résine, compartiments, découpe).',
          'Bandeau de cotes épinglé (longueur, largeur, hauteur, extérieur/intérieur, forme) toujours visible, préréglages en deux colonnes.',
          'La découpe quitte le bandeau pleine largeur et devient une section du panneau : plus de saut de mise en page au-dessus de la scène.',
          'Dialogue de pré-vol avant export à la place de la boîte de confirmation du navigateur : maillage, coordonnées, triangles dégénérés et plateau, avec blocage si le maillage n’est pas fermé.',
          'Barre d’état de 32 px à la place du bandeau de statistiques : compatibilité plateau à trois niveaux (tient, proche limite, dépassement) avec marge chiffrée, et état d’enregistrement visible.',
          'Sous 768 px, l’inspecteur devient une feuille basse repliable : la vue 3D garde l’essentiel de la hauteur.',
          'Deux colonnes dès 768 px au lieu de 1024 px : sur un écran à 1 000 px de large, l’inspecteur ne repousse plus la vue 3D sous la fenêtre.',
        ],
      },
      {
        title: 'Imprimantes',
        items: [
          '13 modèles 2025-2026 ajoutés : Prusa CORE One L, Bambu P2S / H2S / H2D, Creality Ender-3 V3 Mega / K2 / K2 Pro / Ender-5 Max, Anycubic Kobra S1 Max, Elegoo Centauri Carbon 2, QIDI Plus5 / Max4, Sovol M1D.',
          'Les 19 modèles existants sont revérifiés contre les fiches constructeur : aucune cote erronée. Catalogue à 32 modèles.',
        ],
      },
    ],
  },
  {
    version: '1.5.5', date: '2026-11-29', sections: [
      {
        title: 'Maintenance',
        items: [
          'Mise à jour des dépendances : lucide-react 1.84 (icônes), Vite 8.4, @types/react 19.3.3, @types/node 22.20.7.',
          'Bundle hors-ligne et build régénérés sur ces versions. Aucun changement de géométrie, d’export ni d’interface.',
        ],
      },
    ],
  },
  {
    version: '1.5.4', date: '2026-11-29', sections: [
      {
        title: 'Ajouts',
        items: [
          'Version web installable (PWA) : l’application peut être installée depuis le navigateur et fonctionne hors ligne après la première visite.',
          'Mise à jour proposée et non imposée : un bandeau « Nouvelle version disponible » apparaît, avec Recharger ou ignorer. Aucun rechargement ne se déclenche en cours de travail.',
        ],
      },
      {
        title: 'Modifications',
        items: [
          'Barre d’outils : le bouton « Télécharger .EXE » est retiré. Il générait un kit de compilation nécessitant .NET, et il réapparaissait dans l’application de bureau elle-même, qui charge la même page.',
        ],
      },
    ],
  },
  {
    version: '1.5.3', date: '2026-11-28', sections: [
      {
        title: 'Correctifs',
        items: [
          'Découpe : les clés d’assemblage suivent la paroi extérieure réelle au plan de coupe. Sur un bac rond décentré ou près d’un coin arrondi, elles ne traversent plus la paroi (jusqu’à 14 mm de débordement corrigé).',
          'Découpe : plus de clé flottante dans l’export. Les clés sont omises quand la paroi est trop fine pour les ancrer (ancrage minimal 0,4 mm) et la clé mâle recouvre sa pièce de 0,2 mm pour une union fiable.',
          'Découpe : les deux pièces s’emboîtent sans collision, chaque clé entrant dans son logement avec son jeu.',
        ],
      },
    ],
  },
  {
    version: '1.5.2', date: '2026-11-25', sections: [
      {
        title: 'Performance',
        items: [
          'Curseurs et champs numériques : la valeur n’est plus appliquée à chaque événement de souris (coalescence de 90 ms pour les curseurs, 250 ms pour la saisie clavier, application immédiate au relâchement). L’affichage suit la souris sans latence.',
          'Maillage 3D : extraction des arêtes réécrite, résultat bit-à-bit identique à three.js (vérifié sur 4 préréglages et 300 maillages aléatoires). Reconstruction 2,8× à 2,9× plus rapide (6,1 → 2,1 ms ; 10,3 → 3,5 ms).',
          'Aperçu de découpe : il ne clignote plus (l’aperçu précédent reste affiché tant que le nouveau n’est pas prêt) et une seule coupe Manifold est exécutée à la fois.',
          'Couleur, X-ray et filaire : les matériaux sont mis à jour en place, sans reconstruction du maillage.',
          'Rendu logiciel : boucle de synchronisation ramenée de 5 ms à une frame ; les cotes projetées ne sont écrites dans le DOM que lorsqu’elles changent.',
          'Exports : la coupe n’est plus recalculée si l’aperçu correspond, la mise en page n’est plus calculée deux fois, et le contrôle avant export ne fait plus deux copies de chaque triangle.',
        ],
      },
      {
        title: 'Sécurité',
        items: [
          'Pont WebView2 : le paquet NuGet est vérifié par empreinte SHA-256 avant extraction ; aucune DLL non vérifiée n’est compilée dans l’exécutable.',
          'Script de compilation : nom de fichier temporaire unique (GUID) au lieu d’un nom fixe prévisible.',
          'HTML embarqué : intégrité contrôlée par SHA-256 à chaque démarrage (auparavant, seule la taille et la date de modification étaient contrôlées).',
          'Réglages persistés : les imprimantes personnalisées sont validées (fabricant textuel, volumes 0 à 2000 mm, 100 entrées maximum). Un fichier de réglages falsifié ne peut plus briquer l’application ni neutraliser les avertissements de dépassement de plateau.',
          'Version applicative assainie avant interpolation dans les scripts générés.',
          'Serveur de développement : écoute sur localhost par défaut ; l’exposition au réseau passe par « npm run dev:lan ».',
          'Dépendances : « resolved » et « integrity » SHA-512 ajoutés aux 52 entrées du lockfile qui en étaient dépourvues.',
        ],
      },
    ],
  },
  {
    version: '1.5.1', date: '2026-11-25', sections: [{ title: 'Correctifs', items: [
      'Découpe en deux pièces : le plan vertical fonctionne désormais sur les deux axes (X et Y).',
      'Clés d’assemblage rentrées dans l’enveloppe du bac : plus de débordement extérieur ni d’ouverture de la paroi au plan de joint.',
      'Export 3MF de la coupe : pièces disposées le long du plan de coupe, recentrées sur le plateau, avec contrôle de l’empreinte avant export.',
      'Plan de coupe recalé automatiquement quand les cotes changent, et position revalidée au chargement des réglages.',
      'Aperçu de découpe : les arêtes du bac entier ne sont plus superposées aux pièces coupées.',
      'Option « empilable » : la dépouille et le rebord saisis sont restaurés à la désactivation.',
    ] }],
  },
  {
    version: '1.5', date: '2026-11-24', sections: [{ title: 'Nouveautés', items: [
      'Catalogue multi-fabricants avec modèles personnalisés persistants et volumes de fabrication adaptés.',
      'Précontrôle des dimensions avant export et chargement différé du viewport 3D.',
      'Prévisualisation 3D de la découpe, pièces assemblées ou écartées, clés réglables et exports séparés.',
    ] }],
  },
  {
    version: '1.4',
    date: '2026-11-24',
    sections: [
      {
        title: 'Améliorations & Corrections',
        items: [
          'Estimation de capacité améliorée par intégration adaptative des sections, avec prise en compte de la dépouille, du congé, du bec et des cloisons.',
          'WebView2 limité au document local embarqué ; les messages reçus par l’hôte sont vérifiés avant tout accès aux réglages.',
          'Build portable reproductible avec version WebView2 épinglée et remplacement de l’EXE uniquement après compilation réussie.',
          'Exports STL et 3MF avec cloisons et congé contrôlés dans PrusaSlicer 2.9.7 (maillage manifold).',
        ],
      },
    ],
  },
  {
    version: '1.3',
    date: '2026-11-24',
    sections: [
      {
        title: 'Nouveautés',
        items: [
          'Calculateur de capacité intérieure estimée en mL par intégration adaptative, avec niveau de coulée réglable (10–100 %, raccourcis 50/75/85/100 %).',
          'Congé intérieur au fond (0–10 mm) tangent G1 pour faciliter le démoulage et le nettoyage.',
          'Options métier : mode cotes intérieures / extérieures (Int. / Ext.), bec verseur lisse (Rond), pied empilable à 45° sans supports et hauteur de cloisons réglable (25–100 %).',
          'Vues caméra rapides (Iso, Dessus, Face, Côté) avec transitions fluides.',
          'Sauvegarde automatique silencieuse dans config/settings.json à côté de Bac3D_Studio_v1.3.exe.',
          'Icône multi-résolution embarquée, exécutable versionné et fenêtre Changelog intégrée.',
        ],
      },
      {
        title: 'Améliorations & Corrections',
        items: [
          'Correction du texte flou sous Windows : Per-Monitor DPI v2, ClearType natif, mise à jour dynamique du devicePixelRatio en multi-écran et cotes 3D arrondies au pixel entier.',
          'Épaulement empilable corrigé à 45° exact sans étranglement de paroi au fond.',
          'Centrage 3MF et cotation 3D ajustés pour compenser l’asymétrie du bec verseur.',
          'Calcul de capacité mL corrigé avec cloisons + congé intérieur, validation par Entrée dans le .EXE et sauvegarde immédiate à la fermeture.',
          'Interface allégée (retrait de la carte « Mes configurations » tout en conservant la sauvegarde automatique).',
        ],
      },
    ],
  },
  {
    version: '1.2',
    date: '2026-11-23',
    sections: [
      {
        title: 'Changements',
        items: [
          'Suppression de la sélection de filament et du calcul de poids/coût (laissés à PrusaSlicer).',
          'Simplification de la barre d’informations inférieure et du guide rapide résine.',
        ],
      },
    ],
  },
  {
    version: '1.1',
    date: '2026-11-23',
    sections: [
      {
        title: 'Améliorations & Corrections',
        items: [
          'Correction de la topologie sur coins vifs / petits rayons et découpe exacte des cloisons sur coins arrondis.',
          'Optimisation WebGL / React : mise à jour des matériaux en place, ombres dimensionnées MK4/XL+ et libération mémoire GPU.',
          'Saisie clavier fluide, amortissement OrbitControls dans le .EXE et ouverture maximisée au démarrage.',
        ],
      },
    ],
  },
  {
    version: '1.0',
    date: '2026-11-22',
    sections: [
      {
        title: 'Première version',
        items: [
          'Générateur paramétrique de bacs et moules résine (Rectangulaire, Carré, Rond) avec dépouille, rebord, chanfrein et compartiments.',
          'Visualisation 3D interactive (transparence, filaire, cotation 3D, plateaux Prusa MK4 et XL+).',
          'Exports .3MF et .STL binaire étanches (manifold) + compilateur .EXE Windows portable WebView2 100 % hors-ligne.',
        ],
      },
    ],
  },
];

export const PARAM_LIMITS = {
  width: { min: 10, max: 360 },
  length: { min: 10, max: 360 },
  height: { min: 10, max: 360 },
  cornerRadius: { min: 0, max: 40 },
  wallThickness: { min: 0.8, max: 6.0 },
  bottomThickness: { min: 0.8, max: 6.0 },
  bottomChamfer: { min: 0, max: 3.0 },
  innerFillet: { min: 0, max: 10.0 },
  draftAngle: { min: 0, max: 20 },
  lipWidth: { min: 0, max: 15 },
  lipHeight: { min: 1.5, max: 4.0 },
  cols: { min: 1, max: 6 },
  rows: { min: 1, max: 6 },
  dividerHeightPct: { min: 25, max: 100 },
  fillLevelPct: { min: 10, max: 100 },
  keyClearance: { min: 0.1, max: 0.5 },
} as const;

// Volumes de construction officiels constructeur (X×Y×Z en mm, valeurs nominales
// annoncées sur les fiches techniques) — catalogue revu en décembre 2026.
export const PRINTERS: Record<string, PrinterSpec> = {
  mk4: { id: 'mk4', manufacturer: 'Prusa', name: 'MK4S', x: 250, y: 210, z: 220 },
  'prusa-mini-plus': { id: 'prusa-mini-plus', manufacturer: 'Prusa', name: 'MINI+', x: 180, y: 180, z: 180 },
  'prusa-core-one': { id: 'prusa-core-one', manufacturer: 'Prusa', name: 'CORE One', x: 250, y: 220, z: 270 },
  'prusa-core-one-l': { id: 'prusa-core-one-l', manufacturer: 'Prusa', name: 'CORE One L', x: 300, y: 300, z: 330 },
  xl: { id: 'xl', manufacturer: 'Prusa', name: 'XL', x: 360, y: 360, z: 360 },
  'bambu-a1-mini': { id: 'bambu-a1-mini', manufacturer: 'Bambu Lab', name: 'A1 mini', x: 180, y: 180, z: 180 },
  'bambu-a1': { id: 'bambu-a1', manufacturer: 'Bambu Lab', name: 'A1', x: 256, y: 256, z: 256 },
  'bambu-p1s': { id: 'bambu-p1s', manufacturer: 'Bambu Lab', name: 'P1S', x: 256, y: 256, z: 256 },
  'bambu-p2s': { id: 'bambu-p2s', manufacturer: 'Bambu Lab', name: 'P2S', x: 256, y: 256, z: 256 },
  'bambu-x1c': { id: 'bambu-x1c', manufacturer: 'Bambu Lab', name: 'X1 Carbon', x: 256, y: 256, z: 256 },
  'bambu-h2s': { id: 'bambu-h2s', manufacturer: 'Bambu Lab', name: 'H2S', x: 340, y: 320, z: 340 },
  // H2D : volume dépendant de la configuration d'extrudeurs — valeur conservatrice mono-buse.
  'bambu-h2d': { id: 'bambu-h2d', manufacturer: 'Bambu Lab', name: 'H2D', x: 325, y: 320, z: 325 },
  'creality-ender3-v3-ke': { id: 'creality-ender3-v3-ke', manufacturer: 'Creality', name: 'Ender-3 V3 KE', x: 220, y: 220, z: 240 },
  'creality-ender3-v3-mega': { id: 'creality-ender3-v3-mega', manufacturer: 'Creality', name: 'Ender-3 V3 Mega', x: 420, y: 420, z: 420 },
  'creality-k1c': { id: 'creality-k1c', manufacturer: 'Creality', name: 'K1C', x: 220, y: 220, z: 250 },
  'creality-k2': { id: 'creality-k2', manufacturer: 'Creality', name: 'K2', x: 260, y: 260, z: 260 },
  'creality-k2-pro': { id: 'creality-k2-pro', manufacturer: 'Creality', name: 'K2 Pro', x: 300, y: 300, z: 300 },
  'creality-k2-plus': { id: 'creality-k2-plus', manufacturer: 'Creality', name: 'K2 Plus', x: 350, y: 350, z: 350 },
  'creality-ender5-max': { id: 'creality-ender5-max', manufacturer: 'Creality', name: 'Ender-5 Max', x: 400, y: 400, z: 400 },
  'anycubic-kobra-3': { id: 'anycubic-kobra-3', manufacturer: 'Anycubic', name: 'Kobra 3', x: 250, y: 250, z: 260 },
  'anycubic-kobra-3-max': { id: 'anycubic-kobra-3-max', manufacturer: 'Anycubic', name: 'Kobra 3 Max', x: 420, y: 420, z: 500 },
  'anycubic-kobra-s1-max': { id: 'anycubic-kobra-s1-max', manufacturer: 'Anycubic', name: 'Kobra S1 Max', x: 350, y: 350, z: 350 },
  'elegoo-centauri-carbon': { id: 'elegoo-centauri-carbon', manufacturer: 'Elegoo', name: 'Centauri Carbon', x: 256, y: 256, z: 256 },
  'elegoo-centauri-carbon-2': { id: 'elegoo-centauri-carbon-2', manufacturer: 'Elegoo', name: 'Centauri Carbon 2', x: 256, y: 256, z: 256 },
  'elegoo-neptune-4-max': { id: 'elegoo-neptune-4-max', manufacturer: 'Elegoo', name: 'Neptune 4 Max', x: 420, y: 420, z: 480 },
  'qidi-q2': { id: 'qidi-q2', manufacturer: 'QIDI', name: 'Q2', x: 270, y: 270, z: 256 },
  'qidi-plus4': { id: 'qidi-plus4', manufacturer: 'QIDI', name: 'Plus4', x: 305, y: 305, z: 280 },
  'qidi-plus5': { id: 'qidi-plus5', manufacturer: 'QIDI', name: 'Plus5', x: 320, y: 320, z: 300 },
  'qidi-max4': { id: 'qidi-max4', manufacturer: 'QIDI', name: 'Max4', x: 390, y: 390, z: 340 },
  'sovol-sv08': { id: 'sovol-sv08', manufacturer: 'Sovol', name: 'SV08', x: 350, y: 350, z: 345 },
  'sovol-sv08-max': { id: 'sovol-sv08-max', manufacturer: 'Sovol', name: 'SV08 Max', x: 500, y: 500, z: 500 },
  'sovol-m1d': { id: 'sovol-m1d', manufacturer: 'Sovol', name: 'M1D', x: 300, y: 300, z: 350 },
};

export function getPrinterSpec(key: PrinterKey, custom: PrinterSpec[] = []): PrinterSpec {
  if (Object.prototype.hasOwnProperty.call(PRINTERS, key)) return PRINTERS[key];
  const customMatch = custom.find((p) => p && p.id === key);
  if (customMatch) return customMatch;
  return PRINTERS.mk4;
}

export const PRESET_META: Record<PresetKey, { title: string; subtitle: string }> = {
  resin_default: { title: 'Coulure Résine Époxy', subtitle: '160×110×22 · Dép. 6°' },
  resin_xl: { title: 'Plateau Coulure XL', subtitle: '300×240×25 · Dép. 7°' },
  resin_cup: { title: 'Godet Mélange Rond', subtitle: 'Ø90×75 · Bec verseur' },
  standard_bin: { title: 'Bac Rangement Empilable', subtitle: '120×80×45 · Empilable' },
};

export const PRESETS: Record<PresetKey, BacParams> = {
  resin_default: {
    shape: 'rect',
    dimensionMode: 'outer',
    width: 160,
    length: 110,
    height: 22,
    cornerRadius: 10,
    wallThickness: 2.2,
    bottomThickness: 2.2,
    bottomChamfer: 0.8,
    innerFillet: 2.0,
    draftAngle: 6.0,
    lipWidth: 5.0,
    lipHeight: 2.2,
    cols: 1,
    rows: 1,
    dividerHeightPct: 100,
    hasSpout: false,
    stackable: false,
    fillLevelPct: 100,
  },
  resin_xl: {
    shape: 'rect',
    dimensionMode: 'outer',
    width: 300,
    length: 240,
    height: 25,
    cornerRadius: 12,
    wallThickness: 2.4,
    bottomThickness: 2.4,
    bottomChamfer: 0.8,
    innerFillet: 2.5,
    draftAngle: 7.0,
    lipWidth: 6.0,
    lipHeight: 2.5,
    cols: 1,
    rows: 1,
    dividerHeightPct: 100,
    hasSpout: false,
    stackable: false,
    fillLevelPct: 100,
  },
  resin_cup: {
    shape: 'round',
    dimensionMode: 'outer',
    width: 90,
    length: 90,
    height: 75,
    cornerRadius: 0,
    wallThickness: 2.0,
    bottomThickness: 2.0,
    bottomChamfer: 0.6,
    innerFillet: 2.5,
    draftAngle: 5.0,
    lipWidth: 4.0,
    lipHeight: 2.0,
    cols: 1,
    rows: 1,
    dividerHeightPct: 100,
    hasSpout: true,
    stackable: false,
    fillLevelPct: 85,
  },
  standard_bin: {
    shape: 'rect',
    dimensionMode: 'outer',
    width: 120,
    length: 80,
    height: 45,
    cornerRadius: 4,
    wallThickness: 1.6,
    bottomThickness: 1.6,
    bottomChamfer: 0.6,
    innerFillet: 0.0,
    draftAngle: 0.0,
    lipWidth: 0.0,
    lipHeight: 2.0,
    cols: 1,
    rows: 1,
    dividerHeightPct: 100,
    hasSpout: false,
    stackable: true,
    fillLevelPct: 100,
  },
};

export const FILAMENT_COLORS = [
  { hex: '#FA6831', title: 'Orange Prusa' },
  { hex: '#38BDF8', title: 'Cyan Technique' },
  { hex: '#E2E8F0', title: 'PP Naturel Translucide' },
  { hex: '#10B981', title: 'Vert Émeraude' },
  { hex: '#334155', title: 'Gris Carbone' },
] as const;

export const INITIAL_CONFIG: BacConfig = {
  printer: 'mk4',
  customPrinters: [],
  splitEnabled: false,
  splitAxis: 'x',
  splitPosition: 0,
  keyClearance: 0.25,
  ...PRESETS.resin_default,
  filamentColor: '#FA6831',
  xray: false,
  wireframe: false,
  showDimensions: true,
  activePreset: 'resin_default',
  lang: 'fr',
};

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function isPresetKey(val: unknown): val is PresetKey {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(PRESETS, val);
}

export function extractBacParams(cfg: BacParams): BacParams {
  return {
    shape: cfg.shape,
    dimensionMode: cfg.dimensionMode,
    width: cfg.width,
    length: cfg.length,
    height: cfg.height,
    cornerRadius: cfg.cornerRadius,
    wallThickness: cfg.wallThickness,
    bottomThickness: cfg.bottomThickness,
    bottomChamfer: cfg.bottomChamfer,
    innerFillet: cfg.innerFillet,
    draftAngle: cfg.draftAngle,
    lipWidth: cfg.lipWidth,
    lipHeight: cfg.lipHeight,
    cols: cfg.cols,
    rows: cfg.rows,
    dividerHeightPct: cfg.dividerHeightPct,
    hasSpout: cfg.hasSpout,
    stackable: cfg.stackable,
    fillLevelPct: cfg.fillLevelPct,
  };
}

export function sanitizeBacParams(raw: unknown): BacParams {
  const base = PRESETS.resin_default;
  if (!raw || typeof raw !== 'object') return { ...base };
  const r = raw as Record<string, unknown>;
  const shape: ShapeType = r.shape === 'square' || r.shape === 'round' ? r.shape : 'rect';
  const dimensionMode: DimensionMode = r.dimensionMode === 'inner' ? 'inner' : 'outer';
  const num = (key: keyof typeof PARAM_LIMITS, fallback: number): number => {
    const v = typeof r[key] === 'number' ? r[key] : typeof r[key] === 'string' ? parseFloat(r[key]) : NaN;
    if (!Number.isFinite(v)) return fallback;
    return clamp(v, PARAM_LIMITS[key].min, PARAM_LIMITS[key].max);
  };
  const width = num('width', base.width);
  const length = shape === 'square' || shape === 'round' ? width : num('length', base.length);
  const stackable = Boolean(r.stackable);
  const hasSpout = shape === 'round' && !stackable && Boolean(r.hasSpout);
  const draftAngle = stackable ? 0 : num('draftAngle', base.draftAngle);
  const lipWidth = stackable ? 0 : num('lipWidth', base.lipWidth);

  return {
    shape,
    dimensionMode,
    width,
    length,
    height: num('height', base.height),
    cornerRadius: shape === 'round' ? 0 : num('cornerRadius', base.cornerRadius),
    wallThickness: num('wallThickness', base.wallThickness),
    bottomThickness: num('bottomThickness', base.bottomThickness),
    bottomChamfer: num('bottomChamfer', base.bottomChamfer),
    innerFillet: num('innerFillet', base.innerFillet),
    draftAngle,
    lipWidth,
    lipHeight: num('lipHeight', base.lipHeight),
    cols: shape === 'round' ? 1 : Math.round(num('cols', base.cols)),
    rows: shape === 'round' ? 1 : Math.round(num('rows', base.rows)),
    dividerHeightPct: Math.round(num('dividerHeightPct', base.dividerHeightPct)),
    hasSpout,
    stackable,
    fillLevelPct: Math.round(num('fillLevelPct', base.fillLevelPct)),
  };
}
