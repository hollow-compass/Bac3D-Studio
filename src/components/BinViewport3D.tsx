import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, Grid3X3, Maximize2, RotateCcw } from 'lucide-react';
import {
  BacConfig,
  CameraViewKey,
  FILAMENT_COLORS,
  MeshStats,
  getPrinterSpec,
  Triangle,
} from '../lib/types';
import { filamentTitle, t, type I18nKey } from '../lib/i18n';
import {
  DimAnchor,
  buildBinMeshPair,
  clearGroupResources,
  detectSoftwareWebGL,
  rebuildDimensionsGroup,
  rebuildPrintBedGroup,
} from '../lib/sceneBuilders';

const CAMERA_VIEWS: ReadonlyArray<{ id: CameraViewKey; labelKey: I18nKey }> = [
  { id: 'iso', labelKey: 'ui.viewport.iso' },
  { id: 'top', labelKey: 'ui.viewport.top' },
  { id: 'front', labelKey: 'ui.viewport.front' },
  { id: 'side', labelKey: 'ui.viewport.side' },
];

interface BinViewport3DProps {
  config: BacConfig;
  triangles: Triangle[];
  previewParts: [Triangle[], Triangle[]] | null;
  previewSeparated: boolean;
  stats: MeshStats;
  cameraResetSignal: number;
  onToggleXray: () => void;
  onToggleWireframe: () => void;
  onToggleDimensions: () => void;
  onResetCamera: () => void;
  onSelectColor: (hex: string) => void;
}

const _projVec = new THREE.Vector3();

