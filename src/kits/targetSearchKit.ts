import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import headUrl from './qisheng/head.stl?url&inline';
import sleeveUrl from './qisheng/sleeve.stl?url&inline';
import plateUrl from './qisheng/plate.stl?url&inline';
import type {
  BuiltKitScene,
  CameraPreset,
  PoseUpdateContext,
  PropKitDefinition,
  PropPartGroup,
  PropPartMeta,
  PropStepDefinition,
  TargetSearchInteractiveState,
} from './types';

export const TARGET_LETTER_OPTIONS = ['R', 'C'] as const;
export const TARGET_DIGIT_OPTIONS = ['1', '2', '3'] as const;

export const BAR_MIN_HEIGHT_MM = 600;
export const BAR_MAX_HEIGHT_MM = 900;

export const DEFAULT_TARGET_SEARCH_STATE: TargetSearchInteractiveState = {
  barHeightMm: 750,
  leftSlideMm: -210,
  rightSlideMm: 195,
  leftOrientation: 'vertical',
  rightOrientation: 'horizontal',
  leftOrientBlend: 0,
  rightOrientBlend: 1,
  leftSymbol: 'R',
  rightSymbol: '2',
};

const BAR_LENGTH_MM = 800;
const BAR_SIZE_MM = 20;
const BAR_WALL_MM = 1.8;
// 横杆固定头.STL: 24 mm socket below a 24 mm square head.
const BAR_OFFSET_FROM_TRIPOD_TOP_MM = 36;
const SLEEVE_HALF = 12;
const PLATE_SIZE = 100;
const PLATE_THICKNESS = 2;
const MAGNET_RADIUS = 5;
const SLEEVE_RECESS = 1;
const PLATE_RECESS = 1.5;
const DETACHED_GAP = 104;
export const MAGNET_FOCUS = 'magnetic-mount';
export const SLEEVE_SEATED_PROGRESS = 0.55;
const LEG_LENGTH_MM = 550;
const HUB_RADIUS_MM = 26;

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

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
 * Crisp high-contrast target plate front texture (100x100mm white face with bold Heiti character,
 * corresponding to official rule: 黑体，字号不小于300).
 */
function createTargetFaceTexture(
  symbol: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Pure white high-contrast card face
    ctx.fillStyle = '#fcfdfc';
    ctx.fillRect(0, 0, size, size);

    // Thin edge outline so the 100x100mm card perimeter reads crisply against white workshop background
    ctx.strokeStyle = '#cfd8d2';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    // Official rule: 黑体 (Heiti), 字号不小于 300 (large bold glyph filling ~78% of 100mm card height)
    ctx.fillStyle = '#111413';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      '700 392px "SimHei", "Heiti SC", "STHeiti", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(symbol, size / 2, size / 2 + 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return tex;
}

/**
 * Soft contact shadow texture under the 3 splayed tripod feet and spare boards.
 */
function createTripodShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      14,
      size / 2,
      size / 2,
      size * 0.46
    );
    grad.addColorStop(0, 'rgba(22, 34, 30, 0.24)');
    grad.addColorStop(0.55, 'rgba(22, 34, 30, 0.11)');
    grad.addColorStop(1, 'rgba(22, 34, 30, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build the hollow 800mm x 20mm x 20mm square tube geometry (runs along X from -400 to +400).
 */
function createHollowSquareTubeGeometry(): THREE.ExtrudeGeometry {
  const half = BAR_SIZE_MM / 2;
  const r = 1.4;
  const outer = new THREE.Shape();
  outer.moveTo(-half + r, -half);
  outer.lineTo(half - r, -half);
  outer.quadraticCurveTo(half, -half, half, -half + r);
  outer.lineTo(half, half - r);
  outer.quadraticCurveTo(half, half, half - r, half);
  outer.lineTo(-half + r, half);
  outer.quadraticCurveTo(-half, half, -half, half - r);
  outer.lineTo(-half, -half + r);
  outer.quadraticCurveTo(-half, -half, -half + r, -half);

  const innerHalf = half - BAR_WALL_MM;
  const hole = new THREE.Path();
  hole.moveTo(-innerHalf, -innerHalf);
  hole.lineTo(innerHalf, -innerHalf);
  hole.lineTo(innerHalf, innerHalf);
  hole.lineTo(-innerHalf, innerHalf);
  hole.closePath();
  outer.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(outer, {
    depth: BAR_LENGTH_MM,
    bevelEnabled: false,
    curveSegments: 6,
  });
  // Extrude is along +Z -> center at Z=0 then rotate so tube runs along X
  geom.translate(0, 0, -BAR_LENGTH_MM / 2);
  geom.rotateY(Math.PI / 2);
  return geom;
}

// Bundle these small meshes so buildScene stays synchronous and offline.
function parsePart(dataUrl: string) {
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
  return new STLLoader().parse(bytes.buffer);
}

function createPlateGeometry() {
  // 目标搜索数字板.STL has its recessed back at z=2. Put it at local z=0
  // and map the artwork only to the flat face at +2.
  const plate = parsePart(plateUrl);
  plate.translate(-PLATE_SIZE / 2, -PLATE_SIZE / 2, -PLATE_THICKNESS);
  plate.rotateY(Math.PI);
  const pos = plate.getAttribute('position');
  const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
  const body: number[] = [];
  const front: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const isFront = plate.getAttribute('normal').getZ(i) > 0.99 &&
      pos.getZ(i) > PLATE_THICKNESS - 0.01;
    (isFront ? front : body).push(i, i + 1, i + 2);
    for (let j = i; j < i + 3; j++) {
      uv.setXY(j, pos.getX(j) / PLATE_SIZE + 0.5, pos.getY(j) / PLATE_SIZE + 0.5);
    }
  }
  plate.setAttribute('uv', uv);
  plate.setIndex([...body, ...front]);
  plate.addGroup(0, body.length, 0);
  plate.addGroup(body.length, front.length, 1);
  return plate;
}

