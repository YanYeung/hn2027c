import * as THREE from 'three';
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
const ADAPTER_HEIGHT_MM = 14;
const BAR_OFFSET_FROM_TRIPOD_TOP_MM = ADAPTER_HEIGHT_MM + BAR_SIZE_MM / 2; // 24 mm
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
 * Procedural pale birch/basswood plywood grain texture for the rear face of 10x10cm target plates
 * matching the real-world laser-cut plywood photos.
 */
function createPlywoodBackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    let seed = 823;
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const streak = Array.from({ length: 1024 }, () => rand() - 0.5);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const u = (y / size) * Math.PI * 2;
        const f =
          x +
          Math.sin(u + x * 0.018) * 3.5 +
          Math.cos(2 * u + x * 0.045) * 1.4;
        const nIdx = Math.max(0, Math.min(1023, Math.floor(f + 120)));
        const grain =
          streak[nIdx] * 14 +
          Math.sin(f * 0.16 + Math.sin(u) * 2.5) * 3.5 +
          Math.cos(f * 0.52) * 2 +
          (rand() - 0.5) * 7;

        img.data[idx] = Math.min(255, Math.max(0, 214 + grain));
        img.data[idx + 1] = Math.min(255, Math.max(0, 198 + grain));
        img.data[idx + 2] = Math.min(255, Math.max(0, 165 + grain));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle laser-scored center mounting guide frame (matches photo)
    ctx.strokeStyle = 'rgba(118, 78, 42, 0.32)';
    ctx.lineWidth = 2;
    const boxSize = size * 0.37;
    ctx.strokeRect(
      (size - boxSize) / 2,
      (size - boxSize) / 2,
      boxSize,
      boxSize
    );

    // Subtle darkened laser-cut perimeter edge
    ctx.strokeStyle = 'rgba(92, 62, 34, 0.38)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, size - 6, size - 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return tex;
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

/**
 * Build the white 3D-printed 4-sided female dovetail sleeve geometry (exact match to CAD Fig 1 & Photo 2).
 * Cross-section lies in YZ (40x40mm outer, 20.6x20.6mm square bore, 4 trapezoidal dovetail channels),
 * extruded along X (length 44mm).
 */
function createFourSidedDovetailSleeveGeometry(): THREE.ExtrudeGeometry {
  const half = 20; // 40mm outer profile
  const openHalf = 8.4; // outer mouth half-width = 16.8mm
  const innerHalf = 11.4; // wider undercut half-width = 22.8mm
  const depth = 6.2; // slot depth from outer wall
  const floor = half - depth; // 13.8mm from center

  // Build 4-sided perimeter clockwise starting from top-left corner (-20, +20)
  const pts: [number, number][] = [
    // Top face (+Y) with female dovetail groove
    [-half, half],
    [-openHalf, half],
    [-innerHalf, floor],
    [innerHalf, floor],
    [openHalf, half],
    [half, half],
    // Right face (+Z in 2D X) with female dovetail groove
    [half, openHalf],
    [floor, innerHalf],
    [floor, -innerHalf],
    [half, -openHalf],
    [half, -half],
    // Bottom face (-Y) with female dovetail groove
    [openHalf, -half],
    [innerHalf, -floor],
    [-innerHalf, -floor],
    [-openHalf, -half],
    [-half, -half],
    // Left face (-Z in 2D X) with female dovetail groove
    [-half, -openHalf],
    [-floor, -innerHalf],
    [-floor, innerHalf],
    [-half, openHalf],
  ];

  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  // Center 20.6 x 20.6 mm square bore for the 20mm tube
  const bore = 10.3;
  const hole = new THREE.Path();
  hole.moveTo(-bore, -bore);
  hole.lineTo(bore, -bore);
  hole.lineTo(bore, bore);
  hole.lineTo(-bore, bore);
  hole.closePath();
  shape.holes.push(hole);

  const lengthX = 44;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.4,
    bevelSegments: 2,
  });

  // Currently extruded along +Z (0..44), 2D X -> world X, 2D Y -> world Y.
  // Rotate +90° around Y so extrusion runs along X (-22..+22), and 2D X maps cleanly to Z!
  geom.translate(0, 0, -lengthX / 2);
  geom.rotateY(Math.PI / 2);
  return geom;
}

/**
 * Build the white 3D-printed male dovetail slider glued to the center back of each 100x100mm plywood plate.
 * Matches real photo 1 (flange with V-notch + trapezoidal raised dovetail block).
 */