export function BinViewport3D({
  config,
  triangles,
  previewParts,
  previewSeparated,
  stats,
  cameraResetSignal,
  onToggleXray,
  onToggleWireframe,
  onToggleDimensions,
  onResetCamera,
  onSelectColor,
}: BinViewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  const labelBaseXRef = useRef<HTMLDivElement | null>(null);
  const labelTopXRef = useRef<HTMLDivElement | null>(null);
  const labelBaseYRef = useRef<HTMLDivElement | null>(null);
  const labelHeightZRef = useRef<HTMLDivElement | null>(null);

  const displayRef = useRef({
    filamentColor: config.filamentColor,
    xray: config.xray,
    wireframe: config.wireframe,
  });
  displayRef.current = {
    filamentColor: config.filamentColor,
    xray: config.xray,
    wireframe: config.wireframe,
  };

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    keyLight: THREE.DirectionalLight;
    bedGroup: THREE.Group;
    dimGroup: THREE.Group;
    previewGroup: THREE.Group;
    binMesh: THREE.Mesh | null;
    binEdges: THREE.LineSegments | null;
    /** Tableau de triangles ayant servi à construire binMesh (null si aucun maillage en cache). */
    builtTriangles: Triangle[] | null;
    envRT: THREE.WebGLRenderTarget;
    isSoftwareGl: boolean;
    anchors: Record<string, DimAnchor | null>;
    showDimensions: boolean;
    requestRender: () => void;
    camTransition: {
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    };
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 1, 3500);
    camera.up.set(0, 0, 1);
    camera.position.set(220, -260, 210);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnvironment, 0.04);
    scene.environment = envRT.texture;
    roomEnvironment.dispose();
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 40;
    controls.maxDistance = 1400;
    controls.target.set(0, 0, 20);
    controls.update();

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.55));

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 0.95);
    keyLight.position.set(250, -300, 420);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.left = -220;
      keyLight.shadow.camera.right = 220;
      keyLight.shadow.camera.top = 220;
      keyLight.shadow.camera.bottom = -220;
      keyLight.shadow.camera.near = 50;
      keyLight.shadow.camera.far = 1100;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.04;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.35);
    fillLight.position.set(-280, 220, 180);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfa6831, 0.25);
    rimLight.position.set(0, 320, 140);
    scene.add(rimLight);

    const bedGroup = new THREE.Group();
    scene.add(bedGroup);
    const dimGroup = new THREE.Group();
    scene.add(dimGroup);
    const previewGroup = new THREE.Group();
    previewGroup.visible = false;
    scene.add(previewGroup);

    const camTransition = {
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
    };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickTime = performance.now();

    // Cache des dernières valeurs écrites dans le DOM pour les étiquettes projetées.
    const labelState = new Map<HTMLDivElement, { hidden: boolean; left: string; top: string; text: string }>();

    const updateProjectedLabels = () => {
      const refData = sceneRefs.current;
      if (!refData || !containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;

      const projectLabel = (el: HTMLDivElement | null, key: string) => {
        if (!el) return;
        let state = labelState.get(el);
        if (!state) {
          // Les étiquettes sont rendues avec la classe `hidden` : c'est l'état initial.
          state = { hidden: true, left: '', top: '', text: '' };
          labelState.set(el, state);
        }
        const anchor = refData.anchors[key];
        if (!refData.showDimensions || !anchor) {
          if (!state.hidden) {
            el.classList.add('hidden');
            state.hidden = true;
          }
          return;
        }
        _projVec.copy(anchor.pos).project(camera);
        if (_projVec.z > 1) {
          if (!state.hidden) {
            el.classList.add('hidden');
            state.hidden = true;
          }
          return;
        }
        const left = `${Math.round((_projVec.x * 0.5 + 0.5) * w)}px`;
        const top = `${Math.round((-_projVec.y * 0.5 + 0.5) * h)}px`;
        // N'écrire dans le DOM que lorsque la valeur change réellement.
        if (state.left !== left) {
          el.style.left = left;
          state.left = left;
        }
        if (state.top !== top) {
          el.style.top = top;
          state.top = top;
        }
        if (state.text !== anchor.text) {
          el.textContent = anchor.text;
          state.text = anchor.text;
        }
        if (state.hidden) {
          el.classList.remove('hidden');
          state.hidden = false;
        }
      };

      projectLabel(labelBaseXRef.current, 'baseX');
      projectLabel(labelTopXRef.current, 'topX');
      projectLabel(labelBaseYRef.current, 'baseY');
      projectLabel(labelHeightZRef.current, 'heightZ');
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        // En rendu logiciel (SwiftShader / WebView2 sans GPU), sonder le fence à chaque frame
        // (≈16 ms, via rAF) suffit pour la synchronisation et évite une boucle à 200 Hz.
        const pollStartedAt = performance.now();
        const poll = () => {
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          // Garde-fou : ne jamais bloquer le rendu si le fence ne se signale pas.
          if (state === gl.UNSIGNALED && performance.now() - pollStartedAt < 2000) {
            frameId = window.requestAnimationFrame(poll);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.requestAnimationFrame(poll);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min((now - lastTickTime) / 1000, 0.1);
        lastTickTime = now;

        let keepAnimating = false;
        if (camTransition.active) {
          if (isSoftwareGl) {
            camera.position.copy(camTransition.targetPos);
            controls.target.copy(camTransition.targetLook);
            camTransition.active = false;
          } else {
            const lambda = 9;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, camTransition.targetPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, camTransition.targetPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, camTransition.targetPos.z, lambda, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, camTransition.targetLook.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, camTransition.targetLook.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, camTransition.targetLook.z, lambda, dt);
            if (
              camera.position.distanceTo(camTransition.targetPos) < 0.25 &&
              controls.target.distanceTo(camTransition.targetLook) < 0.25
            ) {
              camera.position.copy(camTransition.targetPos);
              controls.target.copy(camTransition.targetLook);
              camTransition.active = false;
            } else {
              keepAnimating = true;
            }
          }
        }

        if (controls.update() && !isSoftwareGl) {
          keepAnimating = true;
        }

        renderer.render(scene, camera);
        updateProjectedLabels();

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepAnimating) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const handleControlStart = () => {
      camTransition.active = false;
    };
    const handleControlChange = () => requestRender();
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (!w || !h) return;
      const nextDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      if (renderer.getPixelRatio() !== nextDpr) {
        renderer.setPixelRatio(nextDpr);
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let dprMedia: MediaQueryList | null = null;
    const onDprChange = () => {
      watchDpr();
      handleResize();
    };
    const watchDpr = () => {
      if (dprMedia) dprMedia.removeEventListener('change', onDprChange);
      if (typeof window.matchMedia === 'function') {
        dprMedia = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
        dprMedia.addEventListener('change', onDprChange);
      }
    };
    watchDpr();

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      keyLight,
      bedGroup,
      dimGroup,
      previewGroup,
      binMesh: null,
      binEdges: null,
      builtTriangles: null,
      envRT,
      isSoftwareGl,
      anchors: {},
      showDimensions: config.showDimensions,
      requestRender,
      camTransition,
    };

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      if (dprMedia) dprMedia.removeEventListener('change', onDprChange);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      clearGroupResources(bedGroup);
      clearGroupResources(dimGroup);
      clearGroupResources(previewGroup);
      if (sceneRefs.current?.binMesh) {
        sceneRefs.current.binMesh.geometry.dispose();
        (sceneRefs.current.binMesh.material as THREE.Material).dispose();
      }
      if (sceneRefs.current?.binEdges) {
        sceneRefs.current.binEdges.geometry.dispose();
        (sceneRefs.current.binEdges.material as THREE.Material).dispose();
      }
      envRT.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // 1. Plateau Prusa
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    rebuildPrintBedGroup(ctx.bedGroup, ctx.keyLight, config.printer, ctx.isSoftwareGl, config.customPrinters);
    ctx.requestRender();
  }, [config.printer, config.customPrinters]);

  // Un aperçu de découpe affiché remplace visuellement le bac principal.
  const previewActive = Boolean(previewParts);

  // 2. GÉOMÉTRIE du bac : ne dépend que de ce qui change la forme.
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;

    const needsBuild = !ctx.binMesh || !ctx.binEdges || ctx.builtTriangles !== triangles;
    // Rien n'a changé : la visibilité est gérée par l'effet d'affichage.
    if (!needsBuild) return;

    // Pendant un aperçu de découpe, le maillage principal est masqué : sa reconstruction
    // est différée jusqu'à la fermeture de l'aperçu (l'instance en cache est conservée).
    if (previewActive) return;

    if (ctx.binMesh) {
      ctx.scene.remove(ctx.binMesh);
      ctx.binMesh.geometry.dispose();
      (ctx.binMesh.material as THREE.Material).dispose();
      ctx.binMesh = null;
    }
    if (ctx.binEdges) {
      ctx.scene.remove(ctx.binEdges);
      ctx.binEdges.geometry.dispose();
      (ctx.binEdges.material as THREE.Material).dispose();
      ctx.binEdges = null;
    }
    ctx.builtTriangles = null;

    const { binMesh, binEdges } = buildBinMeshPair(triangles, displayRef.current, ctx.isSoftwareGl);
    binMesh.visible = true;
    binEdges.visible = !displayRef.current.wireframe;
    ctx.scene.add(binMesh);
    ctx.scene.add(binEdges);
    ctx.binMesh = binMesh;
    ctx.binEdges = binEdges;
    ctx.builtTriangles = triangles;
    ctx.requestRender();
  }, [triangles, previewActive]);

  // Aperçu de découpe : le maillage Manifold calculé est affiché immédiatement dans la scène.
  // Ne dépend que de la géométrie de l'aperçu (jamais de la couleur / du X-ray / du filaire).
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    clearGroupResources(ctx.previewGroup);
    ctx.previewGroup.visible = previewActive;
    ctx.dimGroup.visible = !previewActive || !previewSeparated;
    if (previewParts) {
      previewParts.forEach((part, index) => {
        const pair = buildBinMeshPair(part, displayRef.current, ctx.isSoftwareGl);
        const side = index === 0 ? 1 : -1;
        const amount = previewSeparated ? 7 : 0;
        const offset = config.splitAxis === 'x' ? new THREE.Vector3(side * amount, 0, 0) : new THREE.Vector3(0, side * amount, 0);
        pair.binMesh.position.copy(offset);
        pair.binEdges.position.copy(offset);
        ctx.previewGroup.add(pair.binMesh, pair.binEdges);
      });
    }
    ctx.requestRender();
  }, [previewParts, previewActive, previewSeparated, config.splitAxis]);

  // 3. Matériau / modes d'affichage en place (zéro recalcul géométrique), bac et aperçu.
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;

    const applyMeshDisplay = (mesh: THREE.Mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.color.set(config.filamentColor);
      const transparentChanged = mat.transparent !== config.xray;
      mat.transparent = config.xray;
      mat.opacity = config.xray ? 0.42 : 1.0;
      mat.wireframe = config.wireframe;
      if (transparentChanged) mat.needsUpdate = true;
    };

    const applyEdgesDisplay = (edges: THREE.LineSegments, allowed: boolean) => {
      (edges.material as THREE.LineBasicMaterial).opacity = config.xray ? 0.35 : 0.48;
      edges.visible = allowed && !config.wireframe;
    };

    if (ctx.binMesh) {
      applyMeshDisplay(ctx.binMesh);
      ctx.binMesh.visible = !previewActive;
    }
    if (ctx.binEdges) {
      // Ne jamais réafficher les arêtes du bac entier par-dessus un aperçu de découpe.
      applyEdgesDisplay(ctx.binEdges, !previewActive);
    }
    for (const child of ctx.previewGroup.children) {
      if ((child as THREE.Mesh).isMesh) {
        applyMeshDisplay(child as THREE.Mesh);
      } else if ((child as THREE.LineSegments).isLineSegments) {
        applyEdgesDisplay(child as THREE.LineSegments, true);
      }
    }
    ctx.requestRender();
  }, [config.filamentColor, config.xray, config.wireframe, previewActive]);

  // 4. Lignes de cotation 3D
  useEffect(() => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    ctx.showDimensions = config.showDimensions;
    ctx.anchors = rebuildDimensionsGroup(ctx.dimGroup, config.showDimensions, config.shape, stats);
    ctx.requestRender();
  }, [config.showDimensions, config.shape, stats]);

  const moveCameraToView = (view: CameraViewKey) => {
    const ctx = sceneRefs.current;
    if (!ctx) return;
    const printer = getPrinterSpec(config.printer, config.customPrinters);
    const maxDim = Math.max(stats.topW, stats.topL, stats.height * 2, printer.x * 0.65);
    const lookZ = Math.max(10, stats.height * 0.45);
    ctx.camTransition.targetLook.set(0, 0, lookZ);

    if (view === 'top') {
      ctx.camTransition.targetPos.set(0, -maxDim * 0.02, maxDim * 1.65);
    } else if (view === 'front') {
      ctx.camTransition.targetPos.set(0, -maxDim * 1.55, lookZ + maxDim * 0.12);
    } else if (view === 'side') {
      ctx.camTransition.targetPos.set(maxDim * 1.55, 0, lookZ + maxDim * 0.12);
    } else {
      ctx.camTransition.targetPos.set(maxDim * 0.95, -maxDim * 1.15, maxDim * 0.85);
    }
    ctx.camTransition.active = true;
    ctx.requestRender();
  };

  useEffect(() => {
    moveCameraToView('iso');
  }, [cameraResetSignal, config.printer]);

  return (
    <div ref={containerRef} className="relative flex-1 w-full h-full min-h-[380px] cad-grid-bg overflow-hidden">
      {/* Barre d'outils flottante */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto bg-cad-panel/95 border border-cad-border p-1.5 rounded-xl shadow-xl">
          <button
            type="button"
            onClick={onToggleXray}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.xray
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
            }`}
          >
            <Eye className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('ui.viewport.xray')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleWireframe}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.wireframe
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5 text-purple-400" />
            <span>{t('ui.viewport.wireframe')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDimensions}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.showDimensions
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('ui.viewport.dimensions')}</span>
          </button>

          <div className="h-5 w-px bg-cad-border mx-0.5 hidden sm:block" />

          <div className="flex items-center gap-0.5 bg-slate-900/80 p-0.5 rounded-lg border border-cad-border">
            {CAMERA_VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                data-cam-view={v.id}
                onClick={() => moveCameraToView(v.id)}
                className="px-2 py-1 rounded-md text-[0.75rem] font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t(v.labelKey)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onResetCamera}
            title={t('ui.viewport.resetTitle')}
            className="px-2 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-prusa-400" />
            <span className="hidden xl:inline">{t('ui.viewport.reset')}</span>
          </button>
        </div>

        {/* Nuancier d'aperçu */}
        <div className="pointer-events-auto bg-cad-panel/95 border border-cad-border px-3 py-1.5 rounded-xl shadow-xl flex items-center gap-2">
          <span className="text-[0.75rem] text-slate-400 hidden sm:inline whitespace-nowrap">{t('ui.viewport.preview')}</span>
          {FILAMENT_COLORS.map((swatch) => {
            const active = config.filamentColor === swatch.hex;
            const title = filamentTitle(swatch.hex, swatch.title);
            return (
              <button
                key={swatch.hex}
                type="button"
                title={title}
                aria-label={title}
                onClick={() => onSelectColor(swatch.hex)}
                style={{ backgroundColor: swatch.hex }}
                className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                  active ? 'ring-2 ring-white scale-110 opacity-100' : 'opacity-75 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Conteneur WebGL isolé */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-cad-bg/95 p-6">
          <div className="max-w-sm rounded-xl border border-cad-border bg-cad-panel p-5 text-center space-y-2">
            <p className="text-sm font-semibold text-white">{t('ui.viewport.webglTitle')}</p>
            <p className="text-xs text-slate-400">
              {t('ui.viewport.webglBody')}
            </p>
          </div>
        </div>
      )}

      {/* Étiquettes de cotation projetées */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
        <div
          ref={labelBaseXRef}
          className="hidden absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-slate-900/92 border border-sky-500/50 text-sky-300 font-mono tabular-nums text-[0.75rem] font-semibold shadow"
        />
        <div
          ref={labelTopXRef}
          className="hidden absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-slate-900/95 border border-prusa-500/70 text-prusa-400 font-mono tabular-nums text-[0.75rem] font-semibold shadow"
        />
        <div
          ref={labelBaseYRef}
          className="hidden absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-slate-900/92 border border-sky-500/50 text-sky-300 font-mono tabular-nums text-[0.75rem] font-semibold shadow"
        />
        <div
          ref={labelHeightZRef}
          className="hidden absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-slate-900/92 border border-emerald-500/60 text-emerald-300 font-mono tabular-nums text-[0.75rem] font-semibold shadow"
        />
      </div>
    </div>
  );
}
