import * as THREE from 'three';
import type {
  BuiltKitScene,
  CameraPreset,
  ComplexInspectionInteractiveState,
  PoseUpdateContext,
  PropKitDefinition,
  PropPartGroup,
  PropPartMeta,
  PropStepDefinition,
} from './types';

export const CLEARANCE_MIN_MM = 400;
export const CLEARANCE_MAX_MM = 560;
export const DEFAULT_CLEARANCE_MM = 500;

export const DEFAULT_COMPLEX_INSPECTION_STATE: ComplexInspectionInteractiveState =
  {
    hoopAngleDeg: 0,
    hoopAngleBlendDeg: 0,
    clearanceMm: DEFAULT_CLEARANCE_MM,
    showDimensions: true,
  };

// Exact physical dimensions in mm (1 Three.js unit = 1 mm)
const POLE_RADIUS_MM = 12.5; // Ø25mm standard agility training pole
const POLE_SEG_LEN_MM = 750; // 75cm × 2 = 1500mm spliced pole
const POLE_BASE_SEAT_Y_MM = 26; // seated inside 105mm hemispherical dome base
const POLE_TOP_Y_MM = POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM * 2; // 1526mm (~1500mm)

const BASE_RADIUS_MM = 100; // Ø200mm hemispherical weighted dome base
const BASE_HEIGHT_MM = 105;

const HOOP_OUTER_R_MM = 350; // Ø700mm agility hoop
const HOOP_INNER_R_MM = 331; // 19mm flat ring rim width
const HOOP_THICKNESS_MM = 10; // flat-oval profile thickness matching pinched hoop clips
const HOOP_CENTER_Y_MM = 558; // vertical top = 908mm, vertical bottom = 208mm (clears 105mm base)

const POLE_HALF_SPAN_MM = 392; // center-to-center span = 784mm (~800mm)
const CROSSBAR_LENGTH_MM = 1000; // 1m shipped horizontal pole (~108mm overhang per side)
const CROSSBAR_Z_MM = 32; // offset in front of vertical poles via C1 cross clips

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothWindow(t: number, start: number, end: number): number {
  const x = clamp01((t - start) / (end - start));
  return x * x * (3 - 2 * x);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Soft dual-pool contact shadow texture beneath the two hemispherical bases.
 */
function createDualBaseShadowTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const drawPool = (cx: number, cy: number, r: number) => {
      const grad = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, 'rgba(22, 34, 30, 0.30)');
      grad.addColorStop(0.55, 'rgba(22, 34, 30, 0.14)');
      grad.addColorStop(1, 'rgba(22, 34, 30, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    // Maps to plane 1400 x 600mm -> poles at ±392mm -> 0.5 ± (392/1400) = 0.22 & 0.78
    drawPool(w * 0.22, h * 0.5, 138);
    drawPool(w * 0.78, h * 0.5, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp 3D dimension badge sprite texture (e.g., "间距 500 mm", "Ø700 mm").
 */
function createDimensionBadgeTexture(
  text: string,
  maxAnisotropy: number,
  accent = false
): THREE.CanvasTexture {
  const w = 384;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const r = 16;
    const pad = 6;
    ctx.fillStyle = accent ? '#006d5b' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#006d5b';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(w - pad - r, pad);
    ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + r);
    ctx.lineTo(w - pad, h - pad - r);
    ctx.quadraticCurveTo(w - pad, h - pad, w - pad - r, h - pad);
    ctx.lineTo(pad + r, h - pad);
    ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent ? '#ffffff' : '#006d5b';
    ctx.font =
      '700 36px "JetBrains Mono", "Noto Sans SC", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return tex;
}

/**
 * Hemispherical weighted sports dome base with recessed top socket (matches image_85aa74a4.png).
 * Grounded at y = 0, height = 105mm, outer radius = 100mm.
 */
function createHemisphericalBaseGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  // Bottom flat floor
  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(BASE_RADIUS_MM - 2, 0));
  pts.push(new THREE.Vector2(BASE_RADIUS_MM, 3));

  // Smooth dome curvature up to top collar rim (r = 18.5, y = 105)
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const angle = t * (Math.PI * 0.445);
    const r = Math.max(18.5, BASE_RADIUS_MM * Math.cos(angle));
    const y = 3 + (BASE_HEIGHT_MM - 3) * Math.sin(angle / 0.89);
    pts.push(new THREE.Vector2(r, Math.min(BASE_HEIGHT_MM, y)));
  }

  // Molded top socket bezel & deep cylindrical recess for Ø25mm pole
  pts.push(new THREE.Vector2(18.5, BASE_HEIGHT_MM));
  pts.push(new THREE.Vector2(14.6, BASE_HEIGHT_MM));
  pts.push(new THREE.Vector2(13.1, BASE_HEIGHT_MM - 3));
  pts.push(new THREE.Vector2(13.1, POLE_BASE_SEAT_Y_MM));
  pts.push(new THREE.Vector2(0, POLE_BASE_SEAT_Y_MM));

  const geo = new THREE.LatheGeometry(pts, 44);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted black plastic spring C-jaw for Ø25mm sports poles (matches image_6cdaab35.png).
 * Local origin at pole center (0, 0, 0):
 * - Flat saddle back sits at y = -16
 * - Spring jaws open toward +y
 * - Extruded along Z (-14 .. +14, total 28mm wide)
 */
function createPoleClipJawGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Outer back & side wings with authentic faceted shoulders
  shape.moveTo(-16.5, -16);
  shape.lineTo(16.5, -16);
  shape.lineTo(18.5, -6);
  shape.lineTo(18.5, 9);
  shape.lineTo(14.5, 20.5); // Right lead-in jaw tip
  shape.lineTo(10.2, 20.5);
  shape.lineTo(11.6, 12.2); // Pinch entry lip

  // Inner circular cradle wrapping Ø25mm pole (R = 12.6mm) from right (+31.5°) through bottom (-90°) to left (+148.5°)
  const rInner = 12.6;
  const arcSteps = 18;
  for (let i = 0; i <= arcSteps; i++) {
    const theta = lerp(0.55, -Math.PI - 0.55, i / arcSteps);
    shape.lineTo(Math.cos(theta) * rInner, Math.sin(theta) * rInner);
  }

  shape.lineTo(-11.6, 12.2);
  shape.lineTo(-10.2, 20.5); // Left lead-in jaw tip
  shape.lineTo(-14.5, 20.5);
  shape.lineTo(-18.5, 9);
  shape.lineTo(-18.5, -6);
  shape.closePath();

  const width = 28;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.9,
    bevelSize: 0.7,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  return geo;
}

/**
 * Pinched flat-hoop spring clamp jaw matching the right-side clip in image_6cdaab35.png.
 * Local origin at swivel base (x = 0):
 * - Extends along +X from x = 0 to x = +33mm
 * - Twin curved leaf-spring walls pinch the 10mm-thick flat hoop centered at z = 0
 * - Height along Y = 30mm (-15 .. +15)
 */
