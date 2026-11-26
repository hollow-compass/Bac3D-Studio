import {
  BacConfig,
  BacParams,
  DimensionMode,
  MeshStats,
  PARAM_LIMITS,
  getPrinterSpec,
  Triangle,
  Vec3,
  clamp,
} from './types';

export interface ResolvedBinGeometry {
  isRound: boolean;
  dimensionMode: DimensionMode;
  W: number;
  L: number;
  H: number;
  innerW: number;
  innerL: number;
  innerH: number;
  w: number;
  b: number;
  zFloor: number;
  c: number;
  filletR: number;
  draftDeg: number;
  draftRad: number;
  tanDraft: number;
  lipW: number;
  lipH: number;
  hasLip: boolean;
  baseRadius: number;
  useSharpCorners: boolean;
  cols: number;
  rows: number;
  dividerHeightPct: number;
  hasSpout: boolean;
  spoutDepth: number;
  spoutStartZ: number;
  spoutHalfAngle: number;
  stackable: boolean;
  stackInset: number;
  stackH: number;
  stackRampH: number;
  fillLevelPct: number;
}

/**
 * Génère un anneau fermé de points 2D ordonnés dans le sens anti-horaire (CCW)
 * pour un rectangle arrondi (ou cercle si round) centré en (0, 0).
 */
export function createRoundedLoop(
  halfX: number,
  halfY: number,
  radius: number,
  isRound: boolean,
  segsPerCorner = 32,
  forceRoundedTopology = false,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const hx = Math.max(0.2, halfX);
  const hy = Math.max(0.2, halfY);

  if (isRound) {
    const total = segsPerCorner * 4;
    for (let i = 0; i < total; i++) {
      const theta = ((i + 0.5) / total) * Math.PI * 2;
      pts.push([hx * Math.cos(theta), hy * Math.sin(theta)]);
    }
    return pts;
  }

  const maxR = Math.max(0.02, Math.min(hx - 0.05, hy - 0.05));
  if (!forceRoundedTopology && radius <= 0.02) {
    return [
      [hx, hy],
      [-hx, hy],
      [-hx, -hy],
      [hx, -hy],
    ];
  }

  const r = clamp(radius, Math.min(0.05, maxR), maxR);
  const centers: Array<[number, number, number]> = [
    [hx - r, hy - r, 0],
    [-hx + r, hy - r, Math.PI * 0.5],
    [-hx + r, -hy + r, Math.PI],
    [hx - r, -hy + r, Math.PI * 1.5],
  ];

  for (let q = 0; q < 4; q++) {
    const [cx, cy, startAngle] = centers[q];
    for (let k = 0; k < segsPerCorner; k++) {
      const angle = startAngle + ((k + 0.5) / segsPerCorner) * (Math.PI * 0.5);
      pts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
    }
  }
  return pts;
}

