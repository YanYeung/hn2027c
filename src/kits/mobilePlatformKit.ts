import * as THREE from 'three';
import { buildArduinoCncShieldAssembly } from './arduinoCncShieldBuilder';
import type {
  BuiltKitScene,
  CameraPreset,
  PoseUpdateContext,
  PropKitDefinition,
  PropPartGroup,
  PropPartMeta,
  PropStepDefinition,
} from './types';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * 1-meter stroke belt-driven 2040 linear stage + Arduino UNO / CNC Shield V3 controller box.
 * Coordinate system: Y-up, 1 unit = 1 mm.
 * Rail runs along X axis from x = -550 mm to x = +550 mm (1100 mm total 2040 extrusion, 1000 mm travel stroke).
 * Controller box sits cleanly in front of the rail around (x = 120, z = 250) so both the 1m rail
 * and the CNC Shield V3 headers are clearly visible and reachable for wiring close-ups.
 */
const PARTS_META: PropPartMeta[] = [
  {
    index: 0,
    id: '滑台',
    name: '直线滑台',
    groupIndex: 0,
    groupName: '直线滑台',
    description: '滑台已整机装好，自带电机线和限位线，直接摆放使用。',
    orientationHint: '放平在地面或桌面，不用拆卸机械结构。',
    dimensionsText: '整机发货',
    anchor: [-220, 48, -110],
  },
  {
    index: 1,
    id: '步进电机',
    name: '电机与 4 针彩线',
    groupIndex: 0,
    groupName: '直线滑台',
    description: '位于滑台右端，引出 4 根彩线（红/蓝/绿/黑）。',
    orientationHint: '插主控盒左上角，红线朝最上方（红→蓝→绿→黑）。',
    dimensionsText: '4 针彩线',
    anchor: [565, 92, -110],
  },
  {
    index: 2,
    id: '限位开关',
    name: '限位开关与红黑线',
    groupIndex: 0,
    groupName: '直线滑台',
    description: '位于滑台右端，引出红黑两根线。',
    orientationHint: '插主控盒右侧 X- 位置：红接白座，黑接黑座。',
    dimensionsText: '红黑 2 针线',
    anchor: [444, 62, -62],
  },
  {
    index: 3,
    id: '主控盒',
    name: '主控盒',
    groupIndex: 1,
    groupName: '主控盒',
    description: '白色控制盒，已内置程序，接好线插电即用。',
    orientationHint: '接线全程保持断电，最后一步再插电源。',
    dimensionsText: '已内置程序',
    anchor: [130, 56, 250],
  },
  {
    index: 4,
    id: '电机接口',
    name: '电机 4 针插口',
    groupIndex: 1,
    groupName: '主控盒',
    description: '主控盒左上角银色散热片右侧的 4 针排针。',
    orientationHint: '务必红线朝最上方，从上到下：红、蓝、绿、黑。',
    dimensionsText: '左上角 X 轴',
    anchor: [115, 76, 224],
  },
  {
    index: 5,
    id: '限位接口',
    name: 'X- 限位插口',
    groupIndex: 1,
    groupName: '主控盒',
    description: '主控盒右侧双排插座里标着 X- 的那一行。',
    orientationHint: '必须插在 X- 行：红线插白座，黑线插黑座。',
    dimensionsText: '右侧 X- 槽位',
    anchor: [202, 74, 258],
  },
  {
    index: 6,
    id: 'DC电源',
    name: '圆口电源适配器',
    groupIndex: 2,
    groupName: '电源适配器',
    description: '插在主控盒侧边圆口，通电后滑台自动往复运行。',
    orientationHint: '确认线都接好、平台板贴牢后，最后再插电。',
    dimensionsText: '最后插电',
    anchor: [-4, 48, 288],
  },
  {
    index: 7,
    id: '平台板',
    name: '方形降落平台板',
    groupIndex: 3,
    groupName: '降落平台板',
    description: '带方框图案的木板，用双面胶居中贴在滑块上。',
    orientationHint: '图案面朝上、四边与滑轨平行，居中按紧贴牢。',
    dimensionsText: '贴于滑块顶面',
    anchor: [-415, 26, 185],
  },
];

const PART_GROUPS: PropPartGroup[] = [
  {
    groupIndex: 0,
    name: '直线滑台',
    codes: '滑台 / 电机 / 限位',
    description: '整机装好并自带两根连接线，无需拆装。',
    partIndices: [0, 1, 2],
  },
  {
    groupIndex: 1,
    name: '主控盒',
    codes: '主控盒与插口',
    description: '内置控制程序，只需插好电机线、限位线和电源。',
    partIndices: [3, 4, 5],
  },
  {
    groupIndex: 2,
    name: '电源适配器',
    codes: 'DC电源',
    description: '圆口电源，全部装好后直插主控盒侧边即可运行。',
    partIndices: [6],
  },
  {
    groupIndex: 3,
    name: '降落平台板',
    codes: '平台板',
    description: '方形降落木板，居中粘在滑块顶面即可。',
    partIndices: [7],
  },
];