function createPinchedHoopJawGroup(
  mat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  register: (mesh: THREE.Mesh) => THREE.Mesh
): THREE.Group {
  const group = new THREE.Group();

  // Outer trapezoidal frame body (profile in XZ, extruded along Y = 28mm)
  const buildCheek = (signZ: 1 | -1) => {
    const s = new THREE.Shape();
    // Base attachment at x = 0, tapers outward then curls inward to pinch the hoop
    s.moveTo(0, signZ * 2.4);
    s.lineTo(0, signZ * 14.5);
    s.lineTo(31, signZ * 17.5);
    s.lineTo(34, signZ * 14.5);
    s.lineTo(34, signZ * 5.2);
    s.lineTo(29.5, signZ * 4.4);
    // Inner pinched spring jaw contour
    s.lineTo(29.5, signZ * 11.2);
    s.lineTo(6.5, signZ * 9.8);
    s.lineTo(6.5, signZ * 5.4);
    s.lineTo(24.5, signZ * 5.6);
    s.lineTo(24.5, signZ * 2.4);
    s.closePath();

    const geo = trackGeo(
      new THREE.ExtrudeGeometry(s, {
        depth: 28,
        bevelEnabled: true,
        bevelThickness: 0.7,
        bevelSize: 0.55,
        bevelSegments: 2,
      })
    );
    // Shape is in XY (X = reach, Y = Z thickness) extruded along Z -> map to X = reach, Y = height, Z = thickness
    geo.translate(0, 0, -14);
    geo.rotateX(Math.PI / 2);
    return register(new THREE.Mesh(geo, mat));
  };

  group.add(buildCheek(1));
  group.add(buildCheek(-1));

  // Solid base spine connecting the two cheeks at x = 0..6.5
  const basePlate = register(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 28, 28)), mat)
  );
  basePlate.position.set(3.2, 0, 0);
  group.add(basePlate);

  return group;
}

/**
 * Ø700mm flat-profile sports agility hoop (outer R = 350mm, inner R = 331mm, thickness = 10mm with rounded bevel).
 * Lies in XY plane (vertical orientation when rotation.x = 0; horizontal XZ when rotation.x = Math.PI/2).
 */
function createAgilityHoopGeometry(): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, HOOP_OUTER_R_MM, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  hole.absarc(0, 0, HOOP_INNER_R_MM, 0, Math.PI * 2, true);
  outer.holes.push(hole);

  const coreDepth = HOOP_THICKNESS_MM - 3.6;
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: coreDepth,
    curveSegments: 72,
    bevelEnabled: true,
    bevelThickness: 1.8,
    bevelSize: 1.8,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -coreDepth / 2);
  return geo;
}

const PARTS_META: PropPartMeta[] = [
  {
    index: 0,
    id: 'B1',
    name: '左半圆底座',
    groupIndex: 0,
    groupName: '半圆底座',
    description: '用来插立左侧竖杆，底部可灌水或灌沙配重防倒。',
    orientationHint: '平放地面，与右底座相距约 80cm。',
    dimensionsText: '可注水配重',
    anchor: [-POLE_HALF_SPAN_MM, 56, 0],
  },
  {
    index: 1,
    id: 'B2',
    name: '右半圆底座',
    groupIndex: 0,
    groupName: '半圆底座',
    description: '用来插立右侧竖杆，与左底座对齐摆放。',
    orientationHint: '与左底座保持对齐，相距约 80cm。',
    dimensionsText: '可注水配重',
    anchor: [POLE_HALF_SPAN_MM, 56, 0],
  },
  {
    index: 2,
    id: 'P1',
    name: '左竖杆（两节拼接）',
    groupIndex: 1,
    groupName: '两节拼接竖杆',
    description: '由两节短杆拧紧接成长竖杆，插进左底座。',
    orientationHint: '中间黑色螺纹拧紧后再插到底座里。',
    dimensionsText: '两节拧紧',
    anchor: [-POLE_HALF_SPAN_MM, 1080, 0],
  },
  {
    index: 3,
    id: 'P2',
    name: '右竖杆（两节拼接）',
    groupIndex: 1,
    groupName: '两节拼接竖杆',
    description: '由两节短杆拧紧接成长竖杆，插进右底座。',
    orientationHint: '中间黑色螺纹拧紧后再插到底座里。',
    dimensionsText: '两节拧紧',
    anchor: [POLE_HALF_SPAN_MM, 1080, 0],
  },
  {
    index: 4,
    id: 'C1',
    name: '上部横杆卡扣（2 个）',
    groupIndex: 3,
    groupName: '旋转卡扣',
    description: '卡在两根竖杆上方，用来横着夹住顶部横杆。',
    orientationHint: '左右卡扣装在同一高度，前卡口转成水平方向。',
    dimensionsText: '上部固定横杆',
    anchor: [-POLE_HALF_SPAN_MM, 1420, 22],
  },
  {
    index: 5,
    id: 'H1',
    name: '顶部横杆',
    groupIndex: 2,
    groupName: '顶部横杆',
    description: '整根黄色圆杆，横卡在两根竖杆上方。',
    orientationHint: '居中卡进左右卡扣，两端各多出一点方便调节。',
    dimensionsText: '1 根整杆',
    anchor: [0, 1420, 32],
  },
  {
    index: 6,
    id: 'C2',
    name: '下部圆环卡扣（2 个）',
    groupIndex: 3,
    groupName: '旋转卡扣',
    description: '卡在竖杆中下部，向内夹住红圆环，支持翻转角度。',
    orientationHint: '左右装在同一高度，夹口朝向门框内侧。',
    dimensionsText: '下部夹持圆环',
    anchor: [POLE_HALF_SPAN_MM - 28, HOOP_CENTER_Y_MM, 0],
  },
  {
    index: 7,
    id: 'R1',
    name: '红色圆环',
    groupIndex: 4,
    groupName: '红色圆环',
    description: '卡在左右旋转卡扣中间，可调成垂直或水平方向。',
    orientationHint: '左右对称卡进夹口，翻转时双手托住两侧轻转。',
    dimensionsText: '水平/垂直可调',
    anchor: [0, HOOP_CENTER_Y_MM + HOOP_OUTER_R_MM, 0],
  },
];

const PART_GROUPS: PropPartGroup[] = [
  {
    groupIndex: 0,
    name: '半圆底座',
    codes: 'B1 / B2 · 2 个',
    description: '支撑两根竖杆，底部可注水或灌沙配重。',
    partIndices: [0, 1],
  },
  {
    groupIndex: 1,
    name: '两节拼接竖杆',
    codes: 'P1 / P2 · 2 根',
    description: '每根由两节黄色杆拧紧拼成，插在底座上。',
    partIndices: [2, 3],
  },
  {
    groupIndex: 2,
    name: '顶部横杆',
    codes: 'H1 · 1 根',
    description: '整根黄色横杆，卡在门框顶部。',
    partIndices: [5],
  },
  {
    groupIndex: 3,
    name: '旋转卡扣',
    codes: 'C1 / C2 · 共 4 个',
    description: '上面 2 个卡横杆，下面 2 个夹圆环。',
    partIndices: [4, 6],
  },
  {
    groupIndex: 4,
    name: '红色圆环',
    codes: 'R1 · 1 个',
    description: '夹在门框中间，可垂直或水平翻转。',
    partIndices: [7],
  },
];