export function resolveBinGeometry(cfg: BacParams): ResolvedBinGeometry {
  const isRound = cfg.shape === 'round';
  const dimensionMode: DimensionMode = cfg.dimensionMode === 'inner' ? 'inner' : 'outer';
  const rawW = clamp(Number.isFinite(cfg.width) ? cfg.width : 160, PARAM_LIMITS.width.min, PARAM_LIMITS.width.max);
  const rawL = isRound
    ? rawW
    : clamp(Number.isFinite(cfg.length) ? cfg.length : 110, PARAM_LIMITS.length.min, PARAM_LIMITS.length.max);
  const rawH = clamp(Number.isFinite(cfg.height) ? cfg.height : 22, PARAM_LIMITS.height.min, PARAM_LIMITS.height.max);

  const wReq = clamp(
    Number.isFinite(cfg.wallThickness) ? cfg.wallThickness : 2.2,
    PARAM_LIMITS.wallThickness.min,
    PARAM_LIMITS.wallThickness.max,
  );
  const bReq = clamp(
    Number.isFinite(cfg.bottomThickness) ? cfg.bottomThickness : 2.2,
    PARAM_LIMITS.bottomThickness.min,
    PARAM_LIMITS.bottomThickness.max,
  );

  const draftDegRaw = clamp(
    Number.isFinite(cfg.draftAngle) ? cfg.draftAngle : 0,
    PARAM_LIMITS.draftAngle.min,
    PARAM_LIMITS.draftAngle.max,
  );
  const lipWRaw = clamp(Number.isFinite(cfg.lipWidth) ? cfg.lipWidth : 0, PARAM_LIMITS.lipWidth.min, PARAM_LIMITS.lipWidth.max);
  const wantStack = Boolean(cfg.stackable) && draftDegRaw <= 0.05 && lipWRaw <= 0.05;

  let W = dimensionMode === 'inner' ? rawW + 2 * wReq : rawW;
  let L = dimensionMode === 'inner' ? rawL + 2 * wReq : rawL;
  const preliminaryStackInset = wReq + 0.35;
  const preliminaryStackH = Math.min(3.0, Math.max(1.8, bReq));
  const preliminaryFloor = wantStack
    ? Math.max(bReq, preliminaryStackH + preliminaryStackInset)
    : bReq;
  let H = dimensionMode === 'inner' ? rawH + preliminaryFloor : rawH;

  const w = clamp(wReq, PARAM_LIMITS.wallThickness.min, Math.min(PARAM_LIMITS.wallThickness.max, Math.min(W, L) * 0.35));
  const b = clamp(bReq, PARAM_LIMITS.bottomThickness.min, Math.min(PARAM_LIMITS.bottomThickness.max, H - 0.8));

  const candidateStackInset = w + 0.35;
  const candidateStackH = Math.min(3.0, Math.max(1.8, b));
  const candidateStackRampH = candidateStackInset; // vrai 45° sans supports (tan 45° = 1)
  const candidateFloor = Math.max(b, candidateStackH + candidateStackRampH);

  const stackable =
    wantStack &&
    W >= 2 * (w + 2.5) &&
    L >= 2 * (w + 2.5) &&
    H >= candidateFloor + 2.5;
  const stackInset = stackable ? candidateStackInset : 0;
  const stackH = stackable ? candidateStackH : 0;
  const stackRampH = stackable ? candidateStackRampH : 0;
  const zFloor = stackable ? candidateFloor : b;
  if (dimensionMode === 'inner') {
    H = rawH + zFloor;
    W = rawW + 2 * w;
    L = isRound ? W : rawL + 2 * w;
  }

  const draftDeg = stackable ? 0 : draftDegRaw;
  const draftRad = (draftDeg * Math.PI) / 180;
  const tanDraft = Math.tan(draftRad);

  const c = clamp(
    Number.isFinite(cfg.bottomChamfer) ? cfg.bottomChamfer : 0.8,
    PARAM_LIMITS.bottomChamfer.min,
    Math.min(
      PARAM_LIMITS.bottomChamfer.max,
      zFloor - 0.1,
      w - 0.1,
      W * 0.25,
      L * 0.25,
      stackable ? 0.6 : 3.0,
    ),
  );

  const lipW = stackable ? 0 : lipWRaw;
  const lipH = clamp(
    Number.isFinite(cfg.lipHeight) ? cfg.lipHeight : 2.2,
    PARAM_LIMITS.lipHeight.min,
    Math.min(PARAM_LIMITS.lipHeight.max, Math.max(1.5, H - zFloor - 0.4)),
  );
  const hasLip = !stackable && lipW > 0.05 && H - lipH > c + 0.2;

  const rawRadius = clamp(
    Number.isFinite(cfg.cornerRadius) ? cfg.cornerRadius : 0,
    PARAM_LIMITS.cornerRadius.min,
    PARAM_LIMITS.cornerRadius.max,
  );
  const baseRadius = isRound
    ? W * 0.5
    : dimensionMode === 'inner' && rawRadius > 0.02
      ? rawRadius + w
      : rawRadius;
  const useSharpCorners = !isRound && baseRadius <= 0.02;

  const innerMinHalfAtFloor = Math.min(W * 0.5 + zFloor * tanDraft - w, L * 0.5 + zFloor * tanDraft - w);
  const maxFilletZ = (H - zFloor - 0.6) / Math.max(0.2, 1 - Math.sin(draftRad));
  const maxFilletXY = (innerMinHalfAtFloor - 0.6) / Math.max(0.2, Math.tan((Math.PI * 0.5 - draftRad) * 0.5));
  const filletR = clamp(
    Number.isFinite(cfg.innerFillet) ? cfg.innerFillet : 0,
    PARAM_LIMITS.innerFillet.min,
    Math.max(0, Math.min(PARAM_LIMITS.innerFillet.max, maxFilletZ, maxFilletXY)),
  );

  const cols = isRound ? 1 : clamp(Math.round(cfg.cols || 1), PARAM_LIMITS.cols.min, PARAM_LIMITS.cols.max);
  const rows = isRound ? 1 : clamp(Math.round(cfg.rows || 1), PARAM_LIMITS.rows.min, PARAM_LIMITS.rows.max);
  const dividerHeightPct = clamp(
    Math.round(Number.isFinite(cfg.dividerHeightPct) ? cfg.dividerHeightPct : 100),
    PARAM_LIMITS.dividerHeightPct.min,
    PARAM_LIMITS.dividerHeightPct.max,
  );

  const hasSpout = isRound && !stackable && Boolean(cfg.hasSpout) && H - zFloor >= 8;
  const spoutDepth = hasSpout ? clamp(W * 0.14, 7, 16) : 0;
  const spoutStartZ = hasSpout ? Math.max(zFloor + 1.0, H * 0.52) : H;
  const spoutHalfAngle = 0.42;

  const fillLevelPct = clamp(
    Math.round(Number.isFinite(cfg.fillLevelPct) ? cfg.fillLevelPct : 100),
    PARAM_LIMITS.fillLevelPct.min,
    PARAM_LIMITS.fillLevelPct.max,
  );

  const innerW = Math.max(0.5, W - 2 * w);
  const innerL = Math.max(0.5, L - 2 * w);
  const innerH = Math.max(0.5, H - zFloor);

  return {
    isRound,
    dimensionMode,
    W,
    L,
    H,
    innerW,
    innerL,
    innerH,
    w,
    b,
    zFloor,
    c,
    filletR,
    draftDeg,
    draftRad,
    tanDraft,
    lipW,
    lipH,
    hasLip,
    baseRadius,
    useSharpCorners,
    cols,
    rows,
    dividerHeightPct,
    hasSpout,
    spoutDepth,
    spoutStartZ,
    spoutHalfAngle,
    stackable,
    stackInset,
    stackH,
    stackRampH,
    fillLevelPct,
  };
}