const PARTS_META: PropPartMeta[] = [
  {
    index: 0,
    id: 'T1',
    name: '伸缩三脚架',
    groupIndex: 0,
    groupName: '伸缩三脚架',
    description: '用来支起横杆，高度可调（约 60–90cm）。',
    orientationHint: '三条腿撑开锁紧，底座中心对准地面虚线交叉点。',
    dimensionsText: '高度可调',
    anchor: [0, 480, 0],
  },
  {
    index: 1,
    id: 'B1',
    name: '白色方管横杆',
    groupIndex: 1,
    groupName: '白色方管横杆',
    description: '横杆中央的固定头连接方管和三脚架。',
    orientationHint: '固定头圆口朝下，横杆顺着地面虚线摆正。',
    dimensionsText: '20 × 20 mm 方管',
    anchor: [0, 750, 0],
  },
  {
    index: 2,
    id: 'M1',
    name: '左侧方套与字母卡（R / C）',
    groupIndex: 2,
    groupName: '磁吸方套与标靶卡',
    description: '方套从横杆左端套入，字母卡背面的圆片吸在方套上。',
    orientationHint: '竖放时吸在方套前面，字母朝前。',
    dimensionsText: '字母 R / C',
    anchor: [-210, 750, 24],
  },
  {
    index: 3,
    id: 'M2',
    name: '右侧方套与数字卡（1 / 2 / 3）',
    groupIndex: 2,
    groupName: '磁吸方套与标靶卡',
    description: '方套从横杆右端套入，数字卡背面的圆片吸在方套上。',
    orientationHint: '平放时吸在方套顶面，数字朝上。',
    dimensionsText: '数字 1 / 2 / 3',
    anchor: [195, 774, 0],
  },
  {
    index: 4,
    id: 'M3',
    name: '备用目标卡（R / C、1 / 2 / 3）',
    groupIndex: 2,
    groupName: '磁吸方套与标靶卡',
    description: '两张装在横杆上，另有三张备用。',
    orientationHint: '扶稳方套，取下原卡，将新卡背面的圆片对准方套磁吸点。',
    dimensionsText: '100 × 100 × 2 mm',
    anchor: [330, 100, -130],
  },
];

const PART_GROUPS: PropPartGroup[] = [
  {
    groupIndex: 0,
    name: '伸缩三脚架',
    codes: 'T1 · 1 套',
    description: '撑开立在地面，高度可调节。',
    partIndices: [0],
  },
  {
    groupIndex: 1,
    name: '白色方管横杆',
    codes: 'B1 · 1 根',
    description: '横杆长 80 cm，中间的固定头圆口朝下。',
    partIndices: [1],
  },
  {
    groupIndex: 2,
    name: '磁吸方套与标靶卡',
    codes: 'M1 / M2 / M3',
    description: '2 个四面磁吸方套，5 张标靶卡（R、C、1、2、3）。',
    partIndices: [2, 3, 4],
  },
];