const STEPS: PropStepDefinition[] = [
  {
    index: 0,
    title: '清点器材',
    summary: '核对 2 个底座、2 根两节竖杆、1 根横杆、4 个卡扣和 1 个红圆环。',
    highlightParts: [0, 1, 2, 3, 4, 5, 6, 7],
    actions: [],
    tipTitle: '认件提示',
    tip: '不确定配件样子时，可点左上角「配件实物图」直接看实物照片。',
    durationMs: 1200,
    bodyMode: 'parts',
  },
  {
    index: 1,
    title: '拼竖杆并插进底座',
    overviewFrustumSize: 2740,
    summary: '先把两根竖杆各自拧紧接长，再插进两个半圆底座摆成门框。',
    highlightParts: [0, 1, 2, 3],
    actions: [
      '把 2 个半圆底座相距约 80cm 平行摆在地面（建议先注水配重）。',
      '将每根竖杆的两节杆对准黑色螺纹拧紧。',
      '把两根竖杆垂直插到底座插孔底部。',
    ],
    tipTitle: '防晃提醒',
    tip: '室内光滑地面建议给底座注水或灌沙，防止翻动圆环时底座滑动。',
    focusId: 'pole-splice',
    focusLabel: '看竖杆拧紧接口',
    durationMs: 2600,
    bodyMode: 'actions',
  },
  {
    index: 2,
    title: '装上部卡扣与横杆',
    summary: '在竖杆靠近顶部处卡上 2 个卡扣，再卡入顶部横杆。',
    highlightParts: [4, 5],
    actions: [
      '把 2 个卡扣（C1）分别卡在左右竖杆上部同一高度。',
      '将前侧卡口转到水平方向，确保左右齐平。',
      '把横杆（H1）居中按进两个卡扣里，两端略微多出即可。',
    ],
    tipTitle: '调平技巧',
    tip: '横杆歪斜时，直接上下轻滑卡扣就能调平。',
    focusId: 'crossbar-clip',
    focusLabel: '看横杆卡扣特写',
    durationMs: 2400,
    bodyMode: 'actions',
  },
  {
    index: 3,
    title: '装下部卡扣与红圆环',
    summary: '在竖杆中下部对称卡好另 2 个卡扣，再夹上红圆环。',
    highlightParts: [6, 7],
    actions: [
      '把剩余 2 个卡扣（C2）对称卡在竖杆中下部，夹口朝向内侧。',
      '把红圆环左右两侧对称按进两个夹口中。',
      '立直圆环，微调卡扣高度，使圆环最高点距离顶部横杆约 50cm。',
    ],
    tipTitle: '间距调整',
    tip: '上下轻滑上部或下部卡扣，即可快速把圆环与横杆间距调到约 50cm。',
    focusId: 'hoop-clip',
    focusLabel: '看圆环卡扣特写',
    durationMs: 2500,
    bodyMode: 'actions',
  },
  {
    index: 4,
    title: '调节圆环方向并复查',
    summary: '双手轻托圆环即可在垂直与水平之间切换，最后检查稳固度。',
    highlightParts: [5, 6, 7],
    actions: [
      '垂直状态：把圆环竖直立起，确认顶部距横杆约 50cm。',
      '水平状态：双手轻扶圆环前后沿，平稳转 90° 与地面平行。',
      '检查 4 个卡扣都卡紧不滑落、竖杆插牢在底座里。',
    ],
    tipTitle: '角度预览',
    tip: '可用下方控制条直接预览垂直/水平翻转效果。',
    focusId: 'hoop-clip',
    focusLabel: '看圆环旋转关节',
    durationMs: 2800,
    bodyMode: 'actions',
  },
];

const DEFAULT_CAMERA: CameraPreset = {
  id: 'default',
  label: '整机等轴视角',
  target: [25, 760, 0],
  offset: [920, 420, 1280],
  zoom: 1.0,
};

const TOP_CAMERA: CameraPreset = {
  id: 'top',
  label: '顶部俯视图（查看水平圆环）',
  target: [0, 620, 0],
  offset: [0, 1900, 140],
  zoom: 1.18,
};

const FOCUS_VIEWS: Record<string, CameraPreset> = {
  'pole-splice': {
    id: 'pole-splice',
    label: '75cm 杆件黑色螺纹拼接特写',
    target: [-POLE_HALF_SPAN_MM, 776, 0],
    offset: [210, 95, 290],
    zoom: 1.05,
    frustumScale: 0.24,
  },
  'crossbar-clip': {
    id: 'crossbar-clip',
    label: '上部卡扣固定 1m 横杆特写',
    target: [-POLE_HALF_SPAN_MM, 1420, 16],
    offset: [195, 75, 265],
    zoom: 1.05,
    frustumScale: 0.22,
  },
  'hoop-clip': {
    id: 'hoop-clip',
    label: '下部万向卡扣夹持圆环特写',
    target: [POLE_HALF_SPAN_MM - 26, HOOP_CENTER_Y_MM, 0],
    offset: [-210, 85, 275],
    zoom: 1.05,
    frustumScale: 0.22,
  },
};