function spoutVerticalFactor(z: number, g: ResolvedBinGeometry): number {
  if (!g.hasSpout || z <= g.spoutStartZ) return 0;
  const t = clamp((z - g.spoutStartZ) / Math.max(1, g.H - g.spoutStartZ), 0, 1);
  return t * t * (3 - 2 * t);
}

function roundedRectSpanAt(u: number, hx: number, hy: number, r: number): number {
  if (hx <= 0 || hy <= 0 || u >= hx) return 0;
  const safeR = clamp(r, 0, Math.min(hx, hy));
  const flatX = Math.max(0, hx - safeR);
  if (u <= flatX) return hy;
  const dx = u - flatX;
  if (dx >= safeR) return 0;
  return (hy - safeR) + Math.sqrt(Math.max(0, safeR * safeR - dx * dx));
}

function roundedRectArea(hx: number, hy: number, r: number, isRound: boolean): number {
  if (hx <= 0 || hy <= 0) return 0;
  if (isRound) return Math.PI * hx * hy;
  const safeR = clamp(r, 0, Math.min(hx, hy));
  return 4 * hx * hy - (4 - Math.PI) * safeR * safeR;
}

function pushQuad(tris: Triangle[], a: Vec3, b: Vec3, c: Vec3, d: Vec3, outward = true): void {
  if (outward) {
    tris.push([a, b, c], [a, c, d]);
  } else {
    tris.push([a, c, b], [a, d, c]);
  }
}