const STEPS: PropStepDefinition[] = [
  {
    index: 0,
    title: '清点组件',
    summary: '核对三脚架、白色横杆、2 个磁吸方套和 5 张标靶卡。',
    highlightParts: [0, 1, 2, 3, 4],
    actions: [],
    tipTitle: '组装顺序',
    tip: '先支好三脚架、装好横杆，再从两端套入方套，吸上标靶卡。',
    durationMs: 1200,
    bodyMode: 'parts',
  },
  {
    index: 1,
    title: '支起三脚架并调高',
    summary: '撑开三脚架放稳，调好高度后锁紧。',
    highlightParts: [0],
    actions: [
      '完全撑开三条支腿并锁紧，底座中心对准地面虚线交叉点。',
      '上下拉伸中轴，把横杆高度调到约 60–90cm，拧紧锁扣。',
    ],
    tipTitle: '防倾倒提醒',
    tip: '先撑稳支腿再升高中轴，避免调高后歪斜或偏移。',
    focusId: 'tripod-head',
    focusLabel: '看三脚架顶部',
    durationMs: 2200,
    bodyMode: 'actions',
  },
  {
    index: 2,
    title: '装上白色横杆',
    summary: '把横杆中央的固定头套在三脚架顶部。',
    highlightParts: [1],
    actions: [
      '将固定头的圆口对准三脚架顶部，竖直放下横杆。',
      '微调横杆方向，让横杆顺着地面虚线摆正、保持水平。',
    ],
    tipTitle: '检查横杆位置',
    tip: '确认固定头已坐稳，点「顶视」检查横杆是否与地面虚线对齐。',
    focusId: 'adapter-mount',
    focusLabel: '看横杆固定头',
    durationMs: 2400,
    bodyMode: 'actions',
  },
  {
    index: 3,
    title: '套入方套，吸上标靶卡',
    summary: '方套沿方管滑动，标靶卡靠背面的圆片吸在方套上。',
    highlightParts: [2, 3, 4],
    actions: [
      '将两个方套的方孔分别对准横杆两端，套入后滑到所需位置。',
      '将卡背的圆片对准方套上的磁吸点，左边吸字母卡，右边吸数字卡。',
      '竖放时吸在前面，平放时吸在顶面。换卡或换方向时，扶住方套，先取下卡片再吸上。',
    ],
    tipTitle: '看清磁吸位置',
    tip: '点「看磁吸特写」查看卡背和方套上的两个圆片，再点播放看它们贴合。',
    focusId: MAGNET_FOCUS,
    focusLabel: '看磁吸特写',
    durationMs: 3600,
    bodyMode: 'actions',
  },
];

const DEFAULT_CAMERA: CameraPreset = {
  id: 'default',
  label: '整机等轴视角',
  target: [15, 495, 0],
  offset: [760, 380, 900],
  zoom: 1,
};

const TOP_CAMERA: CameraPreset = {
  id: 'top',
  label: '顶部俯视图（核对虚线投影）',
  target: [0, 560, 0],
  offset: [0, 1280, 90],
  zoom: 1.24,
};

const FOCUS_VIEWS: Record<string, CameraPreset> = {
  'tripod-head': {
    id: 'tripod-head',
    label: '三脚架顶部特写',
    target: [0, 720, 0],
    offset: [200, 105, 230],
    zoom: 1.05,
    frustumScale: 0.28,
  },
  'adapter-mount': {
    id: 'adapter-mount',
    label: '横杆固定头特写',
    target: [0, 738, 0],
    offset: [205, 55, 240],
    zoom: 1.05,
    frustumScale: 0.26,
  },
  [MAGNET_FOCUS]: {
    id: MAGNET_FOCUS,
    label: '方套与标靶卡磁吸特写',
    target: [-210, 750, DETACHED_GAP / 2],
    offset: [-210, 110, 135],
    frustumScale: 0.17,
  },
};