const STEPS: PropStepDefinition[] = [
  {
    index: 0,
    title: '清点配件与断电确认',
    summary: '核对 4 样部件，确认电源还没有插到主控盒上。',
    highlightParts: [0, 3, 7],
    actions: [],
    tipTitle: '严禁带电接线',
    tip: '接线前务必不要插电源，带电插拔容易烧坏主控盒。',
    durationMs: 1200,
    bodyMode: 'parts',
  },
  {
    index: 1,
    title: '插好电机线',
    summary: '把电机的 4 针白色插头，插到主控盒左上角银色散热片旁。',
    highlightParts: [1, 4],
    actions: [
      '找到主控盒左上角银色散热片右侧的 4 根排针。',
      '核对线色顺序：红线必须在最上方，从上到下依次是红、蓝、绿、黑。',
      '垂直向下插到底，确保 4 根针脚全部插紧不歪斜。',
    ],
    tipTitle: '防错口诀 · 红线朝最上方',
    tip: '插反会导致滑台方向相反，可点下方「高清接线图」放大核对。',
    focusId: 'motor',
    focusLabel: '看电机插口特写',
    durationMs: 2200,
    bodyMode: 'actions',
  },
  {
    index: 2,
    title: '插好限位开关线',
    summary: '把红黑 2 针白色插头，插到主控盒右侧标着 X- 的位置。',
    highlightParts: [2, 5],
    actions: [
      '在主控盒右侧找到「限位接口区」，顺着字标向下找到 X- 这行。',
      '核对配色：红线插内侧白座，黑线插外侧黑座。',
      '垂直插紧，不要误插到上面的 X+、Y 或 Z。',
    ],
    tipTitle: '防错口诀 · 红接白座，黑接黑座',
    tip: '插错槽位滑台会停不下来，插好后轻轻拉一下确认稳固。',
    focusId: 'endstop',
    focusLabel: '看 X- 限位特写',
    durationMs: 2200,
    bodyMode: 'actions',
  },
  {
    index: 3,
    title: '粘贴降落平台板',
    summary: '把方形平台板居中贴在滑台滑块上。',
    highlightParts: [0, 7],
    actions: [
      '将滑块推到轨道中间，撕掉滑块顶面双面胶保护膜。',
      '平台板方框图案朝上、四边与滑轨平行，居中对齐滑块放平。',
      '双手按压中心几秒粘牢，轻推滑块确认滑到右端不会碰到电机。',
    ],
    tipTitle: '居中贴牢',
    tip: '贴偏过多容易在滑到最右端时刮碰电机，放下前先对准中心。',
    focusId: 'platform',
    focusLabel: '看平台板粘贴位置',
    durationMs: 2200,
    bodyMode: 'actions',
  },
  {
    index: 4,
    title: '插电并测试运行',
    summary: '核对两根线和平台板无误后，插上电源即可自动往复移动。',
    highlightParts: [4, 5, 6, 7],
    actions: [
      '复查电机线：插在左上角，红线在最上方（红、蓝、绿、黑）。',
      '复查限位线：插在右侧 X-，红接白座、黑接黑座。',
      '理顺线束防止滑行时勾住，插上圆口电源，滑台自动往复运行。',
    ],
    tipTitle: '插电即用',
    tip: '无需连接电脑，插电后即可自动运行；下方可重播插电与往复演示。',
    focusId: 'controller',
    focusLabel: '看主控盒全貌',
    durationMs: 1800,
    bodyMode: 'inspection',
  },
];

const DEFAULT_CAMERA: CameraPreset = {
  id: 'default',
  label: '默认总览',
  target: [20, 44, 55],
  offset: [215, 480, 810],
  zoom: 1,
};

const TOP_CAMERA: CameraPreset = {
  id: 'top',
  label: '俯视总览',
  target: [20, 44, 55],
  offset: [0, 980, 12],
  zoom: 1,
};

const FOCUS_VIEWS: Record<string, CameraPreset> = {
  motor: {
    id: 'motor',
    label: '步进电机 X 轴接口特写',
    target: [108, 66, 224],
    offset: [48, 210, 195],
    zoom: 1,
    frustumScale: 0.28,
  },
  endstop: {
    id: 'endstop',
    label: 'X- 限位接口特写',
    target: [198, 62, 258],
    offset: [55, 205, 185],
    zoom: 1,
    frustumScale: 0.25,
  },
  platform: {
    id: 'platform',
    label: '30×30cm 平台板粘贴特写',
    target: [-35, 62, -110],
    offset: [130, 320, 420],
    zoom: 1,
    frustumScale: 0.62,
  },
  controller: {
    id: 'controller',
    label: '主控盒全接口总览',
    target: [124, 46, 250],
    offset: [-110, 225, 245],
    zoom: 1,
    frustumScale: 0.4,
  },
};

function createLandingPlatformTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Warm natural wood/MDF board surface matching reference image
  ctx.fillStyle = '#c8b295';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle natural plywood/MDF horizontal fiber grain
  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 96, 62, 0.035)' : 'rgba(255, 244, 228, 0.04)';
    ctx.fillRect(0, y, 1024, 6 + (i % 5));
  }

  // Subtle perimeter bevel shading
  ctx.strokeStyle = 'rgba(85, 62, 42, 0.28)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 1014);

  // Outer concentric dark double-line target square (matches CAD reference ~200x200mm on 300x300mm board)
  const drawGroovedSquare = (inset: number, grooveW: number) => {
    const size = 1024 - inset * 2;
    ctx.strokeStyle = '#33363a';
    ctx.lineWidth = grooveW;
    ctx.strokeRect(inset, inset, size, size);

    ctx.strokeStyle = 'rgba(248, 238, 222, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(inset + grooveW * 0.65, inset + grooveW * 0.65, size - grooveW * 1.3, size - grooveW * 1.3);
  };

  drawGroovedSquare(168, 13); // Outer landing frame (~202×202 mm)
  drawGroovedSquare(344, 13); // Inner landing frame (~98×98 mm)

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildMobilePlatformScene(maxAnisotropy: number): BuiltKitScene {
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

  // Materials matching the real 2040 black belt kit & white CNC Shield V3 box
  const blackExtrusionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e252a,
      roughness: 0.42,
      metalness: 0.65,
    })
  );
  const darkAnodizedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x12181c,
      roughness: 0.36,
      metalness: 0.72,
    })
  );
  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f1214,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const pulleySilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6dfe6,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const copperRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc87643,
      roughness: 0.32,
      metalness: 0.82,
    })
  );
  const whitePlugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfafbfa,
      roughness: 0.35,
      metalness: 0.05,
    })
  );
  const yellowHeaderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.42,
      metalness: 0.1,
    })
  );
  const wireRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52 })
  );
  const wireBlueMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.52 })
  );
  const wireGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.52 })
  );
  const wireBlackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x182026, roughness: 0.58 })
  );
  const ledMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.25,
    })
  );

  // Interactive part groups (indices 0..7 matching PARTS_META)
  const partObjects: THREE.Object3D[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];
  const partMatBuckets: THREE.MeshStandardMaterial[][] = Array.from(
    { length: PARTS_META.length },
    () => []
  );

  const registerMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    partIndex: number,
    castShadow = true
  ): THREE.Mesh => {
    // Clone material per part so highlight emissive never leaks across unrelated parts
    const clonedMat = Array.isArray(mat)
      ? mat.map((m) => trackMat(m.clone()))
      : trackMat(mat.clone());
    const mesh = new THREE.Mesh(geo, clonedMat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData.partIndex = partIndex;
    parent.add(mesh);
    interactiveMeshes.push(mesh);

    const bucket = partMatBuckets[partIndex];
    if (Array.isArray(clonedMat)) {
      clonedMat.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) bucket.push(m);
      });
    } else if (clonedMat instanceof THREE.MeshStandardMaterial) {
      bucket.push(clonedMat);
    }
    return mesh;
  };

  const registerInstanced = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    partIndex: number,
    castShadow = false
  ): THREE.InstancedMesh => {
    const clonedMat = trackMat(mat.clone());
    const inst = new THREE.InstancedMesh(geo, clonedMat, count);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    inst.userData.partIndex = partIndex;
    parent.add(inst);
    interactiveMeshes.push(inst);
    if (clonedMat instanceof THREE.MeshStandardMaterial) {
      partMatBuckets[partIndex].push(clonedMat);
    }
    return inst;
  };

  // Shared geometry helpers
  const railZ = -110; // Back rail centerline Z (mm)
  const railLen = 1100; // 1100 mm 2040 extrusion for 1000 mm stroke

  // =========================================================================
  // Part 0: STAGE — 1m 2040 Aluminum Extrusion + 2040B Tensioner + GT2 Belt + Gantry Carriage
  // =========================================================================
  const stageGroup = new THREE.Group();
  root.add(stageGroup);
  partObjects[0] = stageGroup;

  // Main 2040 black aluminum extrusion (1100 × 20 × 40 mm, flat 40mm width along Z, 20mm height along Y)
  const railBody = registerMesh(
    stageGroup,
    trackGeo(new THREE.BoxGeometry(railLen, 22, 42)),
    blackExtrusionMat,
    0
  );
  railBody.position.set(0, 22, railZ);

  // Subtle dual V-slot grooves on top & front of 2040 extrusion
  const slotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0c1012, roughness: 0.7 })
  );
  [-10, 10].forEach((dz) => {
    const topGroove = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(railLen - 4, 2, 5.2)),
      slotMat
    );
    topGroove.position.set(0, 33.1, railZ + dz);
    stageGroup.add(topGroove);
  });
  const frontGroove = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(railLen - 4, 5.2, 2)),
    slotMat
  );
  frontGroove.position.set(0, 22, railZ + 21.1);
  stageGroup.add(frontGroove);

  // Rubber feet under the 1m rail
  [-500, 0, 500].forEach((fx) => {
    const foot = registerMesh(
      stageGroup,
      trackGeo(new THREE.BoxGeometry(36, 11, 46)),
      darkAnodizedMat,
      0
    );
    foot.position.set(fx, 5.5, railZ);
  });

  // Left end: 2040B Belt Tensioner (张紧器 + silver idler + thumb screw knob)
  const tensionerBody = registerMesh(
    stageGroup,
    trackGeo(new THREE.BoxGeometry(58, 38, 48)),
    darkAnodizedMat,
    0
  );
  tensionerBody.position.set(-railLen / 2 - 18, 28, railZ);

  const idlerPulley = registerMesh(
    stageGroup,
    trackGeo(new THREE.CylinderGeometry(11, 11, 16, 20)),
    pulleySilverMat,
    0
  );
  idlerPulley.position.set(-railLen / 2 - 22, 36, railZ);

  const tensionKnobShaft = registerMesh(
    stageGroup,
    trackGeo(new THREE.CylinderGeometry(4.5, 4.5, 22, 14)),
    pulleySilverMat,
    0
  );
  tensionKnobShaft.rotation.z = Math.PI / 2;
  tensionKnobShaft.position.set(-railLen / 2 - 54, 30, railZ);

  const tensionKnob = registerMesh(
    stageGroup,
    trackGeo(new THREE.CylinderGeometry(12, 12, 12, 14)),
    darkAnodizedMat,
    0
  );
  tensionKnob.rotation.z = Math.PI / 2;
  tensionKnob.position.set(-railLen / 2 - 66, 30, railZ);

  // GT2 Timing Belt loop running along the full 1-meter rail (top & return runs)
  const beltTopRun = registerMesh(
    stageGroup,
    trackGeo(new THREE.BoxGeometry(railLen + 36, 2.6, 7)),
    beltMat,
    0,
    false
  );
  beltTopRun.position.set(0, 39.5, railZ + 8);

  const beltBackRun = registerMesh(
    stageGroup,
    trackGeo(new THREE.BoxGeometry(railLen + 36, 2.6, 7)),
    beltMat,
    0,
    false
  );
  beltBackRun.position.set(0, 39.5, railZ - 8);

  // Movable Gantry Carriage Assembly (多功能滑车-A + 4 V-wheels + 2 copper crimp rings 铜环)
  const carriageGroup = new THREE.Group();
  carriageGroup.position.set(-140, 0, railZ);
  stageGroup.add(carriageGroup);

  const carriagePlate = registerMesh(
    carriageGroup,
    trackGeo(new THREE.BoxGeometry(76, 6, 76)),
    darkAnodizedMat,
    0
  );
  carriagePlate.position.set(0, 48, 0);

  // 4 black POM V-wheels riding along front/back of 2040 rail + silver M5 hex nuts on top
  [
    [-24, 27],
    [24, 27],
    [-24, -27],
    [24, -27],
  ].forEach(([wx, wz]) => {
    const wheel = registerMesh(
      carriageGroup,
      trackGeo(new THREE.CylinderGeometry(11.5, 11.5, 10, 20)),
      darkAnodizedMat,
      0
    );
    wheel.position.set(wx, 34, wz);

    const boltCap = registerMesh(
      carriageGroup,
      trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 5, 6)),
      pulleySilverMat,
      0
    );
    boltCap.position.set(wx, 53, wz);
  });

  // Two copper crimp rings (铜环 #7 from reference photo) clamping the GT2 belt ends on the carriage
  [-26, 26].forEach((cx) => {
    const crimpRing = registerMesh(
      carriageGroup,
      trackGeo(new THREE.TorusGeometry(4.2, 1.8, 10, 18)),
      copperRingMat,
      0
    );
    crimpRing.position.set(cx, 44, 14);
  });

  // Two high-bond double-sided EVA adhesive foam strips on top of carriage for mounting the 30×30cm landing board
  const adhesiveFoamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const adhesiveLinerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const adhesiveStripGeo = trackGeo(new THREE.BoxGeometry(36, 5.2, 13));
  const adhesiveLinerGeo = trackGeo(new THREE.BoxGeometry(36.4, 0.7, 13.4));
  const adhesiveLiners: THREE.Mesh[] = [];
  [-10.5, 10.5].forEach((az) => {
    const pad = registerMesh(carriageGroup, adhesiveStripGeo, adhesiveFoamMat, 0, false);
    pad.position.set(0, 53.6, az);

    const liner = new THREE.Mesh(adhesiveLinerGeo, adhesiveLinerMat);
    liner.position.set(0, 56.5, az);
    carriageGroup.add(liner);
    adhesiveLiners.push(liner);
  });

  // =========================================================================
  // Part 1: MOTOR — 平直电机支架-B + 42 Stepper Motor (NEMA 17) + GT2 Pulley
  // =========================================================================
  const motorGroup = new THREE.Group();
  root.add(motorGroup);
  partObjects[1] = motorGroup;

  // Flat motor bracket (平直电机支架-B) mounted on right end of 2040 rail
  const motorBracket = registerMesh(
    motorGroup,
    trackGeo(new THREE.BoxGeometry(78, 6, 66)),
    darkAnodizedMat,
    1
  );
  motorBracket.position.set(railLen / 2 + 12, 37, railZ - 4);

  // 42 Stepper Motor body (NEMA 17: 42×42×46 mm) mounted upright on right bracket
  const motorBody = registerMesh(
    motorGroup,
    trackGeo(new THREE.BoxGeometry(44, 48, 44)),
    darkAnodizedMat,
    1
  );
  motorBody.position.set(railLen / 2 + 20, 64, railZ - 6);

  // Metallic silver center band characteristic of NEMA 17 stepper
  const motorBand = registerMesh(
    motorGroup,
    trackGeo(new THREE.BoxGeometry(44.8, 22, 44.8)),
    blackExtrusionMat,
    1
  );
  motorBand.position.set(railLen / 2 + 20, 64, railZ - 6);

  // GT2 aluminum timing pulley (同步轮) underneath bracket driving the belt
  const drivePulley = registerMesh(
    motorGroup,
    trackGeo(new THREE.CylinderGeometry(11.5, 11.5, 16, 22)),
    pulleySilverMat,
    1
  );
  drivePulley.position.set(railLen / 2 + 20, 39, railZ);

  // White JST connector socket on side of motor body
  const motorSideJack = registerMesh(
    motorGroup,
    trackGeo(new THREE.BoxGeometry(12, 10, 18)),
    whitePlugMat,
    1
  );
  motorSideJack.position.set(railLen / 2 + 20, 56, railZ + 20);

  // =========================================================================
  // Part 2: LIMIT — Micro-switch Endstop Module mounted at right end of 2040 rail
  // =========================================================================
  const limitGroup = new THREE.Group();
  root.add(limitGroup);
  partObjects[2] = limitGroup;

  const limitPcb = registerMesh(
    limitGroup,
    trackGeo(new THREE.BoxGeometry(46, 26, 8)),
    darkAnodizedMat,
    2
  );
  limitPcb.position.set(450, 34, railZ + 26);

  const limitWhiteSock = registerMesh(
    limitGroup,
    trackGeo(new THREE.BoxGeometry(12, 12, 10)),
    whitePlugMat,
    2
  );
  limitWhiteSock.position.set(462, 34, railZ + 33);

  const limitSwitchHead = registerMesh(
    limitGroup,
    trackGeo(new THREE.BoxGeometry(18, 12, 10)),
    blackExtrusionMat,
    2
  );
  limitSwitchHead.position.set(438, 44, railZ + 26);

  // Metal micro-switch trigger lever facing left toward approaching carriage
  const limitLever = registerMesh(
    limitGroup,
    trackGeo(new THREE.BoxGeometry(24, 2.5, 6)),
    pulleySilverMat,
    2
  );
  limitLever.position.set(424, 50, railZ + 26);
  limitLever.rotation.z = -0.22;

  // =========================================================================
  // Part 3: CTRL — White 3D-Printed Cradle + Blue Arduino UNO R3 + Red CNC Shield V3 + 4× A4988
  // =========================================================================
  const ctrlOriginX = 130;
  const ctrlOriginZ = 250;
  const ctrlGroup = new THREE.Group();
  ctrlGroup.position.set(ctrlOriginX, 0, ctrlOriginZ);
  root.add(ctrlGroup);
  partObjects[3] = ctrlGroup;

  const boardAnchors = buildArduinoCncShieldAssembly({
    parent: ctrlGroup,
    maxAnisotropy,
    trackGeo,
    trackMat,
    trackTex,
    registerMesh,
    registerInstanced,
    ledMat,
  });

  const xMotorHeaderPos = new THREE.Vector3(
    ctrlOriginX + boardAnchors.xMotorHeaderLocal.x,
    boardAnchors.xMotorHeaderLocal.y,
    ctrlOriginZ + boardAnchors.xMotorHeaderLocal.z
  );
  const limitHeaderPos = new THREE.Vector3(
    ctrlOriginX + boardAnchors.limitHeaderLocal.x,
    boardAnchors.limitHeaderLocal.y,
    ctrlOriginZ + boardAnchors.limitHeaderLocal.z
  );
  const dcSocketWorldY = boardAnchors.dcSocketCenterLocal.y;
  const dcSocketWorldZ = ctrlOriginZ + boardAnchors.dcSocketCenterLocal.z;

  // =========================================================================
  // Part 4: X-DRV — Animated 4Pin Motor Plug + 4-Color Ribbon Cable (Red -> Blue -> Green -> Black)
  // =========================================================================
  const motorPlugGroup = new THREE.Group();
  root.add(motorPlugGroup);
  partObjects[4] = motorPlugGroup;

  const mPlugHousing = registerMesh(
    motorPlugGroup,
    trackGeo(new THREE.BoxGeometry(15, 18, 42)),
    whitePlugMat,
    4
  );
  mPlugHousing.position.set(0, 0, 0);

  // 4 Color wire-entry markers along Z (top-to-bottom in top-down view: -Z to +Z = Red, Blue, Green, Black)
  const motorWireColors = [wireRedMat, wireBlueMat, wireGreenMat, wireBlackMat];
  motorWireColors.forEach((wMat, idx) => {
    const dz = -13.5 + idx * 9;
    const pinMarker = registerMesh(
      motorPlugGroup,
      trackGeo(new THREE.BoxGeometry(16, 8, 6.2)),
      wMat,
      4
    );
    pinMarker.position.set(0, 11, dz);
  });

  // 4-color wire harness routed cleanly in front of the 30×30cm landing platform's swept zone (z >= +95)
  // and turning inward at x = 570 (35 mm clear of max platform edge x = 535) to enter the motor JST socket
  const motorHarnessGroup = new THREE.Group();
  root.add(motorHarnessGroup);
  motorWireColors.forEach((wMat, idx) => {
    const dz = -13.5 + idx * 9;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xMotorHeaderPos.x, 70, xMotorHeaderPos.z + dz),
      new THREE.Vector3(xMotorHeaderPos.x + 70, 92, 166 + dz * 0.75),
      new THREE.Vector3(310, 20, 118 + dz * 0.65),
      new THREE.Vector3(515, 15, 102 + dz * 0.5),
      new THREE.Vector3(railLen / 2 + 20, 22, 52 + dz * 0.35),
      new THREE.Vector3(railLen / 2 + 20, 56, railZ + 22 + dz * 0.22),
    ]);
    const tube = registerMesh(
      motorHarnessGroup,
      trackGeo(new THREE.TubeGeometry(curve, 48, 2.4, 8, false)),
      wMat,
      4
    );
    tube.castShadow = false;
  });

  // =========================================================================
  // Part 5: X-MIN — Animated 2Pin Limit Switch Plug (Red -> White inner, Black -> Black outer)
  // =========================================================================
  const limitPlugGroup = new THREE.Group();
  root.add(limitPlugGroup);
  partObjects[5] = limitPlugGroup;

  const lPlugHousing = registerMesh(
    limitPlugGroup,
    trackGeo(new THREE.BoxGeometry(22, 16, 10.2)),
    whitePlugMat,
    5
  );
  lPlugHousing.position.set(0, 0, 0);

  // Red on LEFT (-X -> inner White socket), Black on RIGHT (+X -> outer Black socket)
  const lRedCap = registerMesh(
    limitPlugGroup,
    trackGeo(new THREE.BoxGeometry(7.5, 8, 8.2)),
    wireRedMat,
    5
  );
  lRedCap.position.set(-6, 10, 0);

  const lBlkCap = registerMesh(
    limitPlugGroup,
    trackGeo(new THREE.BoxGeometry(7.5, 8, 8.2)),
    wireBlackMat,
    5
  );
  lBlkCap.position.set(6, 10, 0);

  // 2-wire cable routed cleanly along tabletop & well underneath the 56.2mm bottom of the landing board
  const limitHarnessGroup = new THREE.Group();
  root.add(limitHarnessGroup);
  [
    { mat: wireRedMat, dx: -6, bendOffset: 0 },
    { mat: wireBlackMat, dx: 6, bendOffset: 7 },
  ].forEach((w) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(limitHeaderPos.x + w.dx, 70, limitHeaderPos.z),
      new THREE.Vector3(285 + w.bendOffset, 56, 204),
      new THREE.Vector3(390 + w.bendOffset, 15, 118),
      new THREE.Vector3(462 + w.bendOffset * 0.45, 13, 20),
      new THREE.Vector3(462, 34, railZ + 34),
    ]);
    const tube = registerMesh(
      limitHarnessGroup,
      trackGeo(new THREE.TubeGeometry(curve, 40, 2.2, 8, false)),
      w.mat,
      5
    );
    tube.castShadow = false;
  });

  // =========================================================================
  // Part 6: PWR — Animated 12V DC Barrel Plug (plugs directly into board DC socket)
  // =========================================================================
  const powerPlugGroup = new THREE.Group();
  root.add(powerPlugGroup);
  partObjects[6] = powerPlugGroup;

  const dcBody = registerMesh(
    powerPlugGroup,
    trackGeo(new THREE.CylinderGeometry(7.8, 7.8, 38, 16)),
    darkAnodizedMat,
    6
  );
  dcBody.rotation.z = Math.PI / 2;

  // Yellow tip insulator ring characteristic of 12V DC barrel plugs
  const dcCollar = registerMesh(
    powerPlugGroup,
    trackGeo(new THREE.CylinderGeometry(5.8, 5.8, 5, 16)),
    yellowHeaderMat,
    6
  );
  dcCollar.rotation.z = Math.PI / 2;
  dcCollar.position.set(20.5, 0, 0);

  const dcTip = registerMesh(
    powerPlugGroup,
    trackGeo(new THREE.CylinderGeometry(4.4, 4.4, 18, 16)),
    pulleySilverMat,
    6
  );
  dcTip.rotation.z = Math.PI / 2;
  dcTip.position.set(30, 0, 0);

  const dcCordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-19, 0, 0),
    new THREE.Vector3(-54, -12, 24),
    new THREE.Vector3(-88, -23, 54),
  ]);
  registerMesh(
    powerPlugGroup,
    trackGeo(new THREE.TubeGeometry(dcCordCurve, 18, 3.4, 8, false)),
    wireBlackMat,
    6,
    false
  );

  // =========================================================================
  // Part 7: PLATFORM — 30×30cm (300×300×9mm) Wooden Drone Landing Platform Board
  // =========================================================================
  const platformGroup = new THREE.Group();
  root.add(platformGroup);
  partObjects[7] = platformGroup;

  const platformTopTex = trackTex(createLandingPlatformTexture(maxAnisotropy));
  const platformTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: platformTopTex,
      roughness: 0.64,
      metalness: 0.04,
    })
  );
  const platformEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa68c6d,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const platformMats = [
    platformEdgeMat,
    platformEdgeMat,
    platformTopMat,
    platformEdgeMat,
    platformEdgeMat,
    platformEdgeMat,
  ];

  // Exact 300 × 9 × 300 mm (30 × 30 cm) landing deck with concentric dark target squares
  registerMesh(
    platformGroup,
    trackGeo(new THREE.BoxGeometry(300, 9, 300)),
    platformMats,
    7
  );

  // Subtle center alignment cross-guide on carriage (visible during Step 4 adhesion step)
  const platformGuideRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(44, 50, 32)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x006d5b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  platformGuideRing.rotation.x = -Math.PI / 2;
  platformGuideRing.position.set(0, 56.8, 0);
  carriageGroup.add(platformGuideRing);

  // =========================================================================
  // Focus Highlight Rings on PCB headers (non-interactive visual guides)
  // =========================================================================
  const ringMatMotor = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x006d5b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const motorFocusRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(22, 28, 32)),
    ringMatMotor
  );
  motorFocusRing.rotation.x = -Math.PI / 2;
  motorFocusRing.position.set(
    xMotorHeaderPos.x,
    boardAnchors.pcbTopY + 0.5,
    xMotorHeaderPos.z
  );
  root.add(motorFocusRing);

  const ringMatLimit = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x006d5b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const limitFocusRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(15, 19.5, 32)),
    ringMatLimit
  );
  limitFocusRing.rotation.x = -Math.PI / 2;
  limitFocusRing.position.set(
    limitHeaderPos.x,
    boardAnchors.pcbTopY + 0.5,
    limitHeaderPos.z
  );
  root.add(limitFocusRing);

  // Subtle floor contact shadow under rail + controller
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1320, 540)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1c2825,
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
      })
    )
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(40, -0.4, 70);
  root.add(shadowPlane);

  function updatePose(ctx: PoseUpdateContext): void {
    const { stepIndex, progress, motionPosition } = ctx;
    const e = easeInOutCubic(progress);

    // 1-meter carriage stroke with full 30×30cm landing platform clearance from right-end stepper motor
    // motionPosition in [-1, 1] maps carriageX across [-455, +385] (board right edge +535 < motor +548)
    const carriageX = -35 + motionPosition * 420;
    carriageGroup.position.x = carriageX;

    // Spin drive & idler pulleys proportionally to belt travel
    const pulleyAngle = carriageX / 11.5;
    drivePulley.rotation.y = pulleyAngle;
    idlerPulley.rotation.y = pulleyAngle;

    // Depress micro-switch lever slightly when carriage reaches right home limit
    const triggerFactor = clamp01((carriageX - 355) / 28);
    limitLever.rotation.z = -0.22 + triggerFactor * 0.18;

    // Step 1 (index 0): Hardware layout & power-off confirmation
    // Step 2 (index 1): 4Pin Motor Plug vertically drops into X-axis header
    // Step 3 (index 2): 2Pin Limit Plug vertically drops into X- header
    // Step 4 (index 3): 30×30cm Drone Landing Platform Board adheres onto sliding carriage
    // Step 5 (index 4): 8.4V DC Power plugs into controller box & full landing platform reciprocates
    const motorT = stepIndex > 1 ? 1 : stepIndex === 1 ? e : 0;
    const limitT = stepIndex > 2 ? 1 : stepIndex === 2 ? e : 0;
    const platformT = stepIndex > 3 ? 1 : stepIndex === 3 ? e : 0;
    const powerT = stepIndex > 4 ? 1 : stepIndex === 4 ? e : 0;

    // 4Pin motor plug insertion (hovering y=132 -> seated y=62.8 flush on X-axis 4Pin header base)
    motorPlugGroup.position.set(
      xMotorHeaderPos.x,
      132 - motorT * 69.2,
      xMotorHeaderPos.z
    );
    motorHarnessGroup.visible = motorT > 0.72;

    // 2Pin X- limit plug insertion (hovering y=132 -> seated y=62.8 flush on END STOPS header base)
    limitPlugGroup.position.set(
      limitHeaderPos.x,
      132 - limitT * 69.2,
      limitHeaderPos.z
    );
    limitHarnessGroup.visible = limitT > 0.72;

    // 30×30cm Drone Landing Platform Board animation:
    // Rests cleanly on workbench (-415, 4.5, 185) during Steps 1-3 (100+ mm clear of DC cord),
    // lifts in a smooth arc and drops vertically dead-center onto the carriage adhesive strips in Step 4,
    // then rides seamlessly with the carriage during Step 5 reciprocating motion!
    const restX = -415;
    const restY = 4.5;
    const restZ = 185;
    const mountY = 60.7; // Bottom sits at y=56.2 flush on EVA double-sided adhesive pads

    if (platformT <= 0) {
      platformGroup.position.set(restX, restY, restZ);
    } else if (platformT >= 1) {
      platformGroup.position.set(carriageX, mountY, railZ);
    } else {
      // Finish horizontal alignment by t = 0.72 so the final 28% drops straight down onto the adhesive pads
      const horizT = easeInOutCubic(clamp01(platformT / 0.72));
      const px = THREE.MathUtils.lerp(restX, carriageX, horizT);
      const pz = THREE.MathUtils.lerp(restZ, railZ, horizT);
      // Smooth lift to peak y = 148 above rail, then crisp vertical press down onto y = 60.7
      let py: number;
      if (platformT < 0.72) {
        const liftT = platformT / 0.72;
        py = THREE.MathUtils.lerp(restY, 148, easeInOutCubic(liftT)) + Math.sin(liftT * Math.PI) * 18;
      } else {
        const dropT = (platformT - 0.72) / 0.28;
        py = THREE.MathUtils.lerp(148, mountY, easeInOutCubic(dropT));
      }
      platformGroup.position.set(px, py, pz);
    }

    // Peel away red release-liner strips once Step 4 begins so white EVA adhesive foam is exposed
    const showRedLiner = stepIndex < 3 || (stepIndex === 3 && platformT < 0.15);
    adhesiveLiners.forEach((liner) => {
      liner.visible = showRedLiner;
    });

    // 8.4V DC plug horizontal insertion directly into sculpted DC barrel jack on left wall
    const leftWallX = ctrlOriginX - 110;
    powerPlugGroup.position.set(
      leftWallX - 96 + powerT * 72,
      dcSocketWorldY,
      dcSocketWorldZ
    );

    // Focus ring visibility
    motorFocusRing.visible = stepIndex === 1;
    limitFocusRing.visible = stepIndex === 2;
    platformGuideRing.visible = stepIndex === 3 && platformT < 0.92;

    // Power LED lights up emerald green once 8.4V DC power is seated in Step 5
    if (powerT > 0.78) {
      ledMat.color.setHex(0x10b981);
      ledMat.emissive.setHex(0x10b981);
      ledMat.emissiveIntensity = 1.25;
    } else {
      ledMat.color.setHex(0x334155);
      ledMat.emissive.setHex(0x000000);
      ledMat.emissiveIntensity = 0;
    }
  }

  function setHighlight(indices: number[]): void {
    const active = new Set(indices);
    partMatBuckets.forEach((mats, partIdx) => {
      const isLit = active.has(partIdx);
      mats.forEach((m) => {
        if (isLit) {
          m.emissive.setHex(0x006d5b);
          m.emissiveIntensity = 0.28;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      });
    });
  }

  function getLabelWorldPosition(partIndex: number, out: THREE.Vector3): boolean {
    const meta = PARTS_META[partIndex];
    if (!meta) return false;
    if (partIndex === 4) {
      out.copy(motorPlugGroup.position).add(new THREE.Vector3(0, 18, 0));
      return true;
    }
    if (partIndex === 5) {
      out.copy(limitPlugGroup.position).add(new THREE.Vector3(0, 18, 0));
      return true;
    }
    if (partIndex === 6) {
      out.copy(powerPlugGroup.position).add(new THREE.Vector3(0, 18, 0));
      return true;
    }
    if (partIndex === 7) {
      out.copy(platformGroup.position).add(new THREE.Vector3(0, 14, 0));
      return true;
    }
    out.set(meta.anchor[0], meta.anchor[1], meta.anchor[2]);
    return true;
  }

  function dispose(): void {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }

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

export const mobilePlatformKit: PropKitDefinition = {
  id: 'mobile-platform',
  code: '组件 02',
  name: '移动平台道具',
  shortName: '移动平台道具',
  subtitle: '接好 2 根线、贴上平台板，插电即用',
  deliveryMode: '整机发货',
  material: '直线滑台与主控盒',
  dimensions: '1 米滑台',
  partCount: 8,
  stepCount: 5,
  summary: '滑台已整机装好，只需按颜色插好两根线、贴上平台板，最后插电运行。',
  usageNote: '先断电接线、贴好平台板，最后再插电源。',
  defaultFrustumSize: 840,
  overviewAspect: 1.6,
  explodedFrustumSize: 840,
  defaultCamera: DEFAULT_CAMERA,
  topCamera: TOP_CAMERA,
  focusViews: FOCUS_VIEWS,
  parts: PARTS_META,
  partGroups: PART_GROUPS,
  steps: STEPS,
  supportsExploded: false,
  supportsWiringDiagram: true,
  supportsMotionDemo: true,
  motionDemoLabel: '运行演示',
  strokeRangeMm: 1000,
  buildScene: buildMobilePlatformScene,
};
