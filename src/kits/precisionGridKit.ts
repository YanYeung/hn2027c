import * as THREE from 'three';
import {
  CAD_CALLOUT_ANCHORS,
  PRECISION_PARTS,
  type LaserCutPartData,
} from './precisionGridData';
import type { BuiltKitScene, PoseUpdateContext, PropKitDefinition } from './types';

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function smoothWindow(t: number, start: number, end: number): number {
  const x = clamp01((t - start) / (end - start));
  return x * x * (3 - 2 * x);
}

function createBasswoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    let seed = 417;
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const noise = Array.from({ length: 4096 }, () => rand() - 0.5);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const u = (x / size) * Math.PI * 2;
        const f =
          y +
          Math.sin(u + y * 0.016) * 3 +
          Math.cos(2 * u + y * 0.05) * 1.2 +
          Math.cos(u * 3 + y * 0.024) * 0.65;
        const nIdx = Math.max(0, Math.min(4095, Math.floor(f + 100)));
        const delta =
          noise[nIdx] * 13 +
          Math.sin(f * 0.13 + Math.sin(u) * 3) * 3 +
          Math.cos(f * 0.57) * 2 +
          Math.sin(f * 0.043) * 3 +
          (rand() - 0.5) * 10;
        img.data[idx] = Math.min(255, Math.max(0, 231 + delta));
        img.data[idx + 1] = Math.min(255, Math.max(0, 188 + delta));
        img.data[idx + 2] = Math.min(255, Math.max(0, 133 + delta));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.filter = 'blur(16px)';
    ctx.fillStyle = '#172822';
    ctx.fillRect(54, 54, 404, 404);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildLaserPartMesh(
  part: LaserCutPartData,
  partIndex: number,
  woodTexture: THREE.CanvasTexture,
  edgeLineMat: THREE.LineBasicMaterial,
  markLineMat: THREE.LineBasicMaterial
): THREE.Mesh {
  const toVec2 = (loop: [number, number][]) =>
    loop.map(([x, y]) => new THREE.Vector2(x, y));

  const shape = new THREE.Shape(toVec2(part.loops[0]));
  shape.holes = part.loops.slice(1).map((loop) => new THREE.Path(toVec2(loop)));

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 3,
    bevelEnabled: false,
  });

  const uv = geom.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const ux = uv.getX(i);
    const uy = uv.getY(i);
    uv.setXY(
      i,
      (partIndex >= 5 ? uy : ux) / 350,
      (partIndex >= 5 ? ux : uy) / 260 + 0.18 * partIndex
    );
  }

  const xAxis = new THREE.Vector3(...part.x_dir);
  const yAxis = new THREE.Vector3(...part.y_dir);
  const zAxis = xAxis.clone().cross(yAxis);
  const basis = new THREE.Matrix4()
    .makeBasis(xAxis, yAxis, zAxis)
    .setPosition(...part.origin);

  geom.applyMatrix4(basis);
  geom.translate(-150, -150, 0);

  const faceMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughness: 0.84,
    metalness: 0.02,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x92552c,
    roughness: 0.92,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geom, [faceMat, sideMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.partIndex = partIndex;

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geom, 25),
    edgeLineMat
  );
  mesh.add(edges);

  const projectMark = ([mx, my]: [number, number]): THREE.Vector3 => {
    if (partIndex === 0) {
      return new THREE.Vector3(mx - 150, 151.9 - my, 3.09);
    }
    if (partIndex < 3) {
      return new THREE.Vector3(
        partIndex === 1 ? mx - 150 : 150 - mx,
        partIndex === 1 ? -150.09 : 150.09,
        42 - (my - (partIndex === 1 ? 304.9 : 349.9))
      );
    }
    const d = 42 + mx - (347 + 47 * (partIndex - 3));
    if (partIndex < 5) {
      return new THREE.Vector3(
        partIndex === 3 ? -150.09 : 150.09,
        partIndex === 3 ? 151.9 - my : my - 151.9,
        d
      );
    }
    if (partIndex < 7) {
      return new THREE.Vector3(
        (partIndex === 5 ? -48 : 51) + 0.09,
        my - 154.9,
        d
      );
    }
    return new THREE.Vector3(
      my - 154.9,
      (partIndex === 7 ? -51 : 48) - 0.09,
      d
    );
  };

  for (const stroke of part.marks) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints(
      stroke.map(projectMark)
    );
    mesh.add(new THREE.Line(lineGeo, markLineMat));
  }

  return mesh;
}