/**
 * Construit le maillage 3D complet et étanche (manifold) du bac + congé intérieur + bec verseur + empilage + cloisons.
 */
export function generateBinTriangles(cfg: BacParams): Triangle[] {
  const tris: Triangle[] = [];
  const g = resolveBinGeometry(cfg);
  const {
    isRound,
    W,
    L,
    H,
    w,
    zFloor,
    c,
    filletR,
    draftRad,
    tanDraft,
    lipW,
    lipH,
    hasLip,
    baseRadius,
    useSharpCorners,
    cols,
    rows,
    dividerHeightPct,
    hasSpout,
    spoutDepth,
    spoutStartZ,
    spoutHalfAngle,
    stackable,
    stackInset,
    stackH,
    stackRampH,
  } = g;

  const halfX0 = W * 0.5;
  const halfY0 = L * 0.5;
  const segs = 32;
  const forceRounded = !useSharpCorners;

  const makeRing = (z: number, radialOffset: number, allowSpout = true): Vec3[] => {
    const hx = Math.max(0.4, halfX0 + radialOffset);
    const hy = Math.max(0.4, halfY0 + radialOffset);
    const r = isRound ? hx : useSharpCorners ? 0 : Math.max(0.05, baseRadius + radialOffset);
    const loop2D = createRoundedLoop(hx, hy, r, isRound, segs, forceRounded);

    if (isRound && hasSpout && allowSpout) {
      const vFac = spoutVerticalFactor(z, g);
      if (vFac > 0.0001) {
        const total = loop2D.length;
        const pts: Vec3[] = [];
        for (let i = 0; i < total; i++) {
          const theta = ((i + 0.5) / total) * Math.PI * 2;
          const d = Math.atan2(Math.sin(theta), Math.cos(theta));
          let rad = hx;
          if (Math.abs(d) < spoutHalfAngle) {
            const u = Math.cos((d / spoutHalfAngle) * (Math.PI * 0.5));
            rad += spoutDepth * vFac * u * u;
          }
          pts.push([rad * Math.cos(theta), rad * Math.sin(theta), z]);
        }
        return pts;
      }
    }

    return loop2D.map(([x, y]) => [x, y, z]);
  };

  const rings: Vec3[][] = [];

  // 1. Paroi extérieure : empilable (épaulement 45° sans supports) OU standard avec chanfrein
  if (stackable) {
    if (c > 0.02) {
      rings.push(makeRing(0, -stackInset - c, false));
      rings.push(makeRing(c, -stackInset, false));
    } else {
      rings.push(makeRing(0, -stackInset, false));
    }
    rings.push(makeRing(stackH, -stackInset, false));
    rings.push(makeRing(stackH + stackRampH, 0, false));
  } else if (c > 0.02) {
    rings.push(makeRing(0, -c, false));
    rings.push(makeRing(c, c * tanDraft, false));
  } else {
    rings.push(makeRing(0, 0, false));
  }

  // Anneaux intermédiaires extérieurs pour lisser le bec verseur
  const outerTopWallZ = hasLip ? H - lipH : H;
  if (hasSpout && outerTopWallZ > spoutStartZ + 0.5) {
    const spoutSteps = 5;
    for (let s = 0; s < spoutSteps; s++) {
      const zSp = spoutStartZ + ((outerTopWallZ - spoutStartZ) * s) / spoutSteps;
      if (zSp > c + 0.15) {
        rings.push(makeRing(zSp, zSp * tanDraft, true));
      }
    }
  }

  // 2. Rebord supérieur + passage vers la paroi intérieure
  if (hasLip) {
    const zUnderLip = H - lipH;
    const flareUnder = zUnderLip * tanDraft;
    const flareTop = H * tanDraft;
    rings.push(makeRing(zUnderLip, flareUnder, true));
    rings.push(makeRing(zUnderLip, flareUnder + lipW, true));
    rings.push(makeRing(H, flareTop + lipW, true));
    rings.push(makeRing(H, flareTop - w, true));
  } else {
    const flareTop = H * tanDraft;
    rings.push(makeRing(H, flareTop, true));
    rings.push(makeRing(H, flareTop - w, true));
  }

  // Anneaux intermédiaires intérieurs pour lisser le bec verseur en descendant
  const filletTopZ = filletR > 0.05 ? zFloor + filletR * (1 - Math.sin(draftRad)) : zFloor;
  if (hasSpout && H > spoutStartZ + 0.5) {
    const spoutSteps = 5;
    for (let s = spoutSteps - 1; s >= 0; s--) {
      const zSp = spoutStartZ + ((H - spoutStartZ) * s) / spoutSteps;
      if (zSp > filletTopZ + 0.2 && zSp < H - 0.15) {
        rings.push(makeRing(zSp, zSp * tanDraft - w, true));
      }
    }
  }

  // 3. Congé intérieur au fond (arc tangent G1 exact) ou angle vif
  if (filletR > 0.05) {
    const zC = zFloor + filletR;
    const rC = zC * tanDraft - w - filletR / Math.cos(draftRad);
    const filletSteps = 8;
    for (let s = 0; s <= filletSteps; s++) {
      const t = s / filletSteps;
      const phi = -draftRad - t * (Math.PI * 0.5 - draftRad);
      const zRing = zC + filletR * Math.sin(phi);
      const offRing = rC + filletR * Math.cos(phi);
      rings.push(makeRing(zRing, offRing, false));
    }
  } else {
    rings.push(makeRing(zFloor, zFloor * tanDraft - w, false));
  }

  const N = rings[0].length;

  // Fermeture fond extérieur (Z = 0)
  const centerBottomOut: Vec3 = [0, 0, 0];
  const firstRing = rings[0];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    tris.push([centerBottomOut, firstRing[j], firstRing[i]]);
  }

  // Enveloppe complète entre anneaux consécutifs
  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const rA = rings[rIdx];
    const rB = rings[rIdx + 1];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      pushQuad(tris, rA[i], rA[j], rB[j], rB[i], true);
    }
  }

  // Fermeture fond intérieur (Z = zFloor)
  const centerBottomIn: Vec3 = [0, 0, zFloor];
  const lastRing = rings[rings.length - 1];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    tris.push([centerBottomIn, lastRing[i], lastRing[j]]);
  }

  // 4. Cloisons internes (avec hauteur réglable et découpe exacte sur les coins arrondis)
  if (!isRound && (cols > 1 || rows > 1)) {
    const divThickBase = clamp(w * 0.85, 1.0, 4.0);
    const z0 = Math.max(0.2, zFloor - 0.08);
    const divSpanZ = Math.max(1.5, (H - zFloor) * (dividerHeightPct / 100));
    const z1 = Math.min(H, zFloor + divSpanZ);
    const halfThickBot = divThickBase * 0.5;
    const halfThickTop = Math.max(0.45, halfThickBot - (z1 - z0) * tanDraft * 0.5);

    const innerOffBot = z0 * tanDraft - w;
    const innerOffTop = z1 * tanDraft - w;
    const outerOffBot = z0 * tanDraft;
    const outerOffTop = z1 * tanDraft;

    const hxInBot = Math.max(0.6, halfX0 + innerOffBot);
    const hyInBot = Math.max(0.6, halfY0 + innerOffBot);
    const hxInTop = Math.max(0.6, halfX0 + innerOffTop);
    const hyInTop = Math.max(0.6, halfY0 + innerOffTop);

    const hxOutBot = Math.max(1.0, halfX0 + outerOffBot);
    const hyOutBot = Math.max(1.0, halfY0 + outerOffBot);
    const hxOutTop = Math.max(1.0, halfX0 + outerOffTop);
    const hyOutTop = Math.max(1.0, halfY0 + outerOffTop);

    const rInBot = useSharpCorners ? 0 : Math.max(0.05, baseRadius + innerOffBot);
    const rInTop = useSharpCorners ? 0 : Math.max(0.05, baseRadius + innerOffTop);
    const rOutBot = useSharpCorners ? 0 : Math.max(0.05, baseRadius + outerOffBot);
    const rOutTop = useSharpCorners ? 0 : Math.max(0.05, baseRadius + outerOffTop);

    const computeDividerHalfSpan = (
      coord: number,
      halfThick: number,
      inPrimary: number,
      inSecondary: number,
      rIn: number,
      outPrimary: number,
      outSecondary: number,
      rOut: number,
    ): number => {
      const uEdge = Math.abs(coord) + halfThick;
      if (uEdge >= inPrimary - 0.05) return 0;
      const innerSpan = roundedRectSpanAt(uEdge, inPrimary, inSecondary, rIn);
      const outerSpan = roundedRectSpanAt(uEdge, outPrimary, outSecondary, rOut);
      const safeMax = Math.max(0, outerSpan - Math.min(0.35, w * 0.35));
      return Math.min(innerSpan + 0.12, safeMax);
    };

    const addTaperedBox = (
      cx: number,
      cy: number,
      hxBot: number,
      hyBot: number,
      hxTop: number,
      hyTop: number,
    ) => {
      if (hxBot <= 0.1 || hyBot <= 0.1 || hxTop <= 0.1 || hyTop <= 0.1) return;
      const b0: Vec3 = [cx - hxBot, cy - hyBot, z0];
      const b1: Vec3 = [cx + hxBot, cy - hyBot, z0];
      const b2: Vec3 = [cx + hxBot, cy + hyBot, z0];
      const b3: Vec3 = [cx - hxBot, cy + hyBot, z0];

      const t0: Vec3 = [cx - hxTop, cy - hyTop, z1];
      const t1: Vec3 = [cx + hxTop, cy - hyTop, z1];
      const t2: Vec3 = [cx + hxTop, cy + hyTop, z1];
      const t3: Vec3 = [cx - hxTop, cy + hyTop, z1];

      pushQuad(tris, b0, b3, b2, b1, true);
      pushQuad(tris, t0, t1, t2, t3, true);
      pushQuad(tris, b0, b1, t1, t0, true);
      pushQuad(tris, b1, b2, t2, t1, true);
      pushQuad(tris, b2, b3, t3, t2, true);
      pushQuad(tris, b3, b0, t0, t3, true);
    };

    if (cols > 1) {
      const innerW = W - 2 * w;
      const stepX = innerW / cols;
      for (let cIdx = 1; cIdx < cols; cIdx++) {
        const cx = -innerW * 0.5 + cIdx * stepX;
        const spanYBot = computeDividerHalfSpan(cx, halfThickBot, hxInBot, hyInBot, rInBot, hxOutBot, hyOutBot, rOutBot);
        const spanYTop = computeDividerHalfSpan(cx, halfThickTop, hxInTop, hyInTop, rInTop, hxOutTop, hyOutTop, rOutTop);
        addTaperedBox(cx, 0, halfThickBot, spanYBot, halfThickTop, spanYTop);
      }
    }

    if (rows > 1) {
      const innerL = L - 2 * w;
      const stepY = innerL / rows;
      for (let rIdx = 1; rIdx < rows; rIdx++) {
        const cy = -innerL * 0.5 + rIdx * stepY;
        const spanXBot = computeDividerHalfSpan(cy, halfThickBot, hyInBot, hxInBot, rInBot, hyOutBot, hxOutBot, rOutBot);
        const spanXTop = computeDividerHalfSpan(cy, halfThickTop, hyInTop, hxInTop, rInTop, hyOutTop, hxOutTop, rOutTop);
        addTaperedBox(0, cy, spanXBot, halfThickBot, spanXTop, halfThickTop);
      }
    }
  }

  return tris;
}

