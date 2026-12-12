import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Box, CheckCircle2, Download, RotateCcw } from 'lucide-react';
const BinViewport3D = lazy(() => import('./components/BinViewport3D').then((m) => ({ default: m.BinViewport3D })));
import { ChangelogModal } from './components/ChangelogModal';
import { ExportDialog, PreflightItem } from './components/ExportDialog';
import { InspectorPanel, NumericParamKey, SplitPanelState } from './components/InspectorPanel';
import { StatusBar } from './components/StatusBar';
import {
  export3MFBlob,
  exportSTLBlob,
  exportSplit3MFBlob,
  exportSplitStlZip,
  getExportFilename,
  layoutSplitParts,
  SplitLayout,
  triggerDownload,
} from './lib/exporters';
import { computeMeshStats, generateBinTriangles } from './lib/geometry';
import {
  initWebViewSettingsSync,
  loadInitialConfig,
  persistSettingsNow,
} from './lib/settingsBridge';
import {
  APP_VERSION,
  BacConfig,
  DimensionMode,
  INITIAL_CONFIG,
  PARAM_LIMITS,
  PRESETS,
  PRINTERS,
  getPrinterSpec,
  PresetKey,
  PrinterKey,
  SplitAxis,
  Triangle,
  ShapeType,
  clamp,
} from './lib/types';
import { checkClosedMesh, splitClosedMesh } from './lib/manifoldSplit';
import { presetTitle, setLang, t, useLang } from './lib/i18n';

/** Délai de stabilisation avant de lancer une découpe Manifold (une seule à la fois). */
const SPLIT_DEBOUNCE_MS = 220;
/** Délai avant de servir la demande suivante dès qu'une découpe en vol se termine. */
const SPLIT_FOLLOW_UP_MS = 120;

interface SplitJobParams {
  triangles: Triangle[];
  axis: SplitAxis;
  position: number;
  height: number;
  span: number;
  clearance: number;
  draftAngle: number;
}

interface SplitPreviewMeta extends SplitJobParams {
  parts: [Triangle[], Triangle[]];
  layout: SplitLayout;
  notice: string | null;
}