function computeCadOffsets(
  stepIndex: number,
  progress: number,
  exploded: boolean,
  focusId: string | null
): ([number, number, number] | null)[] {
  let baseZ: number | null = 0;
  let aShift: number | null = 0;
  let bShift: number | null = 0;
  let cShift: number | null = 0;
  let dShift: number | null = 0;

  if (exploded || stepIndex === 0 || stepIndex === 5) {
    const p = exploded ? 0 : progress;
    aShift = 61 * (1 - smoothWindow(p, 0, 0.22));
    bShift = 61 * (1 - smoothWindow(p, 0.18, 0.4));
    cShift = 92 * (1 - smoothWindow(p, 0.68, 1));
    dShift = cShift + 65 * (1 - smoothWindow(p, 0.4, 0.65));
  } else if (stepIndex === 1) {
    baseZ = 50 * (1 - smoothWindow(progress, 0.06, 0.94));
    aShift = bShift = cShift = dShift = null;
  } else if (stepIndex === 2) {
    aShift = 55 * (1 - smoothWindow(progress, 0.02, 0.44));
    bShift = 55 * (1 - smoothWindow(progress, 0.55, 0.97));
    cShift = dShift = null;
  } else if (stepIndex === 3) {
    baseZ = aShift = bShift = null;
    dShift = 80 * (1 - smoothWindow(progress, 0.08, 0.94));
  } else if (stepIndex === 4) {
    cShift = dShift = 97 * (1 - smoothWindow(progress, 0.08, 0.96));
  }

  const offsets: ([number, number, number] | null)[] = [
    baseZ === null ? null : [0, 0, baseZ],
    aShift === null ? null : [0, -aShift, 0],
    aShift === null ? null : [0, aShift, 0],
    bShift === null ? null : [-bShift, 0, 0],
    bShift === null ? null : [bShift, 0, 0],
    cShift === null ? null : [0, 0, cShift],
    cShift === null ? null : [0, 0, cShift],
    dShift === null ? null : [0, 0, dShift],
    dShift === null ? null : [0, 0, dShift],
  ];

  if (focusId && !exploded) {
    const k = 1 - smoothWindow(progress, 0.05, 0.94);
    if (focusId === 'corner' && offsets[4]) {
      offsets[4] = [34 * k, offsets[4][1], offsets[4][2]];
    }
    if (focusId === 'hook' || focusId === 'grid') {
      const start = focusId === 'hook' ? 5 : 7;
      for (let i = start; i <= 8; i++) {
        if (offsets[i]) {
          offsets[i] = [offsets[i]![0], offsets[i]![1], (focusId === 'hook' ? 32 : 48) * k];
        }
      }
    }
    if (focusId === 'base' && offsets[0]) {
      offsets[0] = [0, 0, 24 * k];
    }
  }

  return offsets;
}

const _tmpVec = new THREE.Vector3();