/**
 * Estime la capacité utile intérieure par intégration adaptative des sections horizontales,
 * en tenant compte de la dépouille, du congé intérieur au fond, du bec verseur et des cloisons.
 */
export function computeInternalCapacityMl(g: ResolvedBinGeometry, fillPct = 100): number {
  const pct = clamp(fillPct, 0, 100) / 100;
  const cavityH = g.H - g.zFloor;
  if (cavityH <= 0.1 || pct <= 0) return 0;

  const zFill = g.zFloor + cavityH * pct;
  const halfX0 = g.W * 0.5;
  const halfY0 = g.L * 0.5;
  const filletTopZ = g.filletR > 0.05 ? g.zFloor + g.filletR * (1 - Math.sin(g.draftRad)) : g.zFloor;
  const zC = g.zFloor + g.filletR;
  const rC = g.filletR > 0.05 ? zC * g.tanDraft - g.w - g.filletR / Math.cos(g.draftRad) : 0;

  const divThickBase = clamp(g.w * 0.85, 1.0, 4.0);
  const divSpanZ = Math.max(1.5, cavityH * (g.dividerHeightPct / 100));
  const divTopZ = Math.min(g.H, g.zFloor + divSpanZ);
  const divHalfBot = divThickBase * 0.5;
  const divHalfTop = Math.max(0.45, divHalfBot - (divTopZ - g.zFloor) * g.tanDraft * 0.5);

  const areaAtZ = (z: number): number => {
    let innerOff: number;
    if (g.filletR > 0.05 && z < filletTopZ) {
      const sinPhi = clamp((z - zC) / g.filletR, -1, 0);
      const cosPhi = Math.sqrt(Math.max(0, 1 - sinPhi * sinPhi));
      innerOff = rC + g.filletR * cosPhi;
    } else {
      innerOff = z * g.tanDraft - g.w;
    }

    const hx = Math.max(0, halfX0 + innerOff);
    const hy = Math.max(0, halfY0 + innerOff);
    const r = g.isRound ? hx : g.useSharpCorners ? 0 : Math.max(0, g.baseRadius + innerOff);
    let area = roundedRectArea(hx, hy, r, g.isRound);

    if (g.isRound && g.hasSpout) {
      const vFac = spoutVerticalFactor(z, g);
      if (vFac > 0.0001) {
        const d = g.spoutDepth * vFac;
        area += g.spoutHalfAngle * (hx * d + 0.375 * d * d);
      }
    }

    if (!g.isRound && (g.cols > 1 || g.rows > 1) && z <= divTopZ) {
      const tDiv = clamp((z - g.zFloor) / Math.max(0.1, divTopZ - g.zFloor), 0, 1);
      const ht = divHalfBot + (divHalfTop - divHalfBot) * tDiv;
      let divArea = 0;

      const colCoords: number[] = [];
      if (g.cols > 1) {
        const innerW = g.W - 2 * g.w;
        const stepX = innerW / g.cols;
        for (let cIdx = 1; cIdx < g.cols; cIdx++) {
          const cx = -innerW * 0.5 + cIdx * stepX;
          const spanY = roundedRectSpanAt(Math.abs(cx), hx, hy, r);
          if (spanY > 0) {
            colCoords.push(cx);
            divArea += 2 * ht * (2 * spanY);
          }
        }
      }
      const rowCoords: number[] = [];
      if (g.rows > 1) {
        const innerL = g.L - 2 * g.w;
        const stepY = innerL / g.rows;
        for (let rIdx = 1; rIdx < g.rows; rIdx++) {
          const cy = -innerL * 0.5 + rIdx * stepY;
          const spanX = roundedRectSpanAt(Math.abs(cy), hy, hx, r);
          if (spanX > 0) {
            rowCoords.push(cy);
            divArea += 2 * ht * (2 * spanX);
          }
        }
      }
      if (colCoords.length > 0 && rowCoords.length > 0) {
        for (let i = 0; i < colCoords.length; i++) {
          const maxYAtCx = roundedRectSpanAt(Math.abs(colCoords[i]), hx, hy, r);
          for (let j = 0; j < rowCoords.length; j++) {
            if (Math.abs(rowCoords[j]) < maxYAtCx) {
              divArea -= (2 * ht) * (2 * ht);
            }
          }
        }
      }
      area = Math.max(0, area - Math.max(0, divArea));
    }

    return area;
  };

  const integrateAdaptive = (
    a: number,
    b: number,
    fa: number,
    fm: number,
    fb: number,
    whole: number,
    tolerance: number,
    depth: number,
  ): number => {
    const mid = (a + b) * 0.5;
    const leftMid = (a + mid) * 0.5;
    const rightMid = (mid + b) * 0.5;
    const fLeftMid = areaAtZ(leftMid);
    const fRightMid = areaAtZ(rightMid);
    const left = ((mid - a) / 6) * (fa + 4 * fLeftMid + fm);
    const right = ((b - mid) / 6) * (fm + 4 * fRightMid + fb);
    const refined = left + right;
    if (depth <= 0 || Math.abs(refined - whole) <= 15 * tolerance) {
      return refined + (refined - whole) / 15;
    }
    return (
      integrateAdaptive(a, mid, fa, fLeftMid, fm, left, tolerance * 0.5, depth - 1) +
      integrateAdaptive(mid, b, fm, fRightMid, fb, right, tolerance * 0.5, depth - 1)
    );
  };

  const breakpoints = [g.zFloor, filletTopZ, g.spoutStartZ, divTopZ, zFill]
    .filter((z) => z >= g.zFloor && z <= zFill)
    .sort((a, b) => a - b)
    .filter((z, index, all) => index === 0 || z - all[index - 1] > 1e-8);
  let volMm3 = 0;
  for (let i = 0; i < breakpoints.length - 1; i++) {
    const a = breakpoints[i];
    const b = breakpoints[i + 1];
    const mid = (a + b) * 0.5;
    const fa = areaAtZ(a);
    const fm = areaAtZ(mid);
    const fb = areaAtZ(b);
    const whole = ((b - a) / 6) * (fa + 4 * fm + fb);
    volMm3 += integrateAdaptive(a, b, fa, fm, fb, whole, 1, 12);
  }

  return Math.max(0, volMm3 / 1000);
}