export default function App() {
  const lang = useLang();
  const customLabel = t('common.custom');
  const displayManufacturer = (m?: string) => (!m || m === 'Personnalisé' ? customLabel : m);
  const [config, setConfig] = useState<BacConfig>(loadInitialConfig);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [showChangelog, setShowChangelog] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    subtitle?: string;
    items: PreflightItem[];
    confirmLabel: string;
    resolve: (value: boolean) => void;
  } | null>(null);
  const [manufacturer, setManufacturer] = useState(() => displayManufacturer(getPrinterSpec(loadInitialConfig().printer).manufacturer) ?? 'Prusa');
  const [customForm, setCustomForm] = useState(false);
  const [customDraft, setCustomDraft] = useState({ manufacturer: '', name: '', x: '220', y: '220', z: '250' });
  const [splitPreview, setSplitPreview] = useState<[Triangle[], Triangle[]] | null>(null);
  const [splitPreviewNotice, setSplitPreviewNotice] = useState<string | null>(null);
  const [splitPreviewLoading, setSplitPreviewLoading] = useState(false);
  const [splitPreviewError, setSplitPreviewError] = useState('');
  const [splitPreviewSeparated, setSplitPreviewSeparated] = useState(true);
  const [toast, setToast] = useState<{ title: string; sub: string; visible: boolean }>({
    title: '',
    sub: '',
    visible: false,
  });

  const configRef = useRef(config);
  configRef.current = config;
  const readyToSaveRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const stackBackupRef = useRef<{ draftAngle: number; lipWidth: number } | null>(null);

  // --- Ordonnanceur de l'aperçu de découpe ------------------------------------------------
  // Une seule découpe Manifold en vol à la fois ; la demande la plus récente remplace la
  // précédente et est servie dès que le calcul courant se termine (jamais deux en parallèle).
  const splitJobRef = useRef<{ running: boolean; pending: SplitJobParams | null; generation: number }>({
    running: false,
    pending: null,
    generation: 0,
  });
  const splitTimerRef = useRef<number | null>(null);
  const splitPreviewMetaRef = useRef<SplitPreviewMeta | null>(null);

  // Synchronisation initiale avec config/settings.json dans le .EXE WebView2
  useEffect(() => {
    return initWebViewSettingsSync(
      (loaded) => {
        skipNextSaveRef.current = true;
        setLang(loaded.lang);
        setConfig(loaded);
        setCameraResetSignal((n) => n + 1);
      },
      (shouldWriteDefaults) => {
        readyToSaveRef.current = true;
        if (shouldWriteDefaults) {
          persistSettingsNow(configRef.current);
        }
      },
    );
  }, []);

  // Persistance automatique (débouncée à 350 ms)
  useEffect(() => {
    if (!readyToSaveRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      persistSettingsNow(config);
      setSaveState('saved');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [config]);

  // Sauvegarde immédiate à la fermeture de la fenêtre
  useEffect(() => {
    const flush = () => {
      if (readyToSaveRef.current) {
        persistSettingsNow(configRef.current);
      }
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  // Fermeture du menu d'actions secondaires au clic extérieur
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [menuOpen]);

  const notify = (title: string, sub = '') => {
    setToast({ title, sub, visible: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  };

  // Garde-fou de génération : une exception de `generateBinTriangles` ne doit jamais blanchir la
  // page. On conserve le dernier maillage valide pour que la vue 3D, les stats et les exports ne
  // partent jamais d'un maillage vide.
  const lastValidTrianglesRef = useRef<Triangle[]>([]);
  const mesh = useMemo<{ triangles: Triangle[]; error: string | null }>(
    () => {
      try {
        const next = generateBinTriangles(config);
        lastValidTrianglesRef.current = next;
        return { triangles: next, error: null };
      } catch (error) {
        return {
          triangles: lastValidTrianglesRef.current,
          error:
            error instanceof Error && error.message
              ? error.message
              : t('app.mesh.fallbackError'),
        };
      }
    },
    [
      config.shape,
      config.dimensionMode,
      config.width,
      config.length,
      config.height,
      config.cornerRadius,
      config.wallThickness,
      config.bottomThickness,
      config.bottomChamfer,
      config.innerFillet,
      config.draftAngle,
      config.lipWidth,
      config.lipHeight,
      config.cols,
      config.rows,
      config.dividerHeightPct,
      config.hasSpout,
      config.stackable,
    ],
  );

  const triangles = mesh.triangles;
  const meshError = mesh.error;

  // Stats de secours (calculées une seule fois) pour le tout premier rendu, si aucun maillage
  // valide n'existe encore : la barre d'état et le pré-vol restent cohérents.
  const fallbackStats = useMemo(() => computeMeshStats(INITIAL_CONFIG, []), []);

  // Le viewport three.js ne reconstruit son maillage qu'à priorité basse : pendant un glissement,
  // les géométries intermédiaires sont fusionnées au lieu d'être toutes construites.
  // Les exports et la découpe utilisent `triangles`, toujours à jour.
  const viewportTriangles = useDeferredValue(triangles);

  const stats = useMemo(
    () => (triangles.length === 0 ? fallbackStats : computeMeshStats(config, triangles)),
    [
      triangles,
      fallbackStats,
      config.printer,
      config.shape,
      config.dimensionMode,
      config.width,
      config.length,
      config.height,
      config.cornerRadius,
      config.wallThickness,
      config.bottomThickness,
      config.bottomChamfer,
      config.innerFillet,
      config.draftAngle,
      config.lipWidth,
      config.lipHeight,
      config.cols,
      config.rows,
      config.dividerHeightPct,
      config.hasSpout,
      config.stackable,
      config.fillLevelPct,
    ],
  );

  // Bornes du plan de coupe : toujours exprimées sur l'enveloppe réelle du bac (mode Ext. comme Int.).
  const splitAxisSpan = config.splitAxis === 'x' ? stats.baseW : stats.baseL;
  const splitLimit = Math.max(1, splitAxisSpan / 2 - 1);
  const effectiveSplitPosition = clamp(config.splitPosition, -splitLimit, splitLimit);

  // Recale la position persistée si les cotes ont changé depuis (évite un plan hors pièce).
  useEffect(() => {
    if (!config.splitEnabled) return;
    if (config.splitPosition !== effectiveSplitPosition) {
      setConfig((prev) => ({ ...prev, splitPosition: clamp(prev.splitPosition, -splitLimit, splitLimit) }));
    }
  }, [config.splitEnabled, config.splitPosition, effectiveSplitPosition, splitLimit]);

  const clearSplitTimer = () => {
    if (splitTimerRef.current !== null) {
      window.clearTimeout(splitTimerRef.current);
      splitTimerRef.current = null;
    }
  };

  const scheduleSplitRun = (delay: number) => {
    clearSplitTimer();
    splitTimerRef.current = window.setTimeout(() => {
      splitTimerRef.current = null;
      runPendingSplit();
    }, delay);
  };

  /** Démarre la dernière découpe demandée, uniquement si aucune n'est en vol. */
  const runPendingSplit = () => {
    const job = splitJobRef.current;
    if (job.running) return;
    const next = job.pending;
    if (!next) return;
    job.pending = null;
    job.running = true;
    const generation = job.generation;
    setSplitPreviewLoading(true);
    void splitClosedMesh(
      next.triangles,
      next.axis,
      next.position,
      next.height,
      next.span,
      next.clearance,
      next.draftAngle,
    )
      .then((result) => {
        if (splitJobRef.current.generation !== generation) return;
        // Une demande plus récente attend : on garde l'aperçu précédent (pas de clignotement)
        // et on ne construit pas un maillage déjà périmé.
        if (splitJobRef.current.pending) return;
        const layout = layoutSplitParts(result.parts, next.axis);
        splitPreviewMetaRef.current = { ...next, parts: result.parts, layout, notice: result.notice };
        setSplitPreview(result.parts);
        setSplitPreviewNotice(result.notice);
        setSplitPreviewError('');
      })
      .catch((error: unknown) => {
        if (splitJobRef.current.generation !== generation) return;
        // Seule une erreur fait disparaître l'aperçu.
        splitPreviewMetaRef.current = null;
        setSplitPreview(null);
        setSplitPreviewNotice(null);
        setSplitPreviewError(error instanceof Error ? error.message : t('app.split.computeError'));
      })
      .finally(() => {
        const current = splitJobRef.current;
        if (current.generation !== generation) return;
        current.running = false;
        if (current.pending) {
          // La dernière demande est servie juste après, sans chevauchement.
          scheduleSplitRun(SPLIT_FOLLOW_UP_MS);
        } else {
          setSplitPreviewLoading(false);
        }
      });
  };

  useEffect(() => {
    if (!config.splitEnabled) {
      const job = splitJobRef.current;
      job.generation += 1;
      job.running = false;
      job.pending = null;
      clearSplitTimer();
      splitPreviewMetaRef.current = null;
      setSplitPreview(null);
      setSplitPreviewNotice(null);
      setSplitPreviewError('');
      setSplitPreviewLoading(false);
      return;
    }
    // Nouvelle demande : elle remplace toute demande en attente. L'aperçu courant reste
    // affiché jusqu'à ce que le nouveau soit prêt.
    splitJobRef.current.pending = {
      triangles,
      axis: config.splitAxis,
      position: effectiveSplitPosition,
      height: stats.height,
      span: config.splitAxis === 'x' ? stats.baseL : stats.baseW,
      clearance: config.keyClearance,
      draftAngle: config.draftAngle,
    };
    setSplitPreviewLoading(true);
    setSplitPreviewNotice(null);
    scheduleSplitRun(SPLIT_DEBOUNCE_MS);
  }, [config.splitEnabled, config.splitAxis, effectiveSplitPosition, config.keyClearance, config.draftAngle, triangles, stats.baseL, stats.baseW, stats.height]);

  // Au démontage : on abandonne les demandes et on invalide un calcul éventuellement en vol.
  useEffect(() => () => {
    splitJobRef.current.generation += 1;
    splitJobRef.current.pending = null;
    clearSplitTimer();
  }, []);

  const isRound = config.shape === 'round';
  const isSquare = config.shape === 'square';

  const handlePrinterChange = (printer: PrinterKey) => {
    setConfig((prev) => ({ ...prev, printer }));
    notify(t('app.toast.printerSelected'), getPrinterSpec(printer, config.customPrinters).name);
  };

  const activePrinter = getPrinterSpec(config.printer, config.customPrinters);
  useEffect(() => { setManufacturer(displayManufacturer(activePrinter.manufacturer)); }, [activePrinter.manufacturer, customLabel]);
  const manufacturers = [...new Set([...Object.values(PRINTERS).map((p) => p.manufacturer ?? 'Prusa'), ...config.customPrinters.map((p) => displayManufacturer(p.manufacturer))])];
  const modelsForManufacturer = [...Object.values(PRINTERS).filter((p) => (p.manufacturer ?? 'Prusa') === manufacturer), ...config.customPrinters.filter((p) => displayManufacturer(p.manufacturer) === manufacturer)];

  const addCustomPrinter = () => {
    const x = Number(customDraft.x), y = Number(customDraft.y), z = Number(customDraft.z);
    if (!customDraft.name.trim() || !customDraft.manufacturer.trim() || ![x, y, z].every((n) => Number.isFinite(n) && n > 0 && n <= 2000)) {
      notify(t('app.toast.invalidDims'), t('app.toast.invalidDimsSub')); return;
    }
    const id = `custom-${Date.now()}`;
    const model = { id, manufacturer: customDraft.manufacturer.trim(), name: customDraft.name.trim(), x, y, z };
    setConfig((prev) => ({ ...prev, customPrinters: [...prev.customPrinters, model], printer: id }));
    setManufacturer(model.manufacturer);
    setCustomForm(false);
    notify(t('app.toast.printerAdded'), `${x} × ${y} × ${z} mm`);
  };

  const handleShapeChange = (shape: ShapeType) => {
    setConfig((prev) => ({
      ...prev,
      shape,
      activePreset: null,
      length: shape === 'square' || shape === 'round' ? prev.width : prev.length,
      hasSpout: shape === 'round' ? prev.hasSpout : false,
    }));
  };

  const handleDimensionModeChange = (dimensionMode: DimensionMode) => {
    setConfig((prev) => ({ ...prev, dimensionMode, activePreset: null }));
  };

  const handleToggleSpout = () => {
    setConfig((prev) => {
      if (prev.shape !== 'round') return prev;
      const nextSpout = !prev.hasSpout;
      return {
        ...prev,
        hasSpout: nextSpout,
        stackable: nextSpout ? false : prev.stackable,
        activePreset: null,
      };
    });
  };

  const handleToggleStackable = () => {
    setConfig((prev) => {
      if (!prev.stackable) {
        // Mémorise dépouille et rebord pour les restaurer au désactivage.
        stackBackupRef.current = { draftAngle: prev.draftAngle, lipWidth: prev.lipWidth };
        return {
          ...prev,
          stackable: true,
          draftAngle: 0,
          lipWidth: 0,
          hasSpout: false,
          activePreset: null,
        };
      }
      const backup = stackBackupRef.current;
      return {
        ...prev,
        stackable: false,
        draftAngle: backup ? backup.draftAngle : prev.draftAngle,
        lipWidth: backup ? backup.lipWidth : prev.lipWidth,
        activePreset: null,
      };
    });
  };

  const handleDimensionChange = (axis: 'width' | 'length' | 'height', raw: number) => {
    if (Number.isNaN(raw)) return;
    const lim = PARAM_LIMITS[axis];
    const val = clamp(raw, lim.min, lim.max);
    setConfig((prev) => {
      if (axis === 'width') {
        return {
          ...prev,
          width: val,
          length: prev.shape === 'square' || prev.shape === 'round' ? val : prev.length,
          activePreset: null,
        };
      }
      if (axis === 'length') {
        return {
          ...prev,
          length: val,
          width: prev.shape === 'square' ? val : prev.width,
          activePreset: null,
        };
      }
      return { ...prev, height: val, activePreset: null };
    });
  };

  const handleNumericParam = (key: NumericParamKey, raw: number) => {
    if (Number.isNaN(raw)) return;
    const lim = PARAM_LIMITS[key];
    const isInt = key === 'cols' || key === 'rows' || key === 'dividerHeightPct' || key === 'fillLevelPct';
    const val = isInt ? clamp(Math.round(raw), lim.min, lim.max) : clamp(raw, lim.min, lim.max);
    setConfig((prev) => ({
      ...prev,
      [key]: val,
      stackable:
        (key === 'draftAngle' || key === 'lipWidth') && val > 0.05 ? false : prev.stackable,
      activePreset: key === 'fillLevelPct' ? prev.activePreset : null,
    }));
  };

  const handleSwapXY = () => {
    if (config.shape !== 'rect') return;
    setConfig((prev) => {
      const next = { ...prev, width: prev.length, length: prev.width, activePreset: null };
      notify(t('app.toast.swapped'), `X = ${next.width} mm · Y = ${next.length} mm`);
      return next;
    });
  };

  const handleApplyPreset = (presetKey: PresetKey) => {
    stackBackupRef.current = null;
    setConfig((prev) => ({ ...prev, ...PRESETS[presetKey], activePreset: presetKey }));
    notify(t('app.toast.presetApplied'), presetTitle(presetKey));
  };

  const handleResetAll = () => {
    stackBackupRef.current = null;
    // Réinitialiser les paramètres ne doit pas changer la langue de l'interface.
    setConfig((prev) => ({ ...INITIAL_CONFIG, lang: prev.lang }));
    setCameraResetSignal((n) => n + 1);
    notify(t('app.toast.reset'), t('app.toast.resetSub'));
  };

  /** Sortie de secours quand la génération échoue : retour aux réglages d'usine, persistés. */
  const handleResetGenerationError = () => {
    handleResetAll();
    persistSettingsNow({ ...INITIAL_CONFIG, lang: configRef.current.lang });
  };

  /** Ouvre le dialogue de pré-vol et attend la décision explicite de l'utilisateur. */
  const askConfirm = (options: {
    title: string;
    subtitle?: string;
    items: PreflightItem[];
    confirmLabel?: string;
  }): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      setPendingConfirm({ confirmLabel: t('app.confirm.exportAnyway'), ...options, resolve });
    });

  const confirmExport = async (): Promise<boolean> => {
    // Aucun export tant que la géométrie n'a pas pu être générée : on bloquerait l'utilisateur
    // sur un maillage périmé ou vide sans qu'il comprenne pourquoi.
    if (meshError) {
      await askConfirm({
        title: t('app.export.blockedTitle'),
        subtitle: t('app.export.blockedSubtitle'),
        items: [{ label: t('app.export.item.generation'), detail: meshError, level: 'block' }],
        confirmLabel: t('common.close'),
      });
      return false;
    }

    // Une seule passe, sans allocation temporaire (`tri.flat()` allouait 9 nombres par triangle).
    let invalid = 0;
    let degenerate = 0;
    for (let i = 0; i < triangles.length; i++) {
      const [a, b, c] = triangles[i];
      if (
        !Number.isFinite(a[0]) || !Number.isFinite(a[1]) || !Number.isFinite(a[2]) ||
        !Number.isFinite(b[0]) || !Number.isFinite(b[1]) || !Number.isFinite(b[2]) ||
        !Number.isFinite(c[0]) || !Number.isFinite(c[1]) || !Number.isFinite(c[2])
      ) {
        invalid++;
        continue;
      }
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-8) degenerate++;
    }

    let closedLevel: PreflightItem['level'] = 'ok';
    let closedDetail = t('app.export.closedOk');
    try {
      const mesh = await checkClosedMesh(triangles);
      if (!mesh.closed) {
        closedLevel = 'block';
        closedDetail = mesh.message;
      }
    } catch (error) {
      // Contrôle indisponible (WASM) : on avertit sans bloquer, l'export reste possible.
      closedLevel = 'warn';
      closedDetail = t('app.export.checkUnavailable', {
        detail: error instanceof Error ? error.message : t('app.export.wasmError'),
      });
    }

    const items: PreflightItem[] = [
      { label: t('app.export.item.mesh'), detail: closedDetail, level: closedLevel },
      {
        label: t('app.export.item.coords'),
        detail: invalid
          ? t('app.export.coords.invalid', { count: invalid })
          : t('app.export.coords.ok'),
        level: invalid ? 'warn' : 'ok',
      },
      {
        label: t('app.export.item.degenerate'),
        detail: degenerate
          ? t('app.export.degenerate.invalid', { count: degenerate })
          : t('app.export.degenerate.ok'),
        level: degenerate ? 'warn' : 'ok',
      },
      {
        label: t('app.export.item.bed'),
        detail: stats.exceeds.length
          ? t('app.export.exceeds', { axes: stats.exceeds.join(', ') })
          : `${activePrinter.name} · ${activePrinter.x}×${activePrinter.y}×${activePrinter.z} mm`,
        level: stats.exceeds.length ? 'warn' : 'ok',
      },
    ];

    const blocked = items.some((item) => item.level === 'block');
    const warned = items.some((item) => item.level === 'warn');
    if (!blocked && !warned) return true;

    return askConfirm({
      title: blocked ? t('app.export.blockedTitle') : t('app.export.checkTitle'),
      subtitle: blocked
        ? t('app.export.blockedSubtitle2')
        : t('app.export.warnSubtitle'),
      items,
    });
  };

  const handleExport3MF = async () => {
    if (!(await confirmExport())) return;
    const blob = export3MFBlob(config, config.printer, triangles);
    const filename = getExportFilename(config, '3mf');
    triggerDownload(blob, filename);
    notify(t('app.toast.export3mf'), `${filename} (${activePrinter.name})`);
  };

  const handleExportSTL = async () => {
    if (!(await confirmExport())) return;
    const blob = exportSTLBlob(config, triangles);
    const filename = getExportFilename(config, 'stl');
    triggerDownload(blob, filename);
    notify(t('app.toast.exportStl'), filename);
  };

  const handleExportSplit = async (format: '3mf' | 'zip') => {
    if (!(await confirmExport())) return;
    try {
      const axis = config.splitAxis;
      const span = axis === 'x' ? stats.baseL : stats.baseW;
      const cached = splitPreviewMetaRef.current;
      const previewMatches =
        cached !== null &&
        cached.triangles === triangles &&
        cached.axis === axis &&
        cached.position === effectiveSplitPosition &&
        cached.height === stats.height &&
        cached.span === span &&
        cached.clearance === config.keyClearance &&
        cached.draftAngle === config.draftAngle;
      let parts: [Triangle[], Triangle[]];
      let layout: SplitLayout;
      if (cached && previewMatches) {
        // L'aperçu a déjà fait le travail Manifold + la mise en page : on les réutilise.
        parts = cached.parts;
        layout = cached.layout;
      } else {
        const result = await splitClosedMesh(triangles, axis, effectiveSplitPosition, stats.height, span, config.keyClearance, config.draftAngle);
        parts = result.parts;
        layout = layoutSplitParts(result.parts, axis);
      }
      if (layout.width > activePrinter.x + 0.01 || layout.length > activePrinter.y + 0.01) {
        const proceed = await askConfirm({
          title: t('app.export.tooLargeTitle'),
          subtitle: t('app.export.tooLargeSubtitle', {
            w: layout.width.toFixed(1),
            l: layout.length.toFixed(1),
            printer: activePrinter.name,
            px: activePrinter.x,
            py: activePrinter.y,
          }),
          items: [
            {
              label: t('app.export.item.layout'),
              detail: `${layout.width.toFixed(1)} × ${layout.length.toFixed(1)} mm`,
              level: 'warn',
            },
            {
              label: t('app.export.item.bed'),
              detail: t('app.export.bedDetail', { x: activePrinter.x, y: activePrinter.y }),
              level: 'warn',
            },
          ],
        });
        if (!proceed) return;
      }
      const blob = format === '3mf'
        ? exportSplit3MFBlob(config, config.printer, parts, axis, layout)
        : await exportSplitStlZip(config, parts);
      const filename = format === '3mf'
        ? getExportFilename(config, '3mf').replace('.3mf', `${t('app.export.splitSuffix')}.3mf`)
        : getExportFilename(config, 'stl').replace('.stl', `${t('app.export.piecesSuffix')}.zip`);
      triggerDownload(blob, filename);
      notify(t('app.toast.exportSplit'), filename);
    } catch (error) { notify(t('app.toast.splitFailed'), error instanceof Error ? error.message : t('app.toast.splitFailedSub')); }
  };

  const splitPanel: SplitPanelState = {
    enabled: config.splitEnabled,
    axis: config.splitAxis,
    position: config.splitPosition,
    effectivePosition: effectiveSplitPosition,
    limit: splitLimit,
    keyClearance: config.keyClearance,
    separated: splitPreviewSeparated,
    loading: splitPreviewLoading,
    error: splitPreviewError,
    notice: splitPreviewNotice,
    hasPreview: splitPreview !== null,
    onToggle: (value) => setConfig((prev) => ({ ...prev, splitEnabled: value })),
    onAxis: (axis) => setConfig((prev) => ({ ...prev, splitAxis: axis, splitPosition: 0 })),
    onPosition: (value) => setConfig((prev) => ({ ...prev, splitPosition: value })),
    onKeyClearance: (value) => setConfig((prev) => ({ ...prev, keyClearance: value })),
    onSeparated: setSplitPreviewSeparated,
    onExport3MF: () => void handleExportSplit('3mf'),
    onExportZip: () => void handleExportSplit('zip'),
  };

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex flex-col bg-cad-bg text-slate-100">
      {/* Barre supérieure */}
      <header className="bg-cad-panel border-b border-cad-border px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 z-30 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-prusa-500 to-amber-600 flex items-center justify-center shadow-lg shadow-prusa-500/25 shrink-0">
            <Box className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap">
              <span>Bac3D Studio</span>
              <button
                type="button"
                id="btn-changelog"
                onClick={() => setShowChangelog(true)}
                title={t('app.header.changelogTitle')}
                className="px-1.5 py-0.5 rounded-md bg-prusa-500/15 hover:bg-prusa-500/25 border border-prusa-500/35 text-xs font-mono font-semibold text-prusa-400 transition-colors cursor-pointer"
              >
                v{APP_VERSION}
              </button>
              <span className="hidden md:inline text-xs font-normal text-slate-400">
                {t('app.header.edition')}
              </span>
            </div>
            <p className="text-[0.75rem] text-slate-400 leading-tight whitespace-nowrap">
              {__OFFLINE_BUILD__
                ? t('app.header.subtitleOffline')
                : t('app.header.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-cad-card border border-cad-border rounded-xl px-2.5 py-1.5">
            <label htmlFor="manufacturer-select" className="sr-only">{t('app.header.manufacturer')}</label>
            <select id="manufacturer-select" value={manufacturer} onChange={(e) => {
              const nextManufacturer = e.target.value; setManufacturer(nextManufacturer);
              const next = [...Object.values(PRINTERS), ...config.customPrinters].find((p) => displayManufacturer(p.manufacturer) === nextManufacturer);
              if (next?.id) handlePrinterChange(next.id);
            }} className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer">
              {manufacturers.map((brand) => <option key={brand} value={brand} className="bg-slate-900">{brand}</option>)}
            </select>
            <label htmlFor="printer-select" className="sr-only">{t('app.header.printerModel')}</label>
            <select id="printer-select" value={config.printer} onChange={(e) => handlePrinterChange(e.target.value)} className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer max-w-36">
              {modelsForManufacturer.map((p) => <option key={p.id} value={p.id} className="bg-slate-900">{p.name} · {p.x}×{p.y}×{p.z}</option>)}
            </select>
            <button type="button" onClick={() => setCustomForm((v) => !v)} title={t('app.header.addPrinter')} className="text-sky-300 text-sm px-1">＋</button>
          </div>

          <div
            role="group"
            aria-label={t('app.header.lang')}
            className="flex items-center rounded-xl border border-cad-border bg-cad-card overflow-hidden shrink-0"
          >
            {(['fr', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => { setLang(code); setConfig((prev) => ({ ...prev, lang: code })); }}
                aria-pressed={lang === code}
                className={`px-2.5 py-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                  lang === code
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              title={t('app.header.actions')}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="w-9 h-9 rounded-xl bg-cad-card hover:bg-slate-800 border border-cad-border text-slate-300 flex items-center justify-center text-base leading-none transition-colors cursor-pointer"
            >
              ⋯
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-60 rounded-xl border border-cad-border bg-cad-panel shadow-2xl p-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={isRound || isSquare}
                  onClick={() => {
                    setMenuOpen(false);
                    handleSwapXY();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  {t('app.header.swap')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setCustomForm((value) => !value);
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="w-3.5 text-center text-sky-300 shrink-0">＋</span>
                  {t('app.header.customPrinter')}
                </button>
                <div className="my-1 h-px bg-cad-border" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    handleResetAll();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-semibold text-amber-300 hover:bg-amber-500/15 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  {t('app.header.reset')}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExport3MF}
              className="px-3.5 py-2 rounded-xl bg-prusa-500 hover:bg-prusa-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-prusa-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{t('app.header.export3mf')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportSTL}
              className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{t('app.header.exportStl')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <div className="flex-1 flex flex-col md:flex-row md:overflow-hidden">
        <InspectorPanel
          config={config}
          stats={stats}
          onApplyPreset={handleApplyPreset}
          onDimensionModeChange={handleDimensionModeChange}
          onShapeChange={handleShapeChange}
          onDimensionChange={handleDimensionChange}
          onNumericParam={handleNumericParam}
          onToggleSpout={handleToggleSpout}
          onToggleStackable={handleToggleStackable}
          split={splitPanel}
        />

        <main className="flex-1 flex flex-col min-w-0 md:overflow-hidden max-md:pb-16">
          {meshError && (
            <div
              role="alert"
              className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rose-500/40 bg-rose-500/10 px-3 sm:px-5 py-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-rose-200">{t('app.mesh.bannerTitle')}</p>
                <p className="text-[0.75rem] text-rose-100/80 break-words">{meshError}</p>
              </div>
              <button
                type="button"
                onClick={handleResetGenerationError}
                className="shrink-0 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-[0.75rem] font-semibold text-rose-100 transition-colors hover:bg-rose-500/25 cursor-pointer"
              >
                {t('app.mesh.bannerReset')}
              </button>
            </div>
          )}
          <Suspense fallback={<div className="flex-1 min-h-[380px] flex items-center justify-center text-slate-400">{t('app.viewport.loading')}</div>}><BinViewport3D
            config={config}
            triangles={viewportTriangles}
            previewParts={splitPreview}
            previewSeparated={splitPreviewSeparated}
            stats={stats}
            cameraResetSignal={cameraResetSignal}
            onToggleXray={() => setConfig((prev) => ({ ...prev, xray: !prev.xray }))}
            onToggleWireframe={() => setConfig((prev) => ({ ...prev, wireframe: !prev.wireframe }))}
            onToggleDimensions={() =>
              setConfig((prev) => ({ ...prev, showDimensions: !prev.showDimensions }))
            }
            onResetCamera={() => setCameraResetSignal((n) => n + 1)}
            onSelectColor={(filamentColor) => setConfig((prev) => ({ ...prev, filamentColor }))}
          /></Suspense>
        </main>
      </div>

      <StatusBar
        printer={config.printer}
        customPrinters={config.customPrinters}
        shape={config.shape}
        stats={stats}
        saveState={saveState}
      />

      <ChangelogModal open={showChangelog} onClose={() => setShowChangelog(false)} />

      <ExportDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        subtitle={pendingConfirm?.subtitle}
        items={pendingConfirm?.items ?? []}
        confirmLabel={pendingConfirm?.confirmLabel ?? t('app.confirm.exportAnyway')}
        onConfirm={() => {
          pendingConfirm?.resolve(true);
          setPendingConfirm(null);
        }}
        onCancel={() => {
          pendingConfirm?.resolve(false);
          setPendingConfirm(null);
        }}
      />

      {customForm && <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4"><div className="w-full max-w-md rounded-2xl border border-cad-border bg-cad-panel p-5 space-y-3"><h2 className="font-semibold text-white">{t('app.custom.title')}</h2><div className="grid grid-cols-2 gap-2">{(['manufacturer','name','x','y','z'] as const).map((key) => <label key={key} className="text-xs text-slate-400">{({manufacturer:t('app.custom.manufacturer'),name:t('app.custom.name'),x:t('app.custom.x'),y:t('app.custom.y'),z:t('app.custom.z')})[key]}<input value={customDraft[key]} onChange={(e) => setCustomDraft((d) => ({...d,[key]:e.target.value}))} className="mt-1 w-full rounded-lg bg-slate-900 border border-cad-border px-2 py-2 text-white" /></label>)}</div><div className="flex justify-end gap-2"><button onClick={() => setCustomForm(false)} className="px-3 py-2 text-slate-300">{t('common.cancel')}</button><button onClick={addCustomPrinter} className="px-3 py-2 rounded-lg bg-sky-600 text-white">{t('common.save')}</button></div></div></div>}

      {/* Notification toast */}
      <div
        className={`fixed bottom-16 right-4 z-50 transition-all duration-200 bg-slate-900 border border-cad-border px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 ${
          toast.visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0 pointer-events-none'
        }`}
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <div>
          <div className="text-xs font-semibold text-white">{toast.title}</div>
          {toast.sub && <div className="text-[0.75rem] font-mono text-slate-400">{toast.sub}</div>}
        </div>
      </div>
    </div>
  );
}