function buildPrecisionGridScene(maxAnisotropy: number): BuiltKitScene {
  const root = new THREE.Group();
  const cadGroup = new THREE.Group();
  // Map CAD Z-up into standard Three.js Y-up: (x, y, z)_cad -> (x, z, -y)_world
  cadGroup.rotation.x = -Math.PI / 2;
  root.add(cadGroup);

  const woodTex = createBasswoodTexture(maxAnisotropy);
  const edgeLineMat = new THREE.LineBasicMaterial({
    color: 0x643b1c,
    transparent: true,
    opacity: 0.58,
  });
  const markLineMat = new THREE.LineBasicMaterial({ color: 0x71401c });

  const meshes = PRECISION_PARTS.map((part, idx) =>
    buildLaserPartMesh(part, idx, woodTex, edgeLineMat, markLineMat)
  );
  cadGroup.add(...meshes);

  // Soft contact shadow directly under BASE in world XZ plane (y = -0.3)
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(374, 374), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.35;
  root.add(shadowPlane);

  const updatePose = (ctx: PoseUpdateContext) => {
    const offsets = computeCadOffsets(
      ctx.stepIndex,
      ctx.progress,
      ctx.exploded,
      ctx.focusId
    );
    offsets.forEach((off, idx) => {
      const m = meshes[idx];
      m.visible = off !== null;
      if (off) {
        m.position.set(off[0], off[1], off[2]);
      }
    });
    const baseOff = offsets[0];
    shadowPlane.visible = baseOff !== null;
    if (baseOff) {
      shadowMat.opacity = Math.max(0.05, 0.24 * (1 - baseOff[2] / 60));
    }
  };

  const setHighlight = (indices: number[], focusId: string | null) => {
    let active = indices;
    if (!active.length && focusId) {
      const focusMap: Record<string, number[]> = {
        hook: [5],
        grid: [7],
        corner: [4],
        base: [],
      };
      active = focusMap[focusId] ?? [];
    }
    meshes.forEach((mesh, idx) => {
      const isHighlighted = active.includes(idx);
      const mats = mesh.material as THREE.MeshStandardMaterial[];
      mats[0].color.setHex(isHighlighted ? 0x67eeab : 0xffffff);
      mats[0].emissive.setHex(isHighlighted ? 0x004034 : 0x000000);
      mats[1].color.setHex(isHighlighted ? 0x006450 : 0x92552c);
    });
  };

  const getLabelWorldPosition = (partIndex: number, out: THREE.Vector3): boolean => {
    const mesh = meshes[partIndex];
    if (!mesh || !mesh.visible) return false;
    const anchor = CAD_CALLOUT_ANCHORS[partIndex];
    _tmpVec.set(anchor[0], anchor[1], anchor[2]).add(mesh.position);
    out.copy(_tmpVec);
    cadGroup.localToWorld(out);
    return true;
  };

  const dispose = () => {
    meshes.forEach((mesh) => {
      mesh.geometry.dispose();
      const mats = mesh.material as THREE.MeshStandardMaterial[];
      mats.forEach((m) => m.dispose());
      mesh.children.forEach((child) => {
        if ('geometry' in child && child.geometry instanceof THREE.BufferGeometry) {
          child.geometry.dispose();
        }
      });
    });
    edgeLineMat.dispose();
    markLineMat.dispose();
    woodTex.dispose();
    shadowPlane.geometry.dispose();
    shadowMat.dispose();
    shadowTex.dispose();
  };

  return {
    root,
    partObjects: meshes,
    interactiveMeshes: meshes,
    shadowPlane,
    updatePose,
    setHighlight,
    getLabelWorldPosition,
    dispose,
  };
}