export function computeMeshVolumeCm3(tris: Triangle[]): number {
  let volMm3 = 0;
  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const crossX = b[1] * c[2] - b[2] * c[1];
    const crossY = b[2] * c[0] - b[0] * c[2];
    const crossZ = b[0] * c[1] - b[1] * c[0];
    volMm3 += a[0] * crossX + a[1] * crossY + a[2] * crossZ;
  }
  return Math.abs(volMm3) / 6000;
}

export function computeMeshStats(cfg: BacConfig, tris: Triangle[]): MeshStats {
  const g = resolveBinGeometry(cfg);
  const baseW = g.W;
  const baseL = g.L;
  const height = g.H;

  const topExtra = 2 * height * g.tanDraft + (g.hasLip ? 2 * g.lipW : 0);
  const topSpanBase = baseW + topExtra;
  const topMinX = -topSpanBase * 0.5;
  const topMaxX = topSpanBase * 0.5 + g.spoutDepth;
  const topW = topMaxX - topMinX;
  const topL = baseL + topExtra;

  const printer = getPrinterSpec(cfg.printer, cfg.customPrinters);
  const exceeds: string[] = [];
  if (topW > printer.x + 0.01) exceeds.push(`X (${topW.toFixed(1)} > ${printer.x} mm)`);
  if (topL > printer.y + 0.01) exceeds.push(`Y (${topL.toFixed(1)} > ${printer.y} mm)`);
  if (height > printer.z + 0.01) exceeds.push(`Z (${height.toFixed(1)} > ${printer.z} mm)`);

  const volumeCm3 = computeMeshVolumeCm3(tris);
  const capacityMl = computeInternalCapacityMl(g, 100);
  const resinFillMl = g.fillLevelPct >= 100 ? capacityMl : computeInternalCapacityMl(g, g.fillLevelPct);

  return {
    baseW,
    baseL,
    topW,
    topL,
    topMinX,
    topMaxX,
    height,
    innerW: g.innerW,
    innerL: g.innerL,
    innerH: g.innerH,
    hasSpout: g.hasSpout,
    stackable: g.stackable,
    volumeCm3,
    capacityMl,
    resinFillMl,
    fillLevelPct: g.fillLevelPct,
    triangleCount: tris.length,
    exceeds,
    isCompatible: exceeds.length === 0,
  };
}
