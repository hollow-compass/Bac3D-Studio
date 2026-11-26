import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Box, CheckCircle2, Download, Monitor, RotateCcw } from 'lucide-react';
const BinViewport3D = lazy(() => import('./components/BinViewport3D').then((m) => ({ default: m.BinViewport3D })));
import { ChangelogModal } from './components/ChangelogModal';
import { InspectorPanel, NumericParamKey } from './components/InspectorPanel';
import { StatsBar } from './components/StatsBar';
import {
  buildZipArchive,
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
  PRESET_META,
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
import { generateReadmeTxt, generateWindowsPortableBat } from './lib/windowsPackager';
import { checkClosedMesh, splitClosedMesh } from './lib/manifoldSplit';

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
}

export default function App() {
  const [config, setConfig] = useState<BacConfig>(loadInitialConfig);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [showChangelog, setShowChangelog] = useState(false);
  const [manufacturer, setManufacturer] = useState(() => getPrinterSpec(loadInitialConfig().printer).manufacturer ?? 'Prusa');
  const [customForm, setCustomForm] = useState(false);
  const [customDraft, setCustomDraft] = useState({ manufacturer: '', name: '', x: '220', y: '220', z: '250' });
  const [splitPreview, setSplitPreview] = useState<[Triangle[], Triangle[]] | null>(null);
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
    const timer = window.setTimeout(() => persistSettingsNow(config), 350);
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

  const notify = (title: string, sub = '') => {
    setToast({ title, sub, visible: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  };

  const triangles = useMemo(
    () => generateBinTriangles(config),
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

  // Le viewport three.js ne reconstruit son maillage qu'à priorité basse : pendant un glissement,
  // les géométries intermédiaires sont fusionnées au lieu d'être toutes construites.
  // Les exports et la découpe utilisent `triangles`, toujours à jour.
  const viewportTriangles = useDeferredValue(triangles);

  const stats = useMemo(
    () => computeMeshStats(config, triangles),
    [
      triangles,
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
      .then((parts) => {
        if (splitJobRef.current.generation !== generation) return;
        // Une demande plus récente attend : on garde l'aperçu précédent (pas de clignotement)
        // et on ne construit pas un maillage déjà périmé.
        if (splitJobRef.current.pending) return;
        const layout = layoutSplitParts(parts, next.axis);
        splitPreviewMetaRef.current = { ...next, parts, layout };
        setSplitPreview(parts);
        setSplitPreviewError('');
      })
      .catch((error: unknown) => {
        if (splitJobRef.current.generation !== generation) return;
        // Seule une erreur fait disparaître l'aperçu.
        splitPreviewMetaRef.current = null;
        setSplitPreview(null);
        setSplitPreviewError(error instanceof Error ? error.message : 'Impossible de calculer cette coupe.');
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
    notify('Imprimante sélectionnée', getPrinterSpec(printer, config.customPrinters).name);
  };

  const activePrinter = getPrinterSpec(config.printer, config.customPrinters);
  useEffect(() => { setManufacturer(activePrinter.manufacturer ?? 'Personnalisé'); }, [activePrinter.manufacturer]);
  const manufacturers = [...new Set([...Object.values(PRINTERS).map((p) => p.manufacturer ?? 'Prusa'), ...config.customPrinters.map((p) => p.manufacturer ?? 'Personnalisé')])];
  const modelsForManufacturer = [...Object.values(PRINTERS).filter((p) => (p.manufacturer ?? 'Prusa') === manufacturer), ...config.customPrinters.filter((p) => (p.manufacturer ?? 'Personnalisé') === manufacturer)];

  const addCustomPrinter = () => {
    const x = Number(customDraft.x), y = Number(customDraft.y), z = Number(customDraft.z);
    if (!customDraft.name.trim() || !customDraft.manufacturer.trim() || ![x, y, z].every((n) => Number.isFinite(n) && n > 0 && n <= 2000)) {
      notify('Dimensions invalides', 'Saisissez fabricant, modèle et volumes XYZ en mm'); return;
    }
    const id = `custom-${Date.now()}`;
    const model = { id, manufacturer: customDraft.manufacturer.trim(), name: customDraft.name.trim(), x, y, z };
    setConfig((prev) => ({ ...prev, customPrinters: [...prev.customPrinters, model], printer: id }));
    setManufacturer(model.manufacturer);
    setCustomForm(false);
    notify('Imprimante personnalisée ajoutée', `${x} × ${y} × ${z} mm`);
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
      notify('Dimensions inversées', `X = ${next.width} mm · Y = ${next.length} mm`);
      return next;
    });
  };

  const handleApplyPreset = (presetKey: PresetKey) => {
    stackBackupRef.current = null;
    setConfig((prev) => ({ ...prev, ...PRESETS[presetKey], activePreset: presetKey }));
    notify('Préréglage appliqué', PRESET_META[presetKey].title);
  };

  const handleResetAll = () => {
    stackBackupRef.current = null;
    setConfig(INITIAL_CONFIG);
    setCameraResetSignal((n) => n + 1);
    notify('Paramètres réinitialisés', 'Configuration Coulure Résine Époxy restaurée');
  };

  const confirmExport = async (): Promise<boolean> => {
    const issues: string[] = [];
    if (stats.exceeds.length) issues.push(`Dépassements XYZ : ${stats.exceeds.join(', ')}`);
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
    if (invalid) issues.push(`${invalid} triangle(s) avec coordonnées non finies`);
    if (degenerate) issues.push(`${degenerate} triangle(s) dégénéré(s)`);
    try {
      const mesh = await checkClosedMesh(triangles);
      if (!mesh.closed) issues.push(`Maillage non fermé : ${mesh.message}`);
    } catch (error) { issues.push(`Contrôle du maillage indisponible : ${error instanceof Error ? error.message : 'erreur WASM'}`); }
    if (!issues.length) return true;
    return window.confirm(`Contrôle avant export — ${issues.length} alerte(s)\n\n${issues.join('\n')}\n\nAnnuler pour corriger, ou OK pour poursuivre l’export.`);
  };

  const handleExport3MF = async () => {
    if (!(await confirmExport())) return;
    const blob = export3MFBlob(config, config.printer, triangles);
    const filename = getExportFilename(config, '3mf');
    triggerDownload(blob, filename);
    notify('Export 3MF réussi', `${filename} (${activePrinter.name})`);
  };

  const handleExportSTL = async () => {
    if (!(await confirmExport())) return;
    const blob = exportSTLBlob(config, triangles);
    const filename = getExportFilename(config, 'stl');
    triggerDownload(blob, filename);
    notify('Export STL réussi', filename);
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
        parts = await splitClosedMesh(triangles, axis, effectiveSplitPosition, stats.height, span, config.keyClearance, config.draftAngle);
        layout = layoutSplitParts(parts, axis);
      }
      if (layout.width > activePrinter.x + 0.01 || layout.length > activePrinter.y + 0.01) {
        const proceed = window.confirm(
          `Mise en page des deux pièces : ${layout.width.toFixed(1)} × ${layout.length.toFixed(1)} mm\n` +
          `Plateau ${activePrinter.name} : ${activePrinter.x} × ${activePrinter.y} mm\n\n` +
          'Les pièces dépassent le plateau. Annuler pour réduire la taille, ou OK pour exporter quand même.',
        );
        if (!proceed) return;
      }
      const blob = format === '3mf'
        ? exportSplit3MFBlob(config, config.printer, parts, axis, layout)
        : await exportSplitStlZip(config, parts);
      const filename = format === '3mf' ? getExportFilename(config, '3mf').replace('.3mf', '_coupe.3mf') : getExportFilename(config, 'stl').replace('.stl', '_pieces.zip');
      triggerDownload(blob, filename);
      notify('Export des deux pièces réussi', filename);
    } catch (error) { notify('Découpe impossible', error instanceof Error ? error.message : 'Vérifiez le maillage et le plan.'); }
  };

  const handleDownloadExePack = async () => {
    if (__OFFLINE_BUILD__) return;
    try {
      const res = await fetch('/Bac3D_Studio_Offline.html', { cache: 'no-store' });
      if (!res.ok) throw new Error('Bundle hors-ligne introuvable');
      const htmlText = await res.text();
      const encoder = new TextEncoder();
      const zipBlob = buildZipArchive([
        { name: 'Bac3D_Studio.html', data: encoder.encode(htmlText) },
        { name: 'Creer_Bac3D_Portable.bat', data: encoder.encode(generateWindowsPortableBat()) },
        { name: 'LISEZMOI.txt', data: encoder.encode(generateReadmeTxt()) },
      ]);
      triggerDownload(zipBlob, `Bac3D_Studio_Portable_Pack_v${APP_VERSION}.zip`);
      notify('Pack .EXE téléchargé', 'Décompressez puis lancez Creer_Bac3D_Portable.bat');
    } catch {
      notify('Erreur de téléchargement', 'Impossible de générer le pack portable');
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-cad-bg text-slate-100">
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
                title="Voir le changelog (historique des versions)"
                className="px-1.5 py-0.5 rounded-md bg-prusa-500/15 hover:bg-prusa-500/25 border border-prusa-500/35 text-xs font-mono font-semibold text-prusa-400 transition-colors cursor-pointer"
              >
                v{APP_VERSION}
              </button>
              <span className="hidden md:inline text-xs font-normal text-slate-400">
                · Édition Résine &amp; Multi-imprimantes
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight whitespace-nowrap">
              {__OFFLINE_BUILD__
                ? 'Générateur paramétrique STL / 3MF · Mode Portable Hors-Ligne'
                : 'Générateur paramétrique STL / 3MF'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-cad-card border border-cad-border rounded-xl px-2.5 py-1.5">
            <label htmlFor="manufacturer-select" className="sr-only">Fabricant</label>
            <select id="manufacturer-select" value={manufacturer} onChange={(e) => {
              const nextManufacturer = e.target.value; setManufacturer(nextManufacturer);
              const next = [...Object.values(PRINTERS), ...config.customPrinters].find((p) => (p.manufacturer ?? 'Prusa') === nextManufacturer);
              if (next?.id) handlePrinterChange(next.id);
            }} className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer">
              {manufacturers.map((brand) => <option key={brand} value={brand} className="bg-slate-900">{brand}</option>)}
            </select>
            <label htmlFor="printer-select" className="sr-only">Modèle d’imprimante</label>
            <select id="printer-select" value={config.printer} onChange={(e) => handlePrinterChange(e.target.value)} className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer max-w-36">
              {modelsForManufacturer.map((p) => <option key={p.id} value={p.id} className="bg-slate-900">{p.name} · {p.x}×{p.y}×{p.z}</option>)}
            </select>
            <button type="button" onClick={() => setCustomForm((v) => !v)} title="Ajouter une imprimante personnalisée" className="text-sky-300 text-sm px-1">＋</button>
          </div>

          <button
            type="button"
            disabled={isRound || isSquare}
            onClick={handleSwapXY}
            title="Inverser Largeur (X) et Longueur (Y)"
            className="px-3 py-2 rounded-xl bg-cad-card hover:bg-slate-800 border border-cad-border text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Pivoter X↔Y</span>
          </button>

          <button
            type="button"
            onClick={handleResetAll}
            title="Remettre tous les paramètres par défaut"
            className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Réinitialiser</span>
          </button>

          {!__OFFLINE_BUILD__ && (
            <button
              type="button"
              onClick={handleDownloadExePack}
              title={`Télécharger le pack Windows pour compiler Bac3D_Studio_v${APP_VERSION}.exe`}
              className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor className="w-3.5 h-3.5 shrink-0" />
              <span>Télécharger .EXE</span>
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExport3MF}
              className="px-3.5 py-2 rounded-xl bg-prusa-500 hover:bg-prusa-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-prusa-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Exporter .3MF</span>
            </button>

            <button
              type="button"
              onClick={handleExportSTL}
              className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Exporter .STL</span>
            </button>
          </div>
        </div>
      </header>

      <section className="px-4 py-2 bg-slate-900/70 border-b border-cad-border flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2 text-slate-200"><input type="checkbox" checked={config.splitEnabled} onChange={(e) => setConfig((p) => ({ ...p, splitEnabled: e.target.checked }))} />Découpe en deux pièces</label>
        {config.splitEnabled && <>
          <label className="text-slate-400">Plan vertical</label>
          <select value={config.splitAxis} onChange={(e) => setConfig((p) => ({ ...p, splitAxis: e.target.value as 'x' | 'y', splitPosition: 0 }))} className="bg-cad-card border border-cad-border rounded px-2 py-1 text-slate-100"><option value="x">Axe X</option><option value="y">Axe Y</option></select>
          <label className="flex items-center gap-2 text-slate-400">Position {effectiveSplitPosition.toFixed(1)} mm<input type="range" min={-splitLimit} max={splitLimit} step="0.5" value={effectiveSplitPosition} onChange={(e) => setConfig((p) => ({ ...p, splitPosition: Number(e.target.value) }))} /></label>
          <label className="flex items-center gap-2 text-slate-400">Jeu des clés<input type="range" min="0.1" max="0.5" step="0.05" value={config.keyClearance} onChange={(e) => setConfig((p) => ({ ...p, keyClearance: Number(e.target.value) }))} /><span className="font-mono text-slate-200">{config.keyClearance.toFixed(2)} mm</span></label>
          <label className="flex items-center gap-2 text-slate-400"><input type="checkbox" checked={splitPreviewSeparated} onChange={(e) => setSplitPreviewSeparated(e.target.checked)} />Pièces séparées</label>
          <span className={splitPreviewError ? 'text-rose-300' : 'text-violet-200'}>{splitPreviewLoading ? 'Calcul de la coupe…' : splitPreviewError || (splitPreview ? 'Aperçu de coupe actif' : '')}</span>
          <button onClick={() => void handleExportSplit('3mf')} className="rounded bg-violet-600 px-2.5 py-1.5 text-white">Exporter coupe 3MF</button>
          <button onClick={() => void handleExportSplit('zip')} className="rounded bg-violet-600/20 border border-violet-500/40 px-2.5 py-1.5 text-violet-200">ZIP des STL</button>
        </>}
      </section>

      {/* Contenu principal */}
      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden">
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
        />

        <main className="flex-1 flex flex-col min-w-0 lg:overflow-hidden">
          <Suspense fallback={<div className="flex-1 min-h-[380px] flex items-center justify-center text-slate-400">Chargement de la vue 3D…</div>}><BinViewport3D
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
          <StatsBar printer={config.printer} customPrinters={config.customPrinters} shape={config.shape} stats={stats} />
        </main>
      </div>

      <ChangelogModal open={showChangelog} onClose={() => setShowChangelog(false)} />

      {customForm && <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4"><div className="w-full max-w-md rounded-2xl border border-cad-border bg-cad-panel p-5 space-y-3"><h2 className="font-semibold text-white">Imprimante personnalisée</h2><div className="grid grid-cols-2 gap-2">{(['manufacturer','name','x','y','z'] as const).map((key) => <label key={key} className="text-xs text-slate-400">{({manufacturer:'Fabricant',name:'Modèle',x:'X (mm)',y:'Y (mm)',z:'Z (mm)'})[key]}<input value={customDraft[key]} onChange={(e) => setCustomDraft((d) => ({...d,[key]:e.target.value}))} className="mt-1 w-full rounded-lg bg-slate-900 border border-cad-border px-2 py-2 text-white" /></label>)}</div><div className="flex justify-end gap-2"><button onClick={() => setCustomForm(false)} className="px-3 py-2 text-slate-300">Annuler</button><button onClick={addCustomPrinter} className="px-3 py-2 rounded-lg bg-sky-600 text-white">Enregistrer</button></div></div></div>}

      {/* Notification toast */}
      <div
        className={`fixed bottom-16 right-4 z-50 transition-all duration-200 bg-slate-900 border border-cad-border px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 ${
          toast.visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0 pointer-events-none'
        }`}
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <div>
          <div className="text-xs font-semibold text-white">{toast.title}</div>
          {toast.sub && <div className="text-[11px] font-mono text-slate-400">{toast.sub}</div>}
        </div>
      </div>
    </div>
  );
}