export const precisionGridKit: PropKitDefinition = {
  id: 'precision-grid',
  code: '组件 01',
  name: '精准作业道具',
  shortName: '精准作业道具',
  subtitle: '9 块木板免螺丝拼装九宫格盒',
  deliveryMode: '免螺丝拼装',
  material: '椴木板',
  dimensions: '九宫格盒',
  partCount: 9,
  stepCount: 6,
  summary: '9 块带编号木板按槽口拼插即可成型，无需螺丝和胶水。',
  usageNote: '按木板上的编号顺序拼插，对齐槽口轻推，不要硬按。',
  defaultFrustumSize: 345,
  overviewAspect: 1.56,
  explodedFrustumSize: 510,
  defaultCamera: {
    id: 'default',
    label: '默认视角',
    target: [0, 22, 0],
    offset: [420, 555, 620],
  },
  topCamera: {
    id: 'top',
    label: '俯视图',
    target: [0, 20, 0],
    offset: [0, 980, 12],
  },
  focusViews: {
    base: {
      id: 'base',
      label: '底板槽口特写',
      target: [-50, 4, 98],
      offset: [240, 760, 460],
      frustumScale: 0.32,
    },
    corner: {
      id: 'corner',
      label: '边角咬合特写',
      target: [156, 22, 148],
      offset: [560, 385, 620],
      frustumScale: 0.3,
    },
    grid: {
      id: 'grid',
      label: '十字交叉特写',
      target: [-49, 46, 49],
      offset: [415, 490, 614],
      frustumScale: 0.34,
    },
    hook: {
      id: 'hook',
      label: '外侧挂钩特写',
      target: [-50, 36, 150],
      offset: [680, 224, 414],
      frustumScale: 0.27,
    },
  },
  partGroups: [
    {
      groupIndex: 0,
      name: '底板',
      codes: 'BASE',
      description: '大正方形板，四边有缺口，中间有插槽。',
      partIndices: [0],
    },
    {
      groupIndex: 1,
      name: '前后围挡',
      codes: 'A1 · A2',
      description: '上边两角有缺口，底边有凸舌。',
      partIndices: [1, 2],
    },
    {
      groupIndex: 2,
      name: '左右围挡',
      codes: 'B1 · B2',
      description: '上边两端带凸齿，用来扣住 A 板缺口。',
      partIndices: [3, 4],
    },
    {
      groupIndex: 3,
      name: '纵向隔板',
      codes: 'C1 · C2',
      description: '两端带挂钩，中间插槽开口朝上。',
      partIndices: [5, 6],
    },
    {
      groupIndex: 4,
      name: '横向隔板',
      codes: 'D1 · D2',
      description: '两端带挂钩，中间插槽开口朝下。',
      partIndices: [7, 8],
    },
  ],
  parts: [
    {
      index: 0,
      id: 'BASE',
      name: '底板',
      groupIndex: 0,
      groupName: '底板',
      description: '大正方形底板，用来承托围挡和隔板。',
      orientationHint: '刻字面朝上、字母正对自己，平放桌面。',
      dimensionsText: '底板 · 1 块',
      anchor: CAD_CALLOUT_ANCHORS[0],
    },
    {
      index: 1,
      id: 'A1',
      name: '前围挡',
      groupIndex: 1,
      groupName: '前后围挡',
      description: '上边两角有缺口，装在盒体前侧。',
      orientationHint: '刻字朝外、长插口朝上，卡在底板前边。',
      dimensionsText: '围挡 · 装前侧',
      anchor: CAD_CALLOUT_ANCHORS[1],
    },
    {
      index: 2,
      id: 'A2',
      name: '后围挡',
      groupIndex: 1,
      groupName: '前后围挡',
      description: '上边两角有缺口，装在盒体后侧。',
      orientationHint: '刻字朝外、长插口朝上，卡在底板后边。',
      dimensionsText: '围挡 · 装后侧',
      anchor: CAD_CALLOUT_ANCHORS[2],
    },
    {
      index: 3,
      id: 'B1',
      name: '左围挡',
      groupIndex: 2,
      groupName: '左右围挡',
      description: '两端带凸齿，从左侧与前后围挡扣合。',
      orientationHint: '刻字朝外、长插口朝上，从左侧水平推入。',
      dimensionsText: '围挡 · 装左侧',
      anchor: CAD_CALLOUT_ANCHORS[3],
    },
    {
      index: 4,
      id: 'B2',
      name: '右围挡',
      groupIndex: 2,
      groupName: '左右围挡',
      description: '两端带凸齿，从右侧与前后围挡扣合。',
      orientationHint: '刻字朝外、长插口朝上，从右侧水平推入。',
      dimensionsText: '围挡 · 装右侧',
      anchor: CAD_CALLOUT_ANCHORS[4],
    },
    {
      index: 5,
      id: 'C1',
      name: '左纵隔板',
      groupIndex: 3,
      groupName: '纵向隔板',
      description: '两端带挂钩，中间插槽朝上。',
      orientationHint: '挂钩朝下、中间插槽朝上，放在左侧。',
      dimensionsText: '隔板 · 槽口朝上',
      anchor: CAD_CALLOUT_ANCHORS[5],
    },
    {
      index: 6,
      id: 'C2',
      name: '右纵隔板',
      groupIndex: 3,
      groupName: '纵向隔板',
      description: '两端带挂钩，中间插槽朝上。',
      orientationHint: '挂钩朝下、中间插槽朝上，放在右侧。',
      dimensionsText: '隔板 · 槽口朝上',
      anchor: CAD_CALLOUT_ANCHORS[6],
    },
    {
      index: 7,
      id: 'D1',
      name: '前横隔板',
      groupIndex: 4,
      groupName: '横向隔板',
      description: '两端带挂钩，中间插槽朝下。',
      orientationHint: '挂钩和插槽都朝下，从上往下插入 C 板前侧。',
      dimensionsText: '隔板 · 槽口朝下',
      anchor: CAD_CALLOUT_ANCHORS[7],
    },
    {
      index: 8,
      id: 'D2',
      name: '后横隔板',
      groupIndex: 4,
      groupName: '横向隔板',
      description: '两端带挂钩，中间插槽朝下。',
      orientationHint: '挂钩和插槽都朝下，从上往下插入 C 板后侧。',
      dimensionsText: '隔板 · 槽口朝下',
      anchor: CAD_CALLOUT_ANCHORS[8],
    },
  ],
  steps: [
    {
      index: 0,
      title: '清点木板',
      summary: '按木板刻字核对全部 9 块零件，点击下方编号可在 3D 图中定位。',
      highlightParts: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      actions: [],
      tipTitle: '取板提醒',
      tip: '从整板上取下木板时轻按边缘，别掰断隔板两端的挂钩。',
      durationMs: 9200,
      bodyMode: 'parts',
    },
    {
      index: 1,
      title: '放平底板',
      summary: '找到刻有 BASE 的底板，平放桌面。',
      highlightParts: [0],
      actions: [
        '将 BASE 刻字朝上、字母正对自己摆好。',
        '清理槽口里残留的小木屑，避免后面卡住。',
      ],
      tipTitle: '方向提醒',
      tip: '靠近你的一边就是前边，后面装 A1 会对齐这一侧。',
      focusId: 'base',
      focusLabel: '看底板槽口',
      durationMs: 2400,
      bodyMode: 'actions',
    },
    {
      index: 2,
      title: '装四周木框',
      overviewFrustumSize: 400,
      summary: '先放前后两块 A 板，再从左右推入 B 板拼成外框。',
      highlightParts: [1, 2, 3, 4],
      actions: [
        '长插口朝上，A1 放前边、A2 放后边，底边凸舌对准底板缺口放齐。',
        '扶住 A 板，将 B1 从左、B2 从右水平推入，与四个角扣紧。',
        '检查四面围挡上沿齐平、四角合拢。',
      ],
      tipTitle: '卡住怎么办',
      tip: '推不进时退出 B 板检查上下方向，切勿从上方硬压。',
      focusId: 'corner',
      focusLabel: '看边角咬合',
      durationMs: 5600,
      bodyMode: 'actions',
    },
    {
      index: 3,
      title: '拼井字隔板',
      summary: '先在盒外把 4 块隔板拼成井字形，所有挂钩都朝下。',
      highlightParts: [5, 6, 7, 8],
      actions: [
        'C1 在左、C2 在右平行立好，中间两道槽口朝上。',
        'D1 在前、D2 在后，槽口朝下，对准 C 板垂直向下插到底。',
        '插到位后，4 块隔板的上沿应完全齐平。',
      ],
      tipTitle: '快速区分 C 和 D',
      tip: '把底部凸舌朝下放：中间槽口朝上的是 C 板，朝下的是 D 板。',
      focusId: 'grid',
      focusLabel: '看十字插槽',
      durationMs: 4000,
      bodyMode: 'actions',
    },
    {
      index: 4,
      title: '放入内架',
      overviewFrustumSize: 420,
      summary: '双手托平井字内架，从正上方缓慢落进外框。',
      highlightParts: [5, 6, 7, 8],
      actions: [
        '让 4 块隔板分别对准四周木框上的长插口。',
        '确认 8 个挂钩都在外框外面，再缓慢放到底、让底边凸舌落进底板槽里。',
        '绕盒子检查一圈，每条边外侧都有 2 个挂钩稳稳扣住。',
      ],
      tipTitle: '防断提醒',
      tip: '如果一边落不下，整体提起重新对齐，不要单手硬掰挂钩。',
      focusId: 'hook',
      focusLabel: '看外侧挂钩',
      durationMs: 4500,
      bodyMode: 'actions',
    },
    {
      index: 5,
      title: '完成检查',
      overviewFrustumSize: 510,
      summary: '对照以下 3 点检查，确认拼装牢固即可使用。',
      highlightParts: [],
      actions: [
        '外框四角合拢紧实，放在桌面平整不晃。',
        '中间 4 个交叉点插到底，形成 9 个均匀方格。',
        '四周外侧共 8 个挂钩全部挂到位、没有翘起。',
      ],
      tipTitle: '拆卸顺序',
      tip: '拆的时候先竖直提起整个井字内架，再向外拆四周木框。',
      focusId: 'hook',
      focusLabel: '看挂钩位置',
      durationMs: 9200,
      bodyMode: 'inspection',
    },
  ],
  supportsCuttingSheet: true,
  supportsFlatProfile: true,
  supportsMotionDemo: false,
  buildScene: buildPrecisionGridScene,
};