function createMaleDovetailGeometry(): {
  flangeGeo: THREE.ExtrudeGeometry;
  tongueGeo: THREE.ExtrudeGeometry;
} {
  // Base flange: 36 x 36 mm with chamfered corners and bottom triangular V-notch
  const fw = 18;
  const c = 1.6;
  const flangeShape = new THREE.Shape();
  flangeShape.moveTo(-fw + c, -fw);
  flangeShape.lineTo(-2.6, -fw);
  flangeShape.lineTo(0, -fw + 3.2); // V-notch alignment mark
  flangeShape.lineTo(2.6, -fw);
  flangeShape.lineTo(fw - c, -fw);
  flangeShape.lineTo(fw, -fw + c);
  flangeShape.lineTo(fw, fw - c);
  flangeShape.lineTo(fw - c, fw);
  flangeShape.lineTo(-fw + c, fw);
  flangeShape.lineTo(-fw, fw - c);
  flangeShape.lineTo(-fw, -fw + c);
  flangeShape.closePath();

  const flangeGeo = new THREE.ExtrudeGeometry(flangeShape, {
    depth: 2.4,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.25,
    bevelSegments: 2,
  });

  // Trapezoidal male dovetail tongue mating with female slot (extruded along X = 26mm)
  const tongueShape = new THREE.Shape();
  // Cross-section in YZ: narrow neck at Z=0 (half 7.9mm), wider tip at Z=-5.6mm (half 10.7mm)
  tongueShape.moveTo(-7.9, 0);
  tongueShape.lineTo(7.9, 0);
  tongueShape.lineTo(10.7, 5.6);
  tongueShape.lineTo(-10.7, 5.6);
  tongueShape.closePath();

  const tongueLen = 26;
  const tongueGeo = new THREE.ExtrudeGeometry(tongueShape, {
    depth: tongueLen,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  // Extrusion is along +Z -> center & align so tongue length runs along X, width along Y, protrusion along +Z
  tongueGeo.translate(0, 0, -tongueLen / 2);
  tongueGeo.rotateZ(Math.PI / 2);
  tongueGeo.rotateY(Math.PI / 2);
  // After rotateZ(+90°): original X -> +Y, original Y (0..5.6) -> -X.
  // After rotateY(+90°): -X -> +Z! So protrusion (0..5.6) is now along +Z, width along Y, length along X!

  return { flangeGeo, tongueGeo };
}

/**
 * Rounded rectangular white 1/4" adapter housing (64 x 26 x 14 mm) pre-installed on the 80cm bar.
 */
function createAdapterBlockGeometry(): THREE.ExtrudeGeometry {
  const hw = 32; // 64mm along X
  const hd = 13; // 26mm along Z
  const r = 2.4;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: ADAPTER_HEIGHT_MM - 0.8,
    bevelEnabled: true,
    bevelThickness: 0.4,
    bevelSize: 0.4,
    bevelSegments: 2,
  });
  // Extrude along +Z -> rotate -90° around X so depth goes upward along +Y (from 0 to 14)
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, 0.4, 0);
  return geom;
}

const PARTS_META: PropPartMeta[] = [
  {
    index: 0,
    id: 'T1',
    name: '落地伸缩三脚架',
    groupIndex: 0,
    groupName: '落地伸缩三脚架',
    description:
      '落地伸缩式三脚架，架设时底座中心与赛场黑色虚线交叉点重合，中轴可调节架空横杆离地高度至 600–900 mm（默认演示 750 mm），顶部带标准 1/4"-20 金属外螺纹螺柱。',
    orientationHint:
      '支腿与中撑完全张开锁紧，确保中轴投影正对地面黑色虚线交叉点后再升至 600–900 mm 工作高度。',
    dimensionsText: '架空高度 600–900 mm 可调 · 1/4"-20 接口',
    anchor: [0, 480, 0],
  },
  {
    index: 1,
    id: 'B1',
    name: '80cm 架空横杆（含预装 1/4" 转接模块）',
    groupIndex: 1,
    groupName: '80cm 架空横杆总成',
    description:
      '横截面 20×20 mm、长度 800 mm 的白色 PVC 塑料方管，底部中段出厂已预装白色矩形 1/4" 转接模块（双黑色固定螺钉 + 中心黄铜 1/4" 内螺纹螺母），旋紧后使横杆垂直投影与地面黑色虚线重合。',
    orientationHint:
      '转接模块朝下旋紧至三脚架 1/4" 螺柱，调平后使 800 mm 横杆沿黑色虚线方向水平摆放。',
    dimensionsText: '800 × 20 × 20 mm PVC 方管 · 预装 1/4" 铜螺母座',
    anchor: [0, 750, 0],
  },
  {
    index: 2,
    id: 'M1',
    name: '左侧字母标靶滑块组件（R 行 / C 列）',
    groupIndex: 2,
    groupName: '目标卡片滑块组件与备用卡',
    description:
      '由白色 3D 打印四面燕尾滑块座与 100×100 mm 椴木目标卡片（背面预粘贴白色燕尾公头）合并组成；卡片内容为字母 R（行）或 C（列）二选一，黑体且字号不小于 300，默认垂直固定。',
    orientationHint:
      '套入 20mm 方管后可沿横杆滑动定位；沿白色燕尾槽抽出转 90° 插入顶槽即可切换水平/垂直姿态。',
    dimensionsText: '卡片 100×100 mm · 字母 R(行)/C(列) 黑体 ≥300号',
    anchor: [-210, 750, 24],
  },
  {
    index: 3,
    id: 'M2',
    name: '右侧数字标靶滑块组件（1 / 2 / 3）',
    groupIndex: 2,
    groupName: '目标卡片滑块组件与备用卡',
    description:
      '同规格白色四面燕尾滑块座与 100×100 mm 椴木目标卡片合并组件；卡片内容为数字 1、2、3 三选一，黑体且字号不小于 300，默认水平固定于横杆上方。',
    orientationHint:
      '沿横杆右段滑动时避开中段 1/4" 转接座，可随时切换水平/垂直固定姿态及 1 / 2 / 3 数字卡片。',
    dimensionsText: '卡片 100×100 mm · 数字 1/2/3 黑体 ≥300号',
    anchor: [195, 774, 0],
  },
  {
    index: 4,
    id: 'M3',
    name: '备用可替换目标卡片组（C / 1 / 3）',
    groupIndex: 2,
    groupName: '目标卡片滑块组件与备用卡',
    description:
      '全套共含字母 R（行）/ C（列）与数字 1 / 2 / 3 共 5 张 100×100 mm 椴木目标卡片（黑体大字号），每张背面均预粘贴白色 3D 打印燕尾公头，赛场可随时抽换。',
    orientationHint:
      '抽换时沿燕尾槽平推即可无工具快拆，底板 V 形定位缺口便于对齐方向。',
    dimensionsText: '100 × 100 × 3 mm 椴木板 · 字母 R/C + 数字 1-2-3',
    anchor: [285, 65, 165],
  },
];