function buildComplexInspectionScene(maxAnisotropy: number): BuiltKitScene {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Highlightable materials per partIndex (0..7)
  const partHighlightMats: THREE.MeshStandardMaterial[][] = Array.from(
    { length: PARTS_META.length },
    () => []
  );
  const interactiveMeshes: THREE.Object3D[] = [];

  const createPartMat = (
    partIndex: number,
    params: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    partHighlightMats[partIndex].push(mat);
    return mat;
  };

  const registerInteractive = (
    mesh: THREE.Mesh,
    partIndex: number
  ): THREE.Mesh => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.partIndex = partIndex;
    interactiveMeshes.push(mesh);
    return mesh;
  };

  // Ground contact shadow beneath the two dome bases
  const shadowTex = trackTex(createDualBaseShadowTexture());
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1400, 600)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      })
    )
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.4;
  root.add(shadowPlane);

  // Subtle dashed ground center axis line between the two dome bases (~800mm bay)
  const floorLineMat = trackMat(
    new THREE.LineDashedMaterial({
      color: 0x3b4d47,
      dashSize: 22,
      gapSize: 16,
      transparent: true,
      opacity: 0.42,
    })
  );
  const floorAxisLine = new THREE.Line(
    trackGeo(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-560, 0.8, 0),
        new THREE.Vector3(560, 0.8, 0),
      ])
    ),
    floorLineMat
  );
  floorAxisLine.computeLineDistances();
  root.add(floorAxisLine);

  // =========================================================================
  // COMPONENTS 0 & 1 (B1, B2): 2个黄色半圆配重底座 (matches image_85aa74a4.png)
  // =========================================================================
  const domeGeo = trackGeo(createHemisphericalBaseGeometry());
  const baseRubberRingGeo = trackGeo(
    new THREE.CylinderGeometry(BASE_RADIUS_MM - 1, BASE_RADIUS_MM, 3.5, 44)
  );
  const socketDarkRingGeo = trackGeo(
    new THREE.CylinderGeometry(13.0, 13.0, 2.5, 28)
  );

  const buildDomeBase = (partIndex: number): THREE.Group => {
    const group = new THREE.Group();
    root.add(group);

    // Glossy golden-amber HDPE plastic dome (matches photo highlight)
    const domeMat = createPartMat(partIndex, {
      color: 0xf6a91a,
      roughness: 0.24,
      metalness: 0.04,
    });
    const socketShadowMat = createPartMat(partIndex, {
      color: 0xb86d0a,
      roughness: 0.65,
      metalness: 0.02,
    });
    const rubberRingMat = createPartMat(partIndex, {
      color: 0x262b2e,
      roughness: 0.9,
      metalness: 0.02,
    });

    const domeMesh = registerInteractive(
      new THREE.Mesh(domeGeo, domeMat),
      partIndex
    );
    group.add(domeMesh);

    const innerRim = registerInteractive(
      new THREE.Mesh(socketDarkRingGeo, socketShadowMat),
      partIndex
    );
    innerRim.position.y = POLE_BASE_SEAT_Y_MM + 1.25;
    group.add(innerRim);

    const footRing = registerInteractive(
      new THREE.Mesh(baseRubberRingGeo, rubberRingMat),
      partIndex
    );
    footRing.position.y = 1.75;
    group.add(footRing);

    return group;
  };

  const leftBaseGroup = buildDomeBase(0);
  const rightBaseGroup = buildDomeBase(1);

  // =========================================================================
  // COMPONENTS 2 & 3 (P1, P2): 2根 1.5m 两节拼接竖杆 (matches image_9458000a.png)
  // =========================================================================
  const segBodyGeo = trackGeo(
    new THREE.CylinderGeometry(POLE_RADIUS_MM, POLE_RADIUS_MM, 742, 24)
  );
  const endCapGeo = trackGeo(
    new THREE.CylinderGeometry(POLE_RADIUS_MM + 0.2, POLE_RADIUS_MM + 0.2, 6, 24)
  );
  const femaleCollarGeo = trackGeo(
    new THREE.CylinderGeometry(POLE_RADIUS_MM + 0.4, POLE_RADIUS_MM + 0.4, 14, 24)
  );
  const femaleBoreGeo = trackGeo(
    new THREE.CylinderGeometry(9.2, 9.2, 4, 20)
  );
  const maleStudGeo = trackGeo(
    new THREE.CylinderGeometry(8.9, 8.6, 28, 20)
  );
  const maleThreadGeo = trackGeo(new THREE.TorusGeometry(9.1, 0.72, 8, 20));
  const seamRingGeo = trackGeo(
    new THREE.CylinderGeometry(POLE_RADIUS_MM + 0.5, POLE_RADIUS_MM + 0.5, 4.5, 24)
  );

  interface BuiltSplicedPole {
    root: THREE.Group;
    lowerGroup: THREE.Group;
    upperGroup: THREE.Group;
  }

  const buildSplicedVerticalPole = (partIndex: number): BuiltSplicedPole => {
    const poleRoot = new THREE.Group();
    root.add(poleRoot);

    // Bright yellow PVC sports pole (matches image_9458000a.png)
    const yellowPoleMat = createPartMat(partIndex, {
      color: 0xf4c81e,
      roughness: 0.3,
      metalness: 0.03,
    });
    const blackConnectorMat = createPartMat(partIndex, {
      color: 0x1d2226,
      roughness: 0.62,
      metalness: 0.12,
    });
    const darkBoreMat = createPartMat(partIndex, {
      color: 0x0e1113,
      roughness: 0.9,
      metalness: 0.05,
    });

    // Lower 75cm segment (local y = 0 .. 750)
    const lowerGroup = new THREE.Group();
    poleRoot.add(lowerGroup);

    const lowerCap = registerInteractive(
      new THREE.Mesh(endCapGeo, blackConnectorMat),
      partIndex
    );
    lowerCap.position.y = 3;
    lowerGroup.add(lowerCap);

    const lowerTube = registerInteractive(
      new THREE.Mesh(segBodyGeo, yellowPoleMat),
      partIndex
    );
    lowerTube.position.y = 376;
    lowerGroup.add(lowerTube);

    const femaleCollar = registerInteractive(
      new THREE.Mesh(femaleCollarGeo, blackConnectorMat),
      partIndex
    );
    femaleCollar.position.y = POLE_SEG_LEN_MM - 7;
    lowerGroup.add(femaleCollar);

    const femaleBore = registerInteractive(
      new THREE.Mesh(femaleBoreGeo, darkBoreMat),
      partIndex
    );
    femaleBore.position.y = POLE_SEG_LEN_MM - 1.5;
    lowerGroup.add(femaleBore);

    // Upper 75cm segment (local y = 0 at splice joint, tube runs 0 .. 750, male stud -28 .. 0)
    const upperGroup = new THREE.Group();
    poleRoot.add(upperGroup);

    const maleStud = registerInteractive(
      new THREE.Mesh(maleStudGeo, blackConnectorMat),
      partIndex
    );
    maleStud.position.y = -14;
    upperGroup.add(maleStud);

    for (let i = 0; i < 5; i++) {
      const threadRing = registerInteractive(
        new THREE.Mesh(maleThreadGeo, blackConnectorMat),
        partIndex
      );
      threadRing.rotation.x = Math.PI / 2;
      threadRing.position.y = -5 - i * 4.5;
      upperGroup.add(threadRing);
    }

    const seamRing = registerInteractive(
      new THREE.Mesh(seamRingGeo, blackConnectorMat),
      partIndex
    );
    seamRing.position.y = 2.25;
    upperGroup.add(seamRing);

    const upperTube = registerInteractive(
      new THREE.Mesh(segBodyGeo, yellowPoleMat),
      partIndex
    );
    upperTube.position.y = 375.5;
    upperGroup.add(upperTube);

    const topCap = registerInteractive(
      new THREE.Mesh(endCapGeo, blackConnectorMat),
      partIndex
    );
    topCap.position.y = POLE_SEG_LEN_MM - 3;
    upperGroup.add(topCap);

    return { root: poleRoot, lowerGroup, upperGroup };
  };

  const leftPole = buildSplicedVerticalPole(2);
  const rightPole = buildSplicedVerticalPole(3);

  // =========================================================================
  // COMPONENT 4 (C1): 上部 2 个横杆十字卡扣 (matches left clip in image_6cdaab35.png)
  // =========================================================================
  const poleJawGeo = trackGeo(createPoleClipJawGeometry());
  const swivelHubGeo = trackGeo(new THREE.CylinderGeometry(11.5, 11.5, 7, 22));
  const swivelPinGeo = trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 9.5, 16));

  const upperClipsGroup = new THREE.Group();
  root.add(upperClipsGroup);

  const upperClipMat = createPartMat(4, {
    color: 0x20252a,
    roughness: 0.64,
    metalness: 0.14,
  });
  const upperPinMat = createPartMat(4, {
    color: 0x3b444c,
    roughness: 0.48,
    metalness: 0.35,
  });

  const buildCrossClip = (): THREE.Group => {
    const clip = new THREE.Group();

    // Rear jaw clamping vertical pole (axis Y, saddle back at z = +16, opening facing -Z)
    const rearJaw = registerInteractive(
      new THREE.Mesh(poleJawGeo, upperClipMat),
      4
    );
    rearJaw.rotation.x = -Math.PI / 2;
    clip.add(rearJaw);

    // Center 360° swivel boss connecting rear & front jaws at z = +16
    const hub = registerInteractive(
      new THREE.Mesh(swivelHubGeo, upperClipMat),
      4
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0, 16);
    clip.add(hub);

    const pin = registerInteractive(
      new THREE.Mesh(swivelPinGeo, upperPinMat),
      4
    );
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0, 0, 16);
    clip.add(pin);

    // Front jaw clamping horizontal 1m crossbar (axis X at z = +32, saddle back at z = +16, opening facing +Z)
    const frontJaw = registerInteractive(
      new THREE.Mesh(poleJawGeo, upperClipMat),
      4
    );
    frontJaw.rotation.order = 'XYZ';
    frontJaw.rotation.set(Math.PI / 2, Math.PI / 2, 0);
    frontJaw.position.set(0, 0, CROSSBAR_Z_MM);
    clip.add(frontJaw);

    return clip;
  };

  const upperLeftClip = buildCrossClip();
  const upperRightClip = buildCrossClip();
  upperClipsGroup.add(upperLeftClip);
  upperClipsGroup.add(upperRightClip);

  // =========================================================================
  // COMPONENT 5 (H1): 1 根 1m 横杆标志杆 (matches image_91293a3b.png)
  // =========================================================================
  const crossbarGroup = new THREE.Group();
  root.add(crossbarGroup);

  const crossbarYellowMat = createPartMat(5, {
    color: 0xf6cb20,
    roughness: 0.28,
    metalness: 0.03,
  });
  const crossbarCapMat = createPartMat(5, {
    color: 0x1d2226,
    roughness: 0.65,
    metalness: 0.1,
  });

  const crossbarTube = registerInteractive(
    new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          POLE_RADIUS_MM,
          POLE_RADIUS_MM,
          CROSSBAR_LENGTH_MM - 10,
          24
        )
      ),
      crossbarYellowMat
    ),
    5
  );
  crossbarTube.rotation.z = Math.PI / 2;
  crossbarGroup.add(crossbarTube);

  [-1, 1].forEach((side) => {
    const cap = registerInteractive(
      new THREE.Mesh(endCapGeo, crossbarCapMat),
      5
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.x = side * (CROSSBAR_LENGTH_MM / 2 - 3);
    crossbarGroup.add(cap);
  });

  // =========================================================================
  // COMPONENT 6 (C2): 下部 2 个圆环旋转卡扣 (matches right clip in image_6cdaab35.png)
  // Inner pinched jaws pivot smoothly around X axis in lockstep with Ø700mm hoop!
  // =========================================================================
  const lowerClipsGroup = new THREE.Group();
  root.add(lowerClipsGroup);

  const lowerClipMat = createPartMat(6, {
    color: 0x20252a,
    roughness: 0.64,
    metalness: 0.14,
  });
  const lowerPinMat = createPartMat(6, {
    color: 0x3b444c,
    roughness: 0.48,
    metalness: 0.35,
  });

  const buildHoopSwivelClip = (
    side: -1 | 1
  ): { clip: THREE.Group; jawPivot: THREE.Group } => {
    // side = -1 -> left vertical pole (inward points +X)
    // side = +1 -> right vertical pole (inward points -X)
    const inward = -side;
    const clip = new THREE.Group();

    // Outer C-jaw wrapping the vertical pole (axis Y, saddle back facing inward at x = inward * 16)
    const outerJaw = registerInteractive(
      new THREE.Mesh(poleJawGeo, lowerClipMat),
      6
    );
    outerJaw.rotation.order = 'XYZ';
    outerJaw.rotation.set(-Math.PI / 2, 0, inward > 0 ? Math.PI / 2 : -Math.PI / 2);
    clip.add(outerJaw);

    // Central 360° swivel boss along X axis at x = inward * 20
    const hub = registerInteractive(
      new THREE.Mesh(swivelHubGeo, lowerClipMat),
      6
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.set(inward * 20, 0, 0);
    clip.add(hub);

    const pin = registerInteractive(
      new THREE.Mesh(swivelPinGeo, lowerPinMat),
      6
    );
    pin.rotation.z = Math.PI / 2;
    pin.position.set(inward * 20, 0, 0);
    clip.add(pin);

    // Rotating pinched hoop jaw pivoted around X axis at x = inward * 23.5
    const jawPivot = new THREE.Group();
    jawPivot.position.set(inward * 23.5, 0, 0);
    clip.add(jawPivot);

    const pinchedJaw = createPinchedHoopJawGroup(
      lowerClipMat,
      trackGeo,
      (m) => registerInteractive(m, 6)
    );
    if (inward < 0) {
      // Point toward -X cleanly without negative scaling
      pinchedJaw.rotation.y = Math.PI;
    }
    jawPivot.add(pinchedJaw);

    return { clip, jawPivot };
  };

  const lowerLeft = buildHoopSwivelClip(-1);
  const lowerRight = buildHoopSwivelClip(1);
  lowerClipsGroup.add(lowerLeft.clip);
  lowerClipsGroup.add(lowerRight.clip);

  // =========================================================================
  // COMPONENT 7 (R1): Ø700mm 可调角度圆环 (flat-beveled sports agility hoop)
  // =========================================================================
  const hoopGroup = new THREE.Group();
  root.add(hoopGroup);

  const hoopRedMat = createPartMat(7, {
    color: 0xe03a2e,
    roughness: 0.34,
    metalness: 0.04,
  });
  const hoopJointMat = createPartMat(7, {
    color: 0x1e2327,
    roughness: 0.68,
    metalness: 0.1,
  });

  const hoopGeo = trackGeo(createAgilityHoopGeometry());
  const hoopMesh = registerInteractive(new THREE.Mesh(hoopGeo, hoopRedMat), 7);
  hoopGroup.add(hoopMesh);

  // Authentic molded black joiner sleeve at the bottom of the 70cm agility hoop
  const hoopJoiner = registerInteractive(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 22, 12.5)), hoopJointMat),
    7
  );
  hoopJoiner.position.set(0, -(HOOP_OUTER_R_MM + HOOP_INNER_R_MM) / 2, 0);
  hoopGroup.add(hoopJoiner);

  // =========================================================================
  // 3D ENGINEERING DIMENSION GUIDES (Ø700mm, 500mm gap, 1500mm pole, 1000mm bar)
  // =========================================================================
  const dimensionsGroup = new THREE.Group();
  root.add(dimensionsGroup);

  const dimLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x006d5b,
      transparent: true,
      opacity: 0.72,
    })
  );
  const dimDashedMat = trackMat(
    new THREE.LineDashedMaterial({
      color: 0x006d5b,
      dashSize: 16,
      gapSize: 12,
      transparent: true,
      opacity: 0.58,
    })
  );

  // Dynamic 500mm clearance vertical ruler between hoop top (908mm) and crossbar bottom
  const gapLinePosAttr = new THREE.BufferAttribute(new Float32Array(6 * 3), 3);
  const gapLineGeo = trackGeo(new THREE.BufferGeometry());
  gapLineGeo.setAttribute('position', gapLinePosAttr);
  const gapLines = new THREE.LineSegments(gapLineGeo, dimLineMat);
  dimensionsGroup.add(gapLines);

  let lastGapBadgeMm = -1;
  let gapBadgeTex = trackTex(
    createDimensionBadgeTexture('间距约 50cm', maxAnisotropy, true)
  );
  const gapBadgeMat = trackMat(
    new THREE.SpriteMaterial({ map: gapBadgeTex, depthTest: false })
  );
  const gapBadgeSprite = new THREE.Sprite(gapBadgeMat);
  gapBadgeSprite.scale.set(220, 55, 1);
  gapBadgeSprite.renderOrder = 20;
  dimensionsGroup.add(gapBadgeSprite);

  // Ø700mm diameter indicator across hoop
  const hoopDimLine = new THREE.Line(
    trackGeo(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-HOOP_OUTER_R_MM, HOOP_CENTER_Y_MM, 0),
        new THREE.Vector3(HOOP_OUTER_R_MM, HOOP_CENTER_Y_MM, 0),
      ])
    ),
    dimDashedMat
  );
  hoopDimLine.computeLineDistances();
  dimensionsGroup.add(hoopDimLine);

  const hoopBadgeTex = trackTex(
    createDimensionBadgeTexture('红色圆环', maxAnisotropy, false)
  );
  const hoopBadgeSprite = new THREE.Sprite(
    trackMat(
      new THREE.SpriteMaterial({ map: hoopBadgeTex, depthTest: false })
    )
  );
  hoopBadgeSprite.scale.set(215, 54, 1);
  hoopBadgeSprite.position.set(0, HOOP_CENTER_Y_MM - 56, 20);
  hoopBadgeSprite.renderOrder = 20;
  dimensionsGroup.add(hoopBadgeSprite);

  // 1500mm vertical pole height ruler on outer right (+535mm)
  const poleDimX = POLE_HALF_SPAN_MM + 145;
  const poleDimSegs = new Float32Array([
    poleDimX, 0, 0, poleDimX, POLE_TOP_Y_MM, 0,
    poleDimX - 24, 0, 0, poleDimX + 18, 0, 0,
    poleDimX - 24, POLE_TOP_Y_MM, 0, poleDimX + 18, POLE_TOP_Y_MM, 0,
  ]);
  const poleDimGeo = trackGeo(new THREE.BufferGeometry());
  poleDimGeo.setAttribute('position', new THREE.BufferAttribute(poleDimSegs, 3));
  dimensionsGroup.add(new THREE.LineSegments(poleDimGeo, dimLineMat));

  const poleBadgeTex = trackTex(
    createDimensionBadgeTexture('两节拼接竖杆', maxAnisotropy, false)
  );
  const poleBadgeSprite = new THREE.Sprite(
    trackMat(new THREE.SpriteMaterial({ map: poleBadgeTex, depthTest: false }))
  );
  poleBadgeSprite.scale.set(220, 55, 1);
  poleBadgeSprite.position.set(poleDimX + 20, POLE_TOP_Y_MM * 0.52, 0);
  poleBadgeSprite.renderOrder = 20;
  dimensionsGroup.add(poleBadgeSprite);

  // 1000mm crossbar / ~800mm span dimension line above top crossbar
  const barDimY = POLE_TOP_Y_MM + 82;
  const barDimSegs = new Float32Array([
    -500, barDimY, CROSSBAR_Z_MM, 500, barDimY, CROSSBAR_Z_MM,
    -500, barDimY - 22, CROSSBAR_Z_MM, -500, barDimY + 18, CROSSBAR_Z_MM,
    500, barDimY - 22, CROSSBAR_Z_MM, 500, barDimY + 18, CROSSBAR_Z_MM,
  ]);
  const barDimGeo = trackGeo(new THREE.BufferGeometry());
  barDimGeo.setAttribute('position', new THREE.BufferAttribute(barDimSegs, 3));
  dimensionsGroup.add(new THREE.LineSegments(barDimGeo, dimLineMat));

  const barBadgeTex = trackTex(
    createDimensionBadgeTexture('横杆（宽约 80cm）', maxAnisotropy, false)
  );
  const barBadgeSprite = new THREE.Sprite(
    trackMat(new THREE.SpriteMaterial({ map: barBadgeTex, depthTest: false }))
  );
  barBadgeSprite.scale.set(270, 54, 1);
  barBadgeSprite.position.set(0, barDimY + 42, CROSSBAR_Z_MM);
  barBadgeSprite.renderOrder = 20;
  dimensionsGroup.add(barBadgeSprite);

  const updateClearanceRuler = (clearanceMm: number, crossbarBottomY: number) => {
    const hoopTopY = HOOP_CENTER_Y_MM + HOOP_OUTER_R_MM;
    const x = 0;
    const z = 16;
    const arr = gapLinePosAttr.array as Float32Array;
    // Vertical spine
    arr[0] = x; arr[1] = hoopTopY; arr[2] = z;
    arr[3] = x; arr[4] = crossbarBottomY; arr[5] = z;
    // Bottom tick (at hoop highest point)
    arr[6] = x - 26; arr[7] = hoopTopY; arr[8] = z;
    arr[9] = x + 26; arr[10] = hoopTopY; arr[11] = z;
    // Top tick (at crossbar bottom)
    arr[12] = x - 26; arr[13] = crossbarBottomY; arr[14] = z;
    arr[15] = x + 26; arr[16] = crossbarBottomY; arr[17] = z;
    gapLinePosAttr.needsUpdate = true;

    gapBadgeSprite.position.set(
      115,
      (hoopTopY + crossbarBottomY) * 0.5,
      z + 8
    );

    const roundedCm = Math.round(clearanceMm / 10);
    if (roundedCm !== lastGapBadgeMm) {
      lastGapBadgeMm = roundedCm;
      const nextTex = createDimensionBadgeTexture(
        `间距约 ${roundedCm}cm`,
        maxAnisotropy,
        true
      );
      textures.push(nextTex);
      gapBadgeMat.map = nextTex;
      gapBadgeMat.needsUpdate = true;
      gapBadgeTex = nextTex;
    }
  };

  // Ordered part roots matching PARTS_META indices (0..7)
  const partObjects: THREE.Object3D[] = [
    leftBaseGroup,
    rightBaseGroup,
    leftPole.root,
    rightPole.root,
    upperClipsGroup,
    crossbarGroup,
    lowerClipsGroup,
    hoopGroup,
  ];

  const dynamicAnchors: [number, number, number][] = PARTS_META.map((p) => [
    ...p.anchor,
  ]);

  const setHoopRotationRad = (rad: number) => {
    hoopGroup.rotation.set(rad, 0, 0);
    lowerLeft.jawPivot.rotation.x = rad;
    lowerRight.jawPivot.rotation.x = rad;
  };

  const updatePose = (ctx: PoseUpdateContext) => {
    const state =
      ctx.complexInspectionState ?? DEFAULT_COMPLEX_INSPECTION_STATE;
    const clearanceMm = THREE.MathUtils.clamp(
      state.clearanceMm,
      CLEARANCE_MIN_MM,
      CLEARANCE_MAX_MM
    );
    const crossbarBottomY = HOOP_CENTER_Y_MM + HOOP_OUTER_R_MM + clearanceMm;
    const crossbarY = crossbarBottomY + POLE_RADIUS_MM;
    const userAngleRad = THREE.MathUtils.degToRad(state.hoopAngleBlendDeg);

    updateClearanceRuler(clearanceMm, crossbarBottomY);

    // Exploded view: cleanly separates all 5 shipping categories
    if (ctx.exploded) {
      partObjects.forEach((obj) => {
        obj.visible = true;
      });
      dimensionsGroup.visible = false;

      const xSpread = 95;
      leftBaseGroup.position.set(-(POLE_HALF_SPAN_MM + xSpread), 0, 0);
      rightBaseGroup.position.set(POLE_HALF_SPAN_MM + xSpread, 0, 0);

      leftPole.root.position.set(-(POLE_HALF_SPAN_MM + xSpread), 0, 0);
      leftPole.lowerGroup.position.set(0, POLE_BASE_SEAT_Y_MM + 145, 0);
      leftPole.upperGroup.position.set(
        0,
        POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM + 285,
        0
      );
      leftPole.upperGroup.rotation.set(0, 0, 0);

      rightPole.root.position.set(POLE_HALF_SPAN_MM + xSpread, 0, 0);
      rightPole.lowerGroup.position.set(0, POLE_BASE_SEAT_Y_MM + 145, 0);
      rightPole.upperGroup.position.set(
        0,
        POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM + 285,
        0
      );
      rightPole.upperGroup.rotation.set(0, 0, 0);

      upperLeftClip.position.set(-(POLE_HALF_SPAN_MM + xSpread), crossbarY + 285, 85);
      upperRightClip.position.set(POLE_HALF_SPAN_MM + xSpread, crossbarY + 285, 85);

      crossbarGroup.position.set(0, crossbarY + 335, CROSSBAR_Z_MM + 195);
      crossbarGroup.rotation.set(0, 0, 0);

      lowerLeft.clip.position.set(-(POLE_HALF_SPAN_MM + 40), HOOP_CENTER_Y_MM + 145, 0);
      lowerRight.clip.position.set(POLE_HALF_SPAN_MM + 40, HOOP_CENTER_Y_MM + 145, 0);

      hoopGroup.position.set(0, HOOP_CENTER_Y_MM + 145, 185);
      setHoopRotationRad(userAngleRad);

      shadowPlane.scale.set(1.18, 1, 1);

      dynamicAnchors[0] = [-(POLE_HALF_SPAN_MM + xSpread), 56, 0];
      dynamicAnchors[1] = [POLE_HALF_SPAN_MM + xSpread, 56, 0];
      dynamicAnchors[2] = [-(POLE_HALF_SPAN_MM + xSpread), 1240, 0];
      dynamicAnchors[3] = [POLE_HALF_SPAN_MM + xSpread, 1240, 0];
      dynamicAnchors[4] = [-(POLE_HALF_SPAN_MM + xSpread), crossbarY + 285, 105];
      dynamicAnchors[5] = [0, crossbarY + 335, CROSSBAR_Z_MM + 195];
      dynamicAnchors[6] = [POLE_HALF_SPAN_MM + 20, HOOP_CENTER_Y_MM + 145, 0];
      dynamicAnchors[7] = [0, HOOP_CENTER_Y_MM + 145 + HOOP_OUTER_R_MM, 185];
      return;
    }

    shadowPlane.scale.set(1, 1, 1);

    const step = ctx.stepIndex;
    const p = clamp01(ctx.progress);

    // Default seated assembled transforms
    leftBaseGroup.position.set(-POLE_HALF_SPAN_MM, 0, 0);
    rightBaseGroup.position.set(POLE_HALF_SPAN_MM, 0, 0);

    leftPole.root.position.set(-POLE_HALF_SPAN_MM, 0, 0);
    leftPole.lowerGroup.position.set(0, POLE_BASE_SEAT_Y_MM, 0);
    leftPole.upperGroup.position.set(0, POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM, 0);
    leftPole.upperGroup.rotation.set(0, 0, 0);

    rightPole.root.position.set(POLE_HALF_SPAN_MM, 0, 0);
    rightPole.lowerGroup.position.set(0, POLE_BASE_SEAT_Y_MM, 0);
    rightPole.upperGroup.position.set(0, POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM, 0);
    rightPole.upperGroup.rotation.set(0, 0, 0);

    upperLeftClip.position.set(-POLE_HALF_SPAN_MM, crossbarY, 0);
    upperRightClip.position.set(POLE_HALF_SPAN_MM, crossbarY, 0);
    crossbarGroup.position.set(0, crossbarY, CROSSBAR_Z_MM);
    crossbarGroup.rotation.set(0, 0, 0);

    lowerLeft.clip.position.set(-POLE_HALF_SPAN_MM, HOOP_CENTER_Y_MM, 0);
    lowerRight.clip.position.set(POLE_HALF_SPAN_MM, HOOP_CENTER_Y_MM, 0);
    hoopGroup.position.set(0, HOOP_CENTER_Y_MM, 0);

    if (step === 0) {
      // Step 1: Complete assembled overview + optional 3D dimension callouts
      partObjects.forEach((obj) => {
        obj.visible = true;
      });
      setHoopRotationRad(userAngleRad);
      dimensionsGroup.visible = state.showDimensions;
    } else if (step === 1) {
      // Step 2: Position 2 dome bases -> insert lower 75cm sections -> screw-splice upper 75cm sections
      leftBaseGroup.visible = true;
      rightBaseGroup.visible = true;
      leftPole.root.visible = true;
      rightPole.root.visible = true;
      upperClipsGroup.visible = false;
      crossbarGroup.visible = false;
      lowerClipsGroup.visible = false;
      hoopGroup.visible = false;
      dimensionsGroup.visible = false;

      const baseT = easeOutCubic(smoothWindow(p, 0.0, 0.28));
      const baseOffsetX = lerp(160, 0, baseT);
      leftBaseGroup.position.x = -(POLE_HALF_SPAN_MM + baseOffsetX);
      rightBaseGroup.position.x = POLE_HALF_SPAN_MM + baseOffsetX;
      leftPole.root.position.x = leftBaseGroup.position.x;
      rightPole.root.position.x = rightBaseGroup.position.x;

      const lowerT = easeOutCubic(smoothWindow(p, 0.22, 0.56));
      const lowerLiftY = lerp(220, 0, lowerT);
      leftPole.lowerGroup.position.y = POLE_BASE_SEAT_Y_MM + lowerLiftY;
      rightPole.lowerGroup.position.y = POLE_BASE_SEAT_Y_MM + lowerLiftY;

      const upperDropT = smoothWindow(p, 0.5, 0.82);
      const upperScrewT = smoothWindow(p, 0.72, 1.0);
      const upperLiftY = lerp(240, 26, upperDropT) - upperScrewT * 26;
      const twistRad = (1 - upperScrewT) * Math.PI * 2;
      leftPole.upperGroup.position.y =
        POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM + lowerLiftY + upperLiftY;
      rightPole.upperGroup.position.y =
        POLE_BASE_SEAT_Y_MM + POLE_SEG_LEN_MM + lowerLiftY + upperLiftY;
      leftPole.upperGroup.rotation.y = twistRad;
      rightPole.upperGroup.rotation.y = twistRad;
    } else if (step === 2) {
      // Step 3: Snap upper 2 cross clips (C1) onto vertical poles -> snap 1m horizontal bar (H1) into clips
      leftBaseGroup.visible = true;
      rightBaseGroup.visible = true;
      leftPole.root.visible = true;
      rightPole.root.visible = true;
      upperClipsGroup.visible = true;
      crossbarGroup.visible = true;
      lowerClipsGroup.visible = false;
      hoopGroup.visible = false;
      dimensionsGroup.visible = false;

      const clipT = easeOutCubic(smoothWindow(p, 0.0, 0.48));
      const clipZOffset = lerp(160, 0, clipT);
      upperLeftClip.position.set(-POLE_HALF_SPAN_MM, crossbarY, clipZOffset);
      upperRightClip.position.set(POLE_HALF_SPAN_MM, crossbarY, clipZOffset);

      const barT = easeOutCubic(smoothWindow(p, 0.42, 1.0));
      crossbarGroup.position.set(
        0,
        crossbarY + lerp(90, 0, barT),
        CROSSBAR_Z_MM + lerp(240, 0, barT)
      );
    } else if (step === 3) {
      // Step 4: Snap lower 2 hoop swivel clips (C2) onto vertical poles -> insert Ø700mm hoop (R1)
      partObjects.forEach((obj) => {
        obj.visible = true;
      });
      dimensionsGroup.visible = p > 0.88 && state.showDimensions;

      const clipT = easeOutCubic(smoothWindow(p, 0.0, 0.44));
      const clipOutX = lerp(150, 0, clipT);
      lowerLeft.clip.position.set(
        -(POLE_HALF_SPAN_MM + clipOutX),
        HOOP_CENTER_Y_MM,
        0
      );
      lowerRight.clip.position.set(
        POLE_HALF_SPAN_MM + clipOutX,
        HOOP_CENTER_Y_MM,
        0
      );

      const hoopT = easeOutCubic(smoothWindow(p, 0.38, 0.96));
      hoopGroup.position.set(
        0,
        HOOP_CENTER_Y_MM,
        lerp(340, 0, hoopT)
      );
      setHoopRotationRad(0);
    } else {
      // Step 5: Demonstrate 0° (vertical) -> 90° (horizontal) swivel adjustment + live user controls
      partObjects.forEach((obj) => {
        obj.visible = true;
      });
      dimensionsGroup.visible = state.showDimensions;

      if (p < 0.995) {
        // Animate smoothly from 0° -> 90° -> back to user target angle during playback
        const demoRad =
          p < 0.55
            ? smoothWindow(p, 0.05, 0.52) * (Math.PI / 2)
            : lerp(Math.PI / 2, userAngleRad, smoothWindow(p, 0.58, 0.98));
        setHoopRotationRad(demoRad);
      } else {
        setHoopRotationRad(userAngleRad);
      }
    }

    // Keep dynamic callout anchors synced with live part positions
    dynamicAnchors[0] = [leftBaseGroup.position.x, 56, 0];
    dynamicAnchors[1] = [rightBaseGroup.position.x, 56, 0];
    dynamicAnchors[2] = [leftPole.root.position.x, 1080, 0];
    dynamicAnchors[3] = [rightPole.root.position.x, 1080, 0];
    dynamicAnchors[4] = [
      upperLeftClip.position.x,
      upperLeftClip.position.y,
      upperLeftClip.position.z + 22,
    ];
    dynamicAnchors[5] = [
      crossbarGroup.position.x,
      crossbarGroup.position.y,
      crossbarGroup.position.z,
    ];
    dynamicAnchors[6] = [
      lowerRight.clip.position.x - 28,
      lowerRight.clip.position.y,
      0,
    ];
    const effectiveAngle = hoopGroup.rotation.x;
    dynamicAnchors[7] = [
      hoopGroup.position.x,
      hoopGroup.position.y + Math.cos(effectiveAngle) * HOOP_OUTER_R_MM,
      hoopGroup.position.z + Math.sin(effectiveAngle) * HOOP_OUTER_R_MM,
    ];
  };

  const setHighlight = (indices: number[]) => {
    const activeSet = new Set(indices);
    for (let i = 0; i < partHighlightMats.length; i++) {
      const isActive = activeSet.has(i);
      const mats = partHighlightMats[i];
      for (let m = 0; m < mats.length; m++) {
        if (isActive) {
          mats[m].emissive.setHex(0x006d5b);
          mats[m].emissiveIntensity = 0.2;
        } else {
          mats[m].emissive.setHex(0x000000);
          mats[m].emissiveIntensity = 0;
        }
      }
    }
  };

  const getLabelWorldPosition = (
    partIndex: number,
    out: THREE.Vector3
  ): boolean => {
    const obj = partObjects[partIndex];
    if (!obj || !obj.visible) return false;
    const anchor = dynamicAnchors[partIndex];
    if (!anchor) return false;
    out.set(anchor[0], anchor[1], anchor[2]);
    return true;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    void gapBadgeTex;
  };

  // Initial pose
  updatePose({
    stepIndex: 0,
    progress: 1,
    exploded: false,
    focusId: null,
    motionPosition: 0,
    complexInspectionState: DEFAULT_COMPLEX_INSPECTION_STATE,
  });

  return {
    root,
    partObjects,
    interactiveMeshes,
    shadowPlane,
    updatePose,
    setHighlight,
    getLabelWorldPosition,
    dispose,
  };
}

export const complexInspectionKit: PropKitDefinition = {
  id: 'complex-inspection',
  code: '组件 04',
  name: '复杂巡检道具',
  shortName: '复杂巡检道具',
  subtitle: '拧接竖杆、插稳底座，卡装横杆与红圆环',
  deliveryMode: '快插拼装',
  material: '标志杆与圆环',
  dimensions: '门架与圆环',
  partCount: 10,
  stepCount: STEPS.length,
  summary: '拧接两根竖杆插入底座，再用 4 个卡扣依次装好横杆与可翻转红圆环。',
  usageNote: '卡扣免工具按压安装，圆环可随时切换垂直或水平方向。',
  defaultFrustumSize: 1920,
  explodedFrustumSize: 2360,
  defaultCamera: DEFAULT_CAMERA,
  topCamera: TOP_CAMERA,
  focusViews: FOCUS_VIEWS,
  parts: PARTS_META,
  partGroups: PART_GROUPS,
  steps: STEPS,
  supportsExploded: true,
  supportsComplexInspectionDemo: true,
  supportsShippingPartsModal: true,
  buildScene: buildComplexInspectionScene,
};