function buildTargetSearchScene(maxAnisotropy: number): BuiltKitScene {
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

  // Highlightable material registry per partIndex (0..4)
  const partHighlightMats: THREE.MeshStandardMaterial[][] = [[], [], [], [], []];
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

  // Shared procedural textures
  const shadowTex = trackTex(createTripodShadowTexture());

  // Cached procedural face textures for all selectable letters and digits
  const symbolTextures = new Map<string, THREE.CanvasTexture>();
  const getSymbolTexture = (sym: string): THREE.CanvasTexture => {
    const existing = symbolTextures.get(sym);
    if (existing) return existing;
    const created = trackTex(createTargetFaceTexture(sym, maxAnisotropy));
    symbolTextures.set(sym, created);
    return created;
  };
  // Pre-warm defaults + spares
  [...TARGET_LETTER_OPTIONS, ...TARGET_DIGIT_OPTIONS].forEach((sym) =>
    getSymbolTexture(sym)
  );

  // Subtle line edge material for crisp engineering readability on white parts
  const subtleEdgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x62736d,
      transparent: true,
      opacity: 0.38,
    })
  );

  // Ground contact shadow plane (soft radial pool beneath tripod footprint)
  const shadowPlaneGeo = trackGeo(new THREE.PlaneGeometry(760, 760));
  const shadowPlaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.4;
  root.add(shadowPlane);

  // Official Field Floor Reference: Black dashed crosshair lines (黑色虚线交叉点)
  // 横杆垂直投影于黑色虚线上，底座中心与交叉点重合
  const dashedLineMat = trackMat(
    new THREE.LineDashedMaterial({
      color: 0x1b2220,
      dashSize: 26,
      gapSize: 18,
      transparent: true,
      opacity: 0.68,
    })
  );
  const floorLineXGeo = trackGeo(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-480, 0.9, 0),
      new THREE.Vector3(480, 0.9, 0),
    ])
  );
  const floorLineX = new THREE.Line(floorLineXGeo, dashedLineMat);
  floorLineX.computeLineDistances();
  root.add(floorLineX);

  const floorLineZGeo = trackGeo(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.9, -360),
      new THREE.Vector3(0, 0.9, 360),
    ])
  );
  const floorLineZ = new THREE.Line(floorLineZGeo, dashedLineMat);
  floorLineZ.computeLineDistances();
  root.add(floorLineZ);

  // Subtle center crosshair ring marking the intersection point under tripod center
  const centerRingGeo = trackGeo(new THREE.RingGeometry(11, 14.5, 28));
  const centerRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x1b2220,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  const centerRing = new THREE.Mesh(centerRingGeo, centerRingMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 1.0;
  root.add(centerRing);

  // =========================================================================
  // COMPONENT 0 (T1): 落地伸缩三脚架
  // =========================================================================
  const tripodGroup = new THREE.Group();
  root.add(tripodGroup);

  const tripodBlackAlumMat = createPartMat(0, {
    color: 0x262c30,
    roughness: 0.42,
    metalness: 0.62,
  });
  const tripodMattePlasticMat = createPartMat(0, {
    color: 0x1b2024,
    roughness: 0.78,
    metalness: 0.08,
  });
  const tripodRubberMat = createPartMat(0, {
    color: 0x15181a,
    roughness: 0.92,
    metalness: 0.02,
  });
  const tripodSteelMat = createPartMat(0, {
    color: 0xd8dee2,
    roughness: 0.22,
    metalness: 0.92,
  });

  // Spider Hub + outer guide tube assembly (moves vertically slightly as legs fold/unfold)
  const spiderHubGroup = new THREE.Group();
  tripodGroup.add(spiderHubGroup);

  // Main spider casting
  const spiderBody = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(28, 30, 42, 24)),
      tripodMattePlasticMat
    ),
    0
  );
  spiderHubGroup.add(spiderBody);

  // Center lower guide tube (where the spreader ring slides)
  const lowerGuideTube = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(14, 14, 240, 20)),
      tripodBlackAlumMat
    ),
    0
  );
  lowerGuideTube.position.y = -132;
  spiderHubGroup.add(lowerGuideTube);

  // Bottom rubber cap on guide tube
  const guideCap = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(15, 14, 12, 20)),
      tripodRubberMat
    ),
    0
  );
  guideCap.position.y = -254;
  spiderHubGroup.add(guideCap);

  // Spider side locking knob (for center column)
  const hubKnobStem = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(6, 6, 22, 16)),
      tripodSteelMat
    ),
    0
  );
  hubKnobStem.rotation.z = Math.PI / 2;
  hubKnobStem.position.set(34, 4, 0);
  spiderHubGroup.add(hubKnobStem);

  const hubKnobHead = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(13, 12, 14, 18)),
      tripodMattePlasticMat
    ),
    0
  );
  hubKnobHead.rotation.z = Math.PI / 2;
  hubKnobHead.position.set(46, 4, 0);
  spiderHubGroup.add(hubKnobHead);

  // Spreader sliding collar
  const spreaderCollar = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(21, 21, 26, 20)),
      tripodMattePlasticMat
    ),
    0
  );
  tripodGroup.add(spreaderCollar);

  // 3 Articulated Telescoping Legs + 3 Spreader Struts
  const legAngles = [
    Math.PI / 6, // front-right
    Math.PI / 6 + (Math.PI * 2) / 3, // front-left
    Math.PI / 6 + (Math.PI * 4) / 3, // rear
  ];

  const legPivotGroups: THREE.Group[] = [];
  const spreaderStrutMeshes: THREE.Mesh[] = [];

  const upperLegGeo = trackGeo(new THREE.CylinderGeometry(11.5, 10.5, 285, 18));
  const legCollarGeo = trackGeo(new THREE.CylinderGeometry(14.5, 14.5, 28, 18));
  const lowerLegGeo = trackGeo(new THREE.CylinderGeometry(8.5, 7.8, 256, 16));
  const footGeo = trackGeo(new THREE.CylinderGeometry(9.5, 14, 18, 18));
  const legBracketGeo = trackGeo(new THREE.BoxGeometry(16, 24, 22));
  const strutUnitGeo = trackGeo(new THREE.CylinderGeometry(4.5, 4.5, 1, 12));

  legAngles.forEach((angle) => {
    // Mounting clevis on spider hub
    const clevis = registerInteractive(
      new THREE.Mesh(legBracketGeo, tripodMattePlasticMat),
      0
    );
    clevis.position.set(
      Math.cos(angle) * HUB_RADIUS_MM,
      -4,
      Math.sin(angle) * HUB_RADIUS_MM
    );
    clevis.rotation.y = -angle;
    spiderHubGroup.add(clevis);

    // Pivot group positioned at the clevis joint (updated dynamically with hubY)
    const legYawGroup = new THREE.Group();
    legYawGroup.rotation.y = -angle;
    tripodGroup.add(legYawGroup);

    const legTiltGroup = new THREE.Group();
    legTiltGroup.position.set(HUB_RADIUS_MM, 0, 0);
    legYawGroup.add(legTiltGroup);
    legPivotGroups.push(legTiltGroup);

    // Leg geometry extends downward along -Y from pivot (0 to -LEG_LENGTH_MM = -550)
    const upperTube = registerInteractive(
      new THREE.Mesh(upperLegGeo, tripodBlackAlumMat),
      0
    );
    upperTube.position.y = -142.5;
    legTiltGroup.add(upperTube);

    // Mid flip-lock clamp collar
    const clampCollar = registerInteractive(
      new THREE.Mesh(legCollarGeo, tripodMattePlasticMat),
      0
    );
    clampCollar.position.y = -285;
    legTiltGroup.add(clampCollar);

    // Lower telescoping section
    const lowerTube = registerInteractive(
      new THREE.Mesh(lowerLegGeo, tripodBlackAlumMat),
      0
    );
    lowerTube.position.y = -414;
    legTiltGroup.add(lowerTube);

    // Anti-slip rubber foot at bottom (-LEG_LENGTH_MM = -550)
    const foot = registerInteractive(
      new THREE.Mesh(footGeo, tripodRubberMat),
      0
    );
    foot.position.y = -(LEG_LENGTH_MM - 9);
    legTiltGroup.add(foot);

    // Spreader strut connecting collar to leg midpoint
    const strut = registerInteractive(
      new THREE.Mesh(strutUnitGeo, tripodBlackAlumMat),
      0
    );
    tripodGroup.add(strut);
    spreaderStrutMeshes.push(strut);
  });

  // Extendable center column and mounting head (origin at top rubber pad y = 0 in local space)
  const centerColumnGroup = new THREE.Group();
  tripodGroup.add(centerColumnGroup);

  const columnTube = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(11.5, 11.5, 420, 22)),
      tripodBlackAlumMat
    ),
    0
  );
  columnTube.position.y = -220;
  centerColumnGroup.add(columnTube);

  // Upper locking collar below mounting platform
  const headNeck = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(18, 15, 22, 22)),
      tripodMattePlasticMat
    ),
    0
  );
  headNeck.position.y = -20;
  centerColumnGroup.add(headNeck);

  // Knurled locking disc & mounting platform (top flush at local y = 0)
  const mountPlatform = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(24, 24, 9, 28)),
      tripodMattePlasticMat
    ),
    0
  );
  mountPlatform.position.y = -5.5;
  centerColumnGroup.add(mountPlatform);

  // Rubber anti-slip friction pad (top flush at local y = 0)
  const mountPad = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(21, 21, 1.4, 28)),
      tripodRubberMat
    ),
    0
  );
  mountPad.position.y = -0.7;
  centerColumnGroup.add(mountPad);

  // Illustrative tripod spigot inside the Ø18 socket. No tripod STL was supplied.
  const spigot = registerInteractive(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(9, 9, 24, 40)), tripodSteelMat),
    0
  );
  spigot.position.y = 12;
  centerColumnGroup.add(spigot);

  // B1: 800 mm tube and 横杆固定头.STL with its socket facing down.
  const barAssemblyGroup = new THREE.Group();
  root.add(barAssemblyGroup);

  const whiteTubeMat = createPartMat(1, {
    color: 0xe7edec,
    roughness: 0.28,
    metalness: 0.0,
  });
  const adapterWhiteMat = createPartMat(1, {
    color: 0xf0f3f0,
    roughness: 0.56,
    metalness: 0.04,
  });
  const tubeGeo = trackGeo(createHollowSquareTubeGeometry());
  const tubeMesh = registerInteractive(new THREE.Mesh(tubeGeo, whiteTubeMat), 1);
  tubeMesh.position.y = BAR_OFFSET_FROM_TRIPOD_TOP_MM;
  barAssemblyGroup.add(tubeMesh);

  const tubeEdges = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(tubeGeo, 28)),
    subtleEdgeMat
  );
  tubeMesh.add(tubeEdges);

  const adapterGeo = trackGeo(parsePart(headUrl));
  adapterGeo.translate(-12, -12, -48);
  adapterGeo.rotateX(Math.PI / 2);
  const adapterMesh = registerInteractive(
    new THREE.Mesh(adapterGeo, adapterWhiteMat),
    1
  );
  barAssemblyGroup.add(adapterMesh);

  const adapterEdges = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(adapterGeo, 28)),
    subtleEdgeMat
  );
  adapterMesh.add(adapterEdges);

  // 目标搜索.STL: rotate the 20 × 20 through-bore from Y onto the bar's X axis.
  const sleeveGeo = trackGeo(parsePart(sleeveUrl));
  sleeveGeo.translate(-SLEEVE_HALF, -SLEEVE_HALF, -SLEEVE_HALF);
  sleeveGeo.rotateZ(-Math.PI / 2);
  const sleeveEdges = trackGeo(new THREE.EdgesGeometry(sleeveGeo, 28));
  const plateGeo = trackGeo(createPlateGeometry());
  const plateEdges = trackGeo(new THREE.EdgesGeometry(plateGeo, 28));
  const makeDisc = (depth: number) =>
    trackGeo(new THREE.CylinderGeometry(MAGNET_RADIUS, MAGNET_RADIUS, depth, 48));
  const sleeveDisc = makeDisc(SLEEVE_RECESS);
  const plateDisc = makeDisc(PLATE_RECESS);
  const magnetMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x576877, metalness: 0.48, roughness: 0.32,
  }));

  // Mounted and spare cards share the same recessed back and flush insert.
  function makeCard(partIndex: number, symbol: string) {
    const group = new THREE.Group();
    const back = createPartMat(partIndex, { color: 0xe9efef, roughness: 0.68 });
    const face = createPartMat(partIndex, { map: getSymbolTexture(symbol), roughness: 0.62 });
    group.add(registerInteractive(new THREE.Mesh(plateGeo, [back, face]), partIndex));
    group.add(new THREE.LineSegments(plateEdges, subtleEdgeMat));
    const disc = registerInteractive(new THREE.Mesh(plateDisc, magnetMat), partIndex);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = PLATE_RECESS / 2;
    group.add(disc);
    return { group, face };
  }

  function buildTargetModule(partIndex: number, symbol: string) {
    const group = new THREE.Group();
    root.add(group);
    const shell = createPartMat(partIndex, { color: 0xf2f4f1, roughness: 0.52 });
    group.add(registerInteractive(new THREE.Mesh(sleeveGeo, shell), partIndex));
    group.add(new THREE.LineSegments(sleeveEdges, subtleEdgeMat));
    for (let i = 0; i < 4; i++) {
      const disc = registerInteractive(new THREE.Mesh(sleeveDisc, magnetMat), partIndex);
      disc.rotation.x = i * Math.PI / 2;
      disc.position.set(0, SLEEVE_HALF - SLEEVE_RECESS / 2, 0).applyEuler(disc.rotation);
      group.add(disc);
    }

    const pivot = new THREE.Group();
    const card = makeCard(partIndex, symbol);
    pivot.add(card.group);
    group.add(pivot);

    function positionCard(blend: number, separation = 0) {
      // Lift clear of the sleeve corners before turning, then seat normal to the new face.
      const lift = smoothWindow(blend, 0, 0.28) - smoothWindow(blend, 0.72, 1);
      pivot.rotation.x = -smoothWindow(blend, 0.28, 0.72) * Math.PI / 2;
      card.group.position.z = SLEEVE_HALF + separation + 40 * lift;
      // Reveal the rear insert, then straighten before contact.
      card.group.rotation.y = smoothWindow(separation, PLATE_SIZE / 2, DETACHED_GAP) * Math.PI / 2;
    }

    return {
      group,
      plate: card.group,
      positionCard,
      setSymbol(next: string) {
        if (next === symbol) return;
        symbol = next;
        card.face.map = getSymbolTexture(next);
      },
    };
  }

  const leftModule = buildTargetModule(2, DEFAULT_TARGET_SEARCH_STATE.leftSymbol);
  const rightModule = buildTargetModule(3, DEFAULT_TARGET_SEARCH_STATE.rightSymbol);

  const sparePlatesGroup = new THREE.Group();
  root.add(sparePlatesGroup);
  sparePlatesGroup.position.set(330, 0, -130);
  sparePlatesGroup.rotation.y = 0.7;
  const spares = ['C', '1', '3'].map((sym, i) => {
    const card = makeCard(4, sym);
    card.group.position.set((i - 1) * (PLATE_SIZE + 8), PLATE_SIZE / 2, 0);
    if (i === 2) card.group.rotation.y = Math.PI;
    sparePlatesGroup.add(card.group);
    return card;
  });

  // Helper to update tripod kinematics for a given leg fold (0 = folded, 1 = unfolded),
  // column extension (0..1), and target tripod top height (564..864 mm -> crossbar center 600..900 mm)
  const updateTripodKinematics = (
    unfoldT: number,
    columnExtT: number,
    targetTripodTopY: number
  ) => {
    const theta = lerp(0.16, 0.48, unfoldT); // leg tilt angle from vertical (rad)
    const hubY = LEG_LENGTH_MM * Math.cos(theta); // exact height so rubber feet ALWAYS sit flush at y = 0!
    spiderHubGroup.position.y = hubY;

    // Center column rises from compact stowed height to targetTripodTopY (564..864 mm)
    const stowedTopY = hubY + 62;
    const colTopY = lerp(stowedTopY, targetTripodTopY, columnExtT);
    centerColumnGroup.position.y = colTopY;

    // Spreader sliding collar sits cleanly along lower guide tube
    const collarY = hubY - lerp(225, 175, unfoldT);
    spreaderCollar.position.y = collarY;

    const strutAttachDist = 255; // distance down the leg from spider pivot
    legAngles.forEach((angle, i) => {
      const legTilt = legPivotGroups[i];
      const legYaw = legTilt.parent!;
      legYaw.position.y = hubY;
      legTilt.rotation.z = theta;

      // Connect spreader collar to leg midpoint cleanly
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      _tmpVecA.set(cosA * 18, collarY, sinA * 18);
      const legMidR = HUB_RADIUS_MM + strutAttachDist * Math.sin(theta);
      const legMidY = hubY - strutAttachDist * Math.cos(theta);
      _tmpVecB.set(cosA * legMidR, legMidY, sinA * legMidR);

      _tmpDir.subVectors(_tmpVecB, _tmpVecA);
      const len = _tmpDir.length();
      const strut = spreaderStrutMeshes[i];
      strut.position.copy(_tmpVecA).addScaledVector(_tmpDir, 0.5);
      strut.scale.set(1, Math.max(1, len), 1);
      strut.quaternion.setFromUnitVectors(_upAxis, _tmpDir.normalize());
    });
  };

  // Ordered part roots matching PARTS_META indices (0..4)
  const partObjects: THREE.Object3D[] = [
    tripodGroup,
    barAssemblyGroup,
    leftModule.group,
    rightModule.group,
    sparePlatesGroup,
  ];

  // Dynamic anchor offsets (tracks moving height & left/right sliders cleanly!)
  const dynamicAnchors: [number, number, number][] = PARTS_META.map((p) => [
    ...p.anchor,
  ]);

  const updatePose = (ctx: PoseUpdateContext) => {
    const state = ctx.targetSearchState ?? DEFAULT_TARGET_SEARCH_STATE;
    leftModule.setSymbol(state.leftSymbol);
    rightModule.setSymbol(state.rightSymbol);

    // Keep the 3 spare floor cards strictly conserved as the remaining unused cards from {R, C} & {1, 2, 3}
    const unusedLetter = state.leftSymbol === 'R' ? 'C' : 'R';
    const unusedDigits = TARGET_DIGIT_OPTIONS.filter(
      (d) => d !== state.rightSymbol
    );
    const nextSpareSyms = [
      unusedLetter,
      unusedDigits[0] ?? '1',
      unusedDigits[1] ?? '3',
    ];
    spares.forEach((card, i) => {
      card.face.map = getSymbolTexture(nextSpareSyms[i]);
    });

    const barCenterY = THREE.MathUtils.clamp(
      state.barHeightMm,
      BAR_MIN_HEIGHT_MM,
      BAR_MAX_HEIGHT_MM
    );
    const tripodTopY = barCenterY - BAR_OFFSET_FROM_TRIPOD_TOP_MM;

    const leftX = THREE.MathUtils.clamp(state.leftSlideMm, -340, -85);
    const rightX = THREE.MathUtils.clamp(state.rightSlideMm, 85, 340);

    // Exploded view
    if (ctx.exploded) {
      tripodGroup.visible = true;
      barAssemblyGroup.visible = true;
      leftModule.group.visible = true;
      rightModule.group.visible = true;
      sparePlatesGroup.visible = true;

      updateTripodKinematics(1, 1, tripodTopY);

      const barLift = 145;
      barAssemblyGroup.position.set(0, tripodTopY + barLift, 0);
      barAssemblyGroup.rotation.set(0, 0, 0);

      leftModule.group.position.set(-465, barCenterY + barLift, 0);
      leftModule.group.rotation.set(0, 0, 0);
      leftModule.positionCard(state.leftOrientBlend, DETACHED_GAP);

      rightModule.group.position.set(465, barCenterY + barLift, 0);
      rightModule.group.rotation.set(0, 0, 0);
      rightModule.positionCard(state.rightOrientBlend, DETACHED_GAP);

      dynamicAnchors[0] = [0, 480, 0];
      dynamicAnchors[1] = [0, barCenterY + barLift, 0];
      shadowPlane.scale.setScalar(1);
      return;
    }

    // Normal step-by-step assembly & interactive demo
    const step = ctx.stepIndex;
    const p = clamp01(ctx.progress);

    if (step === 0) {
      // Step 1: Complete assembled overview + spare boards
      tripodGroup.visible = true;
      barAssemblyGroup.visible = true;
      leftModule.group.visible = true;
      rightModule.group.visible = true;
      sparePlatesGroup.visible = true;

      updateTripodKinematics(1, 1, tripodTopY);
      barAssemblyGroup.position.set(0, tripodTopY, 0);
      barAssemblyGroup.rotation.set(0, 0, 0);

      leftModule.group.position.set(leftX, barCenterY, 0);
      leftModule.positionCard(state.leftOrientBlend, 0);

      rightModule.group.position.set(rightX, barCenterY, 0);
      rightModule.positionCard(state.rightOrientBlend, 0);
      shadowPlane.scale.setScalar(1);
    } else if (step === 1) {
      // Step 2: Unfold tripod legs (0..0.55) then extend telescoping center column (0.45..1.0)
      tripodGroup.visible = true;
      barAssemblyGroup.visible = false;
      leftModule.group.visible = false;
      rightModule.group.visible = false;
      sparePlatesGroup.visible = false;

      const unfoldT = smoothWindow(p, 0, 0.58);
      const colExtT = smoothWindow(p, 0.42, 1.0);
      updateTripodKinematics(unfoldT, colExtT, tripodTopY);
      shadowPlane.scale.setScalar(lerp(0.55, 1.0, unfoldT));
    } else if (step === 2) {
      // Lower the central socket onto the tripod.
      tripodGroup.visible = true;
      barAssemblyGroup.visible = true;
      leftModule.group.visible = false;
      rightModule.group.visible = false;
      sparePlatesGroup.visible = false;

      updateTripodKinematics(1, 1, tripodTopY);
      shadowPlane.scale.setScalar(1);

      const liftY = 165 * (1 - smoothWindow(p, 0, 1));
      barAssemblyGroup.position.set(0, tripodTopY + liftY, 0);
      barAssemblyGroup.rotation.set(0, 0, 0);
    } else {
      // Slide on the empty sleeves, then bring each plate up to its magnet.
      tripodGroup.visible = true;
      barAssemblyGroup.visible = true;
      leftModule.group.visible = true;
      rightModule.group.visible = true;
      sparePlatesGroup.visible = true;

      updateTripodKinematics(1, 1, tripodTopY);
      barAssemblyGroup.position.set(0, tripodTopY, 0);
      barAssemblyGroup.rotation.set(0, 0, 0);
      shadowPlane.scale.setScalar(1);

      const seated = SLEEVE_SEATED_PROGRESS;
      const leftSlide = easeOutCubic(smoothWindow(p, 0, seated - 0.1));
      const rightSlide = easeOutCubic(smoothWindow(p, 0.1, seated));
      const leftGap = DETACHED_GAP * (1 - smoothWindow(p, seated, 0.9));
      const rightGap = DETACHED_GAP * (1 - smoothWindow(p, seated + 0.1, 1));
      leftModule.group.position.set(lerp(-455, leftX, leftSlide), barCenterY, 0);
      rightModule.group.position.set(lerp(455, rightX, rightSlide), barCenterY, 0);
      leftModule.positionCard(state.leftOrientBlend, leftGap);
      rightModule.positionCard(state.rightOrientBlend, rightGap);
    }

    // Update dynamic callout anchors to match current visible positions
    dynamicAnchors[0] = [0, 480, 0];
    dynamicAnchors[1] = [
      0,
      barAssemblyGroup.position.y + BAR_OFFSET_FROM_TRIPOD_TOP_MM,
      0,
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
          mats[m].emissiveIntensity = 0.22;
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
    if (partIndex === 2 || partIndex === 3) {
      // Follow a corner of the moving plate, keeping the symbol and magnet clear.
      const plate = partIndex === 2 ? leftModule.plate : rightModule.plate;
      plate.localToWorld(out.set(partIndex === 2 ? -44 : 44, 44, PLATE_THICKNESS));
      return true;
    }
    const anchor = dynamicAnchors[partIndex];
    if (!anchor) return false;
    out.set(anchor[0], anchor[1], anchor[2]);
    return true;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  // Initial pose
  updatePose({
    stepIndex: 0,
    progress: 1,
    exploded: false,
    focusId: null,
    motionPosition: 0,
    targetSearchState: DEFAULT_TARGET_SEARCH_STATE,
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

export const targetSearchKit: PropKitDefinition = {
  id: 'target-search',
  code: '组件 03',
  name: '目标搜索道具',
  shortName: '目标搜索道具',
  subtitle: '装好横杆，套入方套，吸上标靶卡',
  deliveryMode: '快拆架设',
  material: '三脚架与方管',
  dimensions: '高度可调',
  partCount: PARTS_META.length,
  stepCount: STEPS.length,
  summary: '将方套套在横杆上，标靶卡可吸在前面或顶面。',
  usageNote: '移动方套调节位置，取下标靶卡即可换卡或换面。',
  defaultFrustumSize: 1360,
  explodedFrustumSize: 1660,
  defaultCamera: DEFAULT_CAMERA,
  topCamera: TOP_CAMERA,
  focusViews: FOCUS_VIEWS,
  parts: PARTS_META,
  partGroups: PART_GROUPS,
  steps: STEPS,
  supportsExploded: true,
  supportsTargetSearchDemo: true,
  buildScene: buildTargetSearchScene,
};