const PART_GROUPS: PropPartGroup[] = [
  {
    groupIndex: 0,
    name: '落地伸缩三脚架',
    codes: 'T1 · 1 套',
    description: '底座中心对准黑色虚线交叉点，中轴支持 600–900 mm 架空高度调节，顶配 1/4" 螺柱。',
    partIndices: [0],
  },
  {
    groupIndex: 1,
    name: '80cm 架空横杆总成',
    codes: 'B1 · 1 根',
    description: '20×20 mm、800 mm 长白色 PVC 塑料方管，中段预装白色 1/4" 黄铜螺母转接模块。',
    partIndices: [1],
  },
  {
    groupIndex: 2,
    name: '目标卡片滑块组件与备用卡',
    codes: 'M1 / M2 / M3',
    description: '白色燕尾滑块座 + 100×100 mm 椴木目标卡（字母 R/C 二选一、数字 1-2-3 三选一，黑体 ≥300 号）。',
    partIndices: [2, 3, 4],
  },
];

const STEPS: PropStepDefinition[] = [
  {
    index: 0,
    title: '第 1 步 · 套件清点与赛场规则总览',
    summary:
      '核对落地伸缩三脚架、预装 1/4" 转接模块的 80cm 20×20mm 架空横杆，以及 2 套标靶滑块组件与全套 R/C、1-2-3 目标卡片。',
    highlightParts: [0, 1, 2, 3, 4],
    actions: [],
    tipTitle: '赛场规格核对',
    tip: '架空横杆长 800 mm（20×20 mm 方管），离地高度 600–900 mm；2 张 100×100 mm 卡片分别为字母 R（行）/ C（列）二选一和数字 1-2-3 三选一（黑体，字号不小于 300）。',
    durationMs: 1200,
    bodyMode: 'parts',
  },
  {
    index: 1,
    title: '第 2 步 · 展开三脚架对准交叉点并调高',
    summary:
      '在“目标搜索”区域展开三脚架，使底座中心与地面黑色虚线交叉点重合，调节中轴使横杆离地高度处于 600–900 mm 范围内。',
    highlightParts: [0],
    actions: [
      '展开三脚架三条支腿与三角中撑，确保三脚架底座中心正对地面黑色虚线交叉点。',
      '调节伸缩中轴高度并锁紧旋钮，使后续安装的 80cm 横杆距离地面高度在 600–900 mm 之间（图示默认 750 mm）。',
      '检查云台顶部 1/4"-20 金属外螺纹螺柱垂直无松动、防滑橡胶垫平整。',
    ],
    tipTitle: '定位与防倾倒提示',
    tip: '请先将支腿中撑完全撑开锁紧再核对交叉点投影位置，避免调高后底座偏离黑色虚线中心。',
    focusId: 'tripod-head',
    focusLabel: '查看三脚架 1/4" 云台接口特写',
    durationMs: 2200,
    bodyMode: 'actions',
  },
  {
    index: 2,
    title: '第 3 步 · 旋紧 80cm 架空横杆并对齐虚线',
    summary:
      '将预装 1/4" 转接模块的 80cm 白色方管整体旋紧至三脚架 1/4" 螺柱，调平并使横杆垂直投影与地面黑色虚线重合。',
    highlightParts: [1],
    actions: [
      '将方管中段底部预装的白色 1/4" 黄铜螺母转接模块对准三脚架顶部 1/4" 螺柱，顺时针平稳旋紧。',
      '微调横杆水平旋转角度，从正上方核对 800 mm 横杆垂直投影完全落在地面黑色虚线上。',
      '锁紧云台止转环，轻摇横杆两端确认水平稳固无晃动。',
    ],
    tipTitle: '螺纹与投影校准',
    tip: '旋入黄铜 1/4" 螺母前先轻放找正牙口，切勿斜插硬拧；可点击底部“顶视”按钮直观核对横杆与地面黑色虚线的重合状态。',
    focusId: 'adapter-mount',
    focusLabel: '查看预装 1/4" 转接模块特写',
    durationMs: 2400,
    bodyMode: 'actions',
  },
  {
    index: 3,
    title: '第 4 步 · 套入目标卡片滑块并调试姿态',
    summary:
      '将左/右标靶滑块组件从横杆两端套入定位，按抽签要求选择字母 R（行）/ C（列）与数字 1-2-3 卡片，并可水平或垂直固定。',
    highlightParts: [2, 3, 4],
    actions: [
      '将左侧字母卡片滑块组件 M1（R/C 二选一，默认垂直 R）与右侧数字卡片滑块组件 M2（1-2-3 三选一，默认水平 2）从方管两端套入。',
      '沿 800 mm 横杆左右滑动调整两张卡片间距（避开中段 1/4" 转接模块），确认卡片朝向清晰无遮挡。',
      '如需切换水平或垂直固定姿态，沿白色四面燕尾滑块座抽出 100×100 mm 卡片转 90° 插回相邻燕尾槽即可，也可随时抽换备用卡片 M3。',
    ],
    tipTitle: '现场考题快速模拟',
    tip: '在下方控制栏可直接调节架空高度（600–900 mm）、滑块位置、水平/垂直姿态，以及切换字母 R（行）/ C（列）与数字 1 / 2 / 3 卡片组合。',
    focusId: 'dovetail-module',
    focusLabel: '查看白色燕尾滑块与标靶配合特写',
    durationMs: 2600,
    bodyMode: 'actions',
  },
];

const DEFAULT_CAMERA: CameraPreset = {
  id: 'default',
  label: '整机等轴视角',
  target: [15, 420, 0],
  offset: [760, 380, 900],
  zoom: 1.06,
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
    label: '三脚架 1/4" 云台接口特写',
    target: [0, 720, 0],
    offset: [200, 105, 230],
    zoom: 1.05,
    frustumScale: 0.28,
  },
  'adapter-mount': {
    id: 'adapter-mount',
    label: '方管预装 1/4" 转接模块特写',
    target: [0, 738, 0],
    offset: [205, 55, 240],
    zoom: 1.05,
    frustumScale: 0.26,
  },
  'dovetail-module': {
    id: 'dovetail-module',
    label: '白色燕尾滑块与标靶配合特写',
    target: [-210, 756, 12],
    offset: [-185, 95, 220],
    zoom: 1.02,
    frustumScale: 0.26,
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
  const plywoodBackTex = trackTex(createPlywoodBackTexture(maxAnisotropy));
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
  // COMPONENT 0 (T1): 落地伸缩三脚架 (Articulated legs, spreader, column, 1/4" stud)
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

  // Extendable Center Column + 1/4"-20 Mounting Head (origin at top rubber pad y = 0 in local space)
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

  // Stainless steel 1/4"-20 male threaded stud (protrudes from y = 0 to y = +10.5mm)
  const studCore = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.15, 3.15, 10.5, 20)),
      tripodSteelMat
    ),
    0
  );
  studCore.position.y = 5.25;
  centerColumnGroup.add(studCore);

  // Machined thread ridges along the 1/4" stud
  const threadRingGeo = trackGeo(new THREE.TorusGeometry(3.25, 0.36, 8, 20));
  for (let i = 0; i < 6; i++) {
    const ring = registerInteractive(
      new THREE.Mesh(threadRingGeo, tripodSteelMat),
      0
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.8 + i * 1.45;
    centerColumnGroup.add(ring);
  }

  // =========================================================================
  // COMPONENT 1 (B1): 80cm 白色 20×20mm 方管横梁（含预装 1/4" 转接模块）
  // Local origin at bottom center of 1/4" adapter block (seats flush at y = TRIPOD_TOP_Y_MM = 1150)
  // =========================================================================
  const barAssemblyGroup = new THREE.Group();
  root.add(barAssemblyGroup);

  const whiteTubeMat = createPartMat(1, {
    color: 0xf8faf8,
    roughness: 0.28,
    metalness: 0.0,
  });
  const adapterWhiteMat = createPartMat(1, {
    color: 0xf0f3f0,
    roughness: 0.56,
    metalness: 0.04,
  });
  const blackScrewMat = createPartMat(1, {
    color: 0x1c2023,
    roughness: 0.38,
    metalness: 0.72,
  });
  const brassNutMat = createPartMat(1, {
    color: 0xd4a441,
    roughness: 0.24,
    metalness: 0.9,
  });
  const darkThreadBoreMat = createPartMat(1, {
    color: 0x3b2f15,
    roughness: 0.75,
    metalness: 0.4,
  });

  // Hollow 800mm x 20mm x 20mm square tube (center at local y = ADAPTER_HEIGHT_MM + 10 = 24)
  const tubeGeo = trackGeo(createHollowSquareTubeGeometry());
  const tubeMesh = registerInteractive(new THREE.Mesh(tubeGeo, whiteTubeMat), 1);
  tubeMesh.position.y = ADAPTER_HEIGHT_MM + BAR_SIZE_MM / 2;
  barAssemblyGroup.add(tubeMesh);

  const tubeEdges = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(tubeGeo, 28)),
    subtleEdgeMat
  );
  tubeMesh.add(tubeEdges);

  // Pre-installed white rectangular 1/4" adapter block (local y = 0 .. 14)
  const adapterGeo = trackGeo(createAdapterBlockGeometry());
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

  // Brass 1/4"-20 heat-set threaded insert centered at bottom of adapter block (matches real photo 3)
  const brassCollar = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(5.6, 5.6, 10, 24)),
      brassNutMat
    ),
    1
  );
  brassCollar.position.y = 4.9;
  barAssemblyGroup.add(brassCollar);

  const brassRim = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.4, 1.15, 10, 24)),
      brassNutMat
    ),
    1
  );
  brassRim.rotation.x = Math.PI / 2;
  brassRim.position.y = 0.25;
  barAssemblyGroup.add(brassRim);

  const brassInnerBore = registerInteractive(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 10.6, 18)),
      darkThreadBoreMat
    ),
    1
  );
  brassInnerBore.position.y = 5.1;
  barAssemblyGroup.add(brassInnerBore);

  // Two black socket-head mounting screws flanking the brass insert at x = ±21 mm
  const screwHeadGeo = trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 2.2, 16));
  const screwRecessGeo = trackGeo(new THREE.CylinderGeometry(4.1, 4.1, 1.2, 16));
  [-21, 21].forEach((sx) => {
    const recess = registerInteractive(
      new THREE.Mesh(screwRecessGeo, adapterWhiteMat),
      1
    );
    recess.position.set(sx, 0.5, 0);
    barAssemblyGroup.add(recess);

    const screw = registerInteractive(
      new THREE.Mesh(screwHeadGeo, blackScrewMat),
      1
    );
    screw.position.set(sx, 0.9, 0);
    barAssemblyGroup.add(screw);
  });

  // =========================================================================
  // HELPER: Build combined Target Slider Module (M1 / M2)
  // Combines white 3D-printed 4-sided dovetail sleeve + 100x100mm basswood board
  // with pre-glued white male dovetail slider on the back.
  // =========================================================================
  const sleeveGeo = trackGeo(createFourSidedDovetailSleeveGeometry());
  const { flangeGeo, tongueGeo } = createMaleDovetailGeometry();
  trackGeo(flangeGeo);
  trackGeo(tongueGeo);

  const boardBoxGeo = trackGeo(new THREE.BoxGeometry(100, 100, 3));
  const sleeveLockHoleGeo = trackGeo(
    new THREE.CylinderGeometry(2.6, 2.6, 2.4, 16)
  );
  const sleeveEndStopGeo = trackGeo(new THREE.BoxGeometry(2.4, 18, 5.2));

  interface BuiltTargetSliderModule {
    group: THREE.Group;
    platePivot: THREE.Group;
    plateHolder: THREE.Group;
    frontFaceMat: THREE.MeshStandardMaterial;
    currentSymbol: string;
    setSymbol: (sym: string) => void;
    applyOrientationBlend: (blend: number, explodePull?: number) => void;
  }

  function buildTargetSliderModule(
    partIndex: number,
    initialSymbol: string
  ): BuiltTargetSliderModule {
    const moduleGroup = new THREE.Group();
    root.add(moduleGroup);

    const sleeveWhiteMat = createPartMat(partIndex, {
      color: 0xf2f4f1,
      roughness: 0.52,
      metalness: 0.03,
    });
    const holeDarkMat = createPartMat(partIndex, {
      color: 0x3b4441,
      roughness: 0.85,
      metalness: 0.1,
    });
    const woodEdgeMat = createPartMat(partIndex, {
      color: 0x6f4726,
      roughness: 0.92,
      metalness: 0.02,
    });
    const woodBackMat = createPartMat(partIndex, {
      map: plywoodBackTex,
      roughness: 0.84,
      metalness: 0.02,
    });
    const frontFaceMat = createPartMat(partIndex, {
      map: getSymbolTexture(initialSymbol),
      roughness: 0.62,
      metalness: 0.02,
    });

    // 1. White 3D-printed 4-sided dovetail sleeve centered on the 20mm square tube
    const sleeveMesh = registerInteractive(
      new THREE.Mesh(sleeveGeo, sleeveWhiteMat),
      partIndex
    );
    moduleGroup.add(sleeveMesh);

    const sleeveEdges = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(sleeveGeo, 24)),
      subtleEdgeMat
    );
    sleeveMesh.add(sleeveEdges);

    // Top positioning screw bore (matching CAD Fig 1 & Real Photo 2)
    const lockHole = registerInteractive(
      new THREE.Mesh(sleeveLockHoleGeo, holeDarkMat),
      partIndex
    );
    lockHole.position.set(0, 13.2, 0);
    moduleGroup.add(lockHole);

    // Subtle stop wall at -X end of front & top dovetail slots
    const frontStop = registerInteractive(
      new THREE.Mesh(sleeveEndStopGeo, sleeveWhiteMat),
      partIndex
    );
    frontStop.position.set(-20.4, 0, 16.5);
    moduleGroup.add(frontStop);

    const topStop = registerInteractive(
      new THREE.Mesh(sleeveEndStopGeo, sleeveWhiteMat),
      partIndex
    );
    topStop.rotation.x = Math.PI / 2;
    topStop.position.set(-20.4, 16.5, 0);
    moduleGroup.add(topStop);

    // 2. Pivot + Holder for the 100x100mm Basswood Target Board with pre-glued male dovetail
    // Pivot sits at (0, 0, 0) = center of 20mm bar inside the sleeve.
    // At rotation.x = 0 -> seated in +Z (vertical front face).
    // At rotation.x = -Math.PI/2 -> seated in +Y (horizontal top face, symbol upright facing +Y).
    const platePivot = new THREE.Group();
    moduleGroup.add(platePivot);

    const plateHolder = new THREE.Group();
    platePivot.add(plateHolder);

    // Build target board positioned in +Z local slot coordinates:
    // Male dovetail tongue runs from z = 14.2mm (slot floor) to z = 19.8mm (sleeve outer face)
    // White flange runs from z = 19.8mm to z = 22.2mm
    // 100x100x3mm basswood plywood board sits from z = 22.2mm to z = 25.2mm (center z = 23.7mm)
    const tongueMesh = registerInteractive(
      new THREE.Mesh(tongueGeo, sleeveWhiteMat),
      partIndex
    );
    // tongueGeo protrudes from z = 0 (narrow neck) to z = +5.6 (wider undercut tip).
    // Rotate 180° around Y so wider undercut sits INSIDE the sleeve at z = 14.3 and neck meets flange at z = 19.9!
    tongueMesh.rotation.y = Math.PI;
    tongueMesh.position.set(0, 0, 19.9);
    plateHolder.add(tongueMesh);

    const flangeMesh = registerInteractive(
      new THREE.Mesh(flangeGeo, sleeveWhiteMat),
      partIndex
    );
    flangeMesh.position.set(0, 0, 19.8);
    plateHolder.add(flangeMesh);

    const flangeEdges = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(flangeGeo, 28)),
      subtleEdgeMat
    );
    flangeMesh.add(flangeEdges);

    // 100x100x3mm laser-cut plywood board:
    // BoxGeometry material order: [+X, -X, +Y, -Y, +Z (front face), -Z (plywood back face)]
    const boardMesh = registerInteractive(
      new THREE.Mesh(boardBoxGeo, [
        woodEdgeMat,
        woodEdgeMat,
        woodEdgeMat,
        woodEdgeMat,
        frontFaceMat,
        woodBackMat,
      ]),
      partIndex
    );
    boardMesh.position.set(0, 0, 23.7);
    plateHolder.add(boardMesh);

    let currentSymbol = initialSymbol;
    const setSymbol = (sym: string) => {
      if (sym === currentSymbol) return;
      currentSymbol = sym;
      frontFaceMat.map = getSymbolTexture(sym);
      frontFaceMat.needsUpdate = true;
    };

    const applyOrientationBlend = (blend: number, explodePull = 0) => {
      const b = clamp01(blend);
      // 3-stage realistic dovetail slide-out -> 90° orbit -> slide-in kinematics!
      // Stage 1 (0 -> 0.30): slide out along +X by 42mm
      // Stage 2 (0.30 -> 0.70): rotate -90° around X from front (+Z) to top (+Y) while cleared
      // Stage 3 (0.70 -> 1.00): slide back along -X into top dovetail slot
      let slideX = 0;
      if (b < 0.3) {
        slideX = smoothWindow(b, 0, 0.3) * 42;
      } else if (b <= 0.7) {
        slideX = 42;
      } else {
        slideX = (1 - smoothWindow(b, 0.7, 1.0)) * 42;
      }
      const orbitT = smoothWindow(b, 0.28, 0.72);
      platePivot.rotation.x = -orbitT * (Math.PI / 2);
      plateHolder.position.set(slideX + explodePull, 0, 0);
    };

    return {
      group: moduleGroup,
      platePivot,
      plateHolder,
      frontFaceMat,
      currentSymbol,
      setSymbol,
      applyOrientationBlend,
    };
  }

  const leftModule = buildTargetSliderModule(
    2,
    DEFAULT_TARGET_SEARCH_STATE.leftSymbol
  );
  const rightModule = buildTargetSliderModule(
    3,
    DEFAULT_TARGET_SEARCH_STATE.rightSymbol
  );

  // =========================================================================
  // COMPONENT 4 (M3): 备用可替换标靶板组 (4 interchangeable 100x100mm plywood cards)
  // Placed neatly beside the tripod base on the bench floor
  // =========================================================================
  const sparePlatesGroup = new THREE.Group();
  root.add(sparePlatesGroup);

  const spareWoodEdgeMat = createPartMat(4, {
    color: 0x6f4726,
    roughness: 0.92,
    metalness: 0.02,
  });
  const spareWoodBackMat = createPartMat(4, {
    map: plywoodBackTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const spareDovetailMat = createPartMat(4, {
    color: 0xf2f4f1,
    roughness: 0.52,
    metalness: 0.03,
  });

  // Official remaining spare cards from {R, C, 1, 2, 3} -> display C, 1, 3 (with 3 rotated to show plywood back & pre-glued dovetail)
  const spareSpecs = [
    { sym: 'C', x: -46, z: -18, rotY: -0.22, flipped: false },
    { sym: '1', x: 4, z: 6, rotY: 0.04, flipped: false },
    // Third card rotated back-forward so user can see the natural plywood back & white pre-glued dovetail!
    { sym: '3', x: 56, z: 26, rotY: Math.PI - 0.34, flipped: true },
  ];

  const spareCardHolders: THREE.Group[] = [];
  const spareCardFaceMats: THREE.MeshStandardMaterial[] = [];
  const spareCurrentSyms: string[] = [];
  spareSpecs.forEach((spec) => {
    const holder = new THREE.Group();
    const faceMat = createPartMat(4, {
      map: getSymbolTexture(spec.sym),
      roughness: 0.62,
      metalness: 0.02,
    });
    spareCardFaceMats.push(faceMat);
    spareCurrentSyms.push(spec.sym);

    const board = registerInteractive(
      new THREE.Mesh(boardBoxGeo, [
        spareWoodEdgeMat,
        spareWoodEdgeMat,
        spareWoodEdgeMat,
        spareWoodEdgeMat,
        faceMat,
        spareWoodBackMat,
      ]),
      4
    );
    // Slight lean backward so each 100x100mm card stands naturally on its bottom edge (y = 50)
    board.position.y = 50;
    holder.add(board);

    // Pre-glued white male dovetail slider on rear face (-Z of board)
    const flange = registerInteractive(
      new THREE.Mesh(flangeGeo, spareDovetailMat),
      4
    );
    flange.rotation.y = Math.PI;
    flange.position.set(0, 50, -1.5);
    holder.add(flange);

    const tongue = registerInteractive(
      new THREE.Mesh(tongueGeo, spareDovetailMat),
      4
    );
    tongue.position.set(0, 50, -3.9);
    holder.add(tongue);

    holder.position.set(spec.x, 0, spec.z);
    holder.rotation.y = spec.rotY;
    holder.rotation.x = spec.flipped ? 0.14 : -0.14;
    sparePlatesGroup.add(holder);
    spareCardHolders.push(holder);
  });

  // Helper to update tripod kinematics for a given leg fold (0 = folded, 1 = unfolded),
  // column extension (0..1), and target tripod top height (576..876 mm -> crossbar center 600..900 mm)
  const updateTripodKinematics = (
    unfoldT: number,
    columnExtT: number,
    targetTripodTopY: number
  ) => {
    const theta = lerp(0.16, 0.48, unfoldT); // leg tilt angle from vertical (rad)
    const hubY = LEG_LENGTH_MM * Math.cos(theta); // exact height so rubber feet ALWAYS sit flush at y = 0!
    spiderHubGroup.position.y = hubY;

    // Center column rises from compact stowed height to targetTripodTopY (576..876 mm)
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
    for (let i = 0; i < spareCardFaceMats.length; i++) {
      const sym = nextSpareSyms[i];
      if (sym && sym !== spareCurrentSyms[i]) {
        spareCurrentSyms[i] = sym;
        spareCardFaceMats[i].map = getSymbolTexture(sym);
        spareCardFaceMats[i].needsUpdate = true;
      }
    }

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
      leftModule.applyOrientationBlend(state.leftOrientBlend, 22);

      rightModule.group.position.set(465, barCenterY + barLift, 0);
      rightModule.group.rotation.set(0, 0, 0);
      rightModule.applyOrientationBlend(state.rightOrientBlend, 22);

      sparePlatesGroup.position.set(325, 0, 195);
      spareCardHolders.forEach((h, idx) => {
        h.position.x = -62 + idx * 62;
      });

      dynamicAnchors[0] = [0, 480, 0];
      dynamicAnchors[1] = [0, barCenterY + barLift, 0];
      dynamicAnchors[2] = [-465, barCenterY + barLift, 24];
      dynamicAnchors[3] = [465, barCenterY + barLift + 24, 0];
      dynamicAnchors[4] = [325, 65, 195];
      shadowPlane.scale.setScalar(1);
      return;
    }

    // Normal step-by-step assembly & interactive demo
    spareCardHolders.forEach((h, idx) => {
      h.position.x = spareSpecs[idx].x;
    });
    sparePlatesGroup.position.set(285, 0, 165);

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
      leftModule.applyOrientationBlend(state.leftOrientBlend, 0);

      rightModule.group.position.set(rightX, barCenterY, 0);
      rightModule.applyOrientationBlend(state.rightOrientBlend, 0);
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
      // Step 3: Lower 80cm bar with pre-installed 1/4" adapter and thread onto 1/4" stud
      tripodGroup.visible = true;
      barAssemblyGroup.visible = true;
      leftModule.group.visible = false;
      rightModule.group.visible = false;
      sparePlatesGroup.visible = false;

      updateTripodKinematics(1, 1, tripodTopY);
      shadowPlane.scale.setScalar(1);

      // Descend from +165mm to +14mm (0..0.55), then spin 180° while threading down final 14mm (0.50..1.0)
      const approachT = smoothWindow(p, 0, 0.56);
      const threadT = smoothWindow(p, 0.5, 1.0);
      const liftY = lerp(165, 14, approachT) - threadT * 14;
      const spinAngle = (1 - threadT) * Math.PI;

      barAssemblyGroup.position.set(0, tripodTopY + liftY, 0);
      barAssemblyGroup.rotation.set(0, spinAngle, 0);
    } else {
      // Step 4: Slide M1 & M2 combined target slider modules onto both ends of the 80cm bar + live interactive demo
      tripodGroup.visible = true;
      barAssemblyGroup.visible = true;
      leftModule.group.visible = true;
      rightModule.group.visible = true;
      sparePlatesGroup.visible = true;

      updateTripodKinematics(1, 1, tripodTopY);
      barAssemblyGroup.position.set(0, tripodTopY, 0);
      barAssemblyGroup.rotation.set(0, 0, 0);
      shadowPlane.scale.setScalar(1);

      const leftSlideInT = easeOutCubic(smoothWindow(p, 0.0, 0.65));
      const rightSlideInT = easeOutCubic(smoothWindow(p, 0.25, 0.92));

      const curLeftX = lerp(-475, leftX, leftSlideInT);
      const curRightX = lerp(475, rightX, rightSlideInT);

      leftModule.group.position.set(curLeftX, barCenterY, 0);
      leftModule.applyOrientationBlend(state.leftOrientBlend, 0);

      rightModule.group.position.set(curRightX, barCenterY, 0);
      rightModule.applyOrientationBlend(state.rightOrientBlend, 0);
    }

    // Update dynamic callout anchors to match current visible positions
    dynamicAnchors[0] = [0, 480, 0];
    dynamicAnchors[1] = [
      0,
      barAssemblyGroup.position.y + ADAPTER_HEIGHT_MM + 10,
      0,
    ];
    dynamicAnchors[2] = [
      leftModule.group.position.x,
      leftModule.group.position.y + (state.leftOrientBlend > 0.5 ? 24 : 0),
      state.leftOrientBlend > 0.5 ? 0 : 24,
    ];
    dynamicAnchors[3] = [
      rightModule.group.position.x,
      rightModule.group.position.y + (state.rightOrientBlend > 0.5 ? 24 : 0),
      state.rightOrientBlend > 0.5 ? 0 : 24,
    ];
    dynamicAnchors[4] = [285, 65, 165];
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
  name: '目标搜索任务道具',
  shortName: '目标搜索道具',
  subtitle: '80cm 架空横杆 · 三脚架架设与 R/C、1-2-3 标靶调试',
  deliveryMode: '预装快拆',
  material: 'PVC塑料方管 / 三脚架 / 椴木标靶卡',
  dimensions: '800 × 560 × 600–900 mm',
  partCount: PARTS_META.length,
  stepCount: STEPS.length,
  summary:
    '用于目标搜索任务的架空横杆系统：底座中心对准黑色虚线交叉点，横杆垂直投影于黑色虚线上，搭载 R/C 与 1-2-3 黑体目标卡片。',
  usageNote:
    '架空高度 600–900 mm 可调；卡片内容为字母 R（行）/ C（列）与数字 1-2-3（黑体 ≥300 号），支持水平或垂直固定。',
  defaultFrustumSize: 1140,
  explodedFrustumSize: 1420,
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
