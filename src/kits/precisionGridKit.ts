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
  name: '精准作业任务道具',
  shortName: '精准作业任务道具',
  subtitle: '九宫格激光切割椴木任务盒 · 下挂钩榫卯结构',
  deliveryMode: '散件发货 · 免螺丝自主拼装',
  material: '3mm 激光切割椴木板',
  dimensions: '300 × 300 × 42 mm',
  partCount: 9,
  stepCount: 6,
  summary:
    '由 9 块 3mm 椴木激光切割板件通过角榫、底槽与一体式下挂钩互锁构成的标准九宫格作业任务盒，无需螺丝或胶水即可稳固成型。',
  usageNote:
    '所有板件表面均带激光刻字编号，拼装时请留意刻字朝向与半深槽方向，遇卡滞切勿强行按压。',
  defaultFrustumSize: 345,
  explodedFrustumSize: 475,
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
      label: '底板窄槽特写',
      target: [-50, 4, 98],
      offset: [240, 760, 460],
      frustumScale: 0.32,
    },
    corner: {
      id: 'corner',
      label: '角榫咬合特写',
      target: [156, 22, 148],
      offset: [560, 385, 620],
      frustumScale: 0.3,
    },
    grid: {
      id: 'grid',
      label: '十字插槽特写',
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
      description: '四边各有 3 个缺口，板内有 12 条窄槽。',
      partIndices: [0],
    },
    {
      groupIndex: 1,
      name: '前后围挡',
      codes: 'A1 · A2',
      description: '上沿两端各缺一小角，底边有 3 个凸舌。',
      partIndices: [1, 2],
    },
    {
      groupIndex: 2,
      name: '左右围挡',
      codes: 'B1 · B2',
      description: '上沿两端伸出榫齿，正好补齐 A 板的缺角。',
      partIndices: [3, 4],
    },
    {
      groupIndex: 3,
      name: '纵向隔板',
      codes: 'C1 · C2',
      description: '两端有挂钩，中间两道半深槽朝上。',
      partIndices: [5, 6],
    },
    {
      groupIndex: 4,
      name: '横向隔板',
      codes: 'D1 · D2',
      description: '两端有挂钩，中间两道半深槽朝下。',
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
      description: '四边各有 3 个缺口，板内有 12 条窄槽。',
      orientationHint: '让 BASE 刻字面朝上，字母正对自己。每一边都有 3 个缺口。',
      dimensionsText: '300 × 300 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[0],
    },
    {
      index: 1,
      id: 'A1',
      name: '前围挡',
      groupIndex: 1,
      groupName: '前后围挡',
      description: '上沿两端各缺一小角，底边有 3 个凸舌。',
      orientationHint: '刻字面朝盒外，两道长插口朝上，位于盒体前侧。',
      dimensionsText: '300 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[1],
    },
    {
      index: 2,
      id: 'A2',
      name: '后围挡',
      groupIndex: 1,
      groupName: '前后围挡',
      description: '上沿两端各缺一小角，底边有 3 个凸舌。',
      orientationHint: '刻字面朝盒外，两道长插口朝上，位于盒体后侧。',
      dimensionsText: '300 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[2],
    },
    {
      index: 3,
      id: 'B1',
      name: '左围挡',
      groupIndex: 2,
      groupName: '左右围挡',
      description: '上沿两端伸出榫齿，正好补齐 A 板的缺角。',
      orientationHint: '刻字面朝盒外，长插口朝上，从左侧水平推入与 A 板咬合。',
      dimensionsText: '300 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[3],
    },
    {
      index: 4,
      id: 'B2',
      name: '右围挡',
      groupIndex: 2,
      groupName: '左右围挡',
      description: '上沿两端伸出榫齿，正好补齐 A 板的缺角。',
      orientationHint: '刻字面朝盒外，长插口朝上，从右侧水平推入与 A 板咬合。',
      dimensionsText: '300 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[4],
    },
    {
      index: 5,
      id: 'C1',
      name: '左纵隔板',
      groupIndex: 3,
      groupName: '纵向隔板',
      description: '两端有挂钩，中间两道半深槽朝上。',
      orientationHint: '底部 3 个凸舌朝下，两端挂钩朝下，半深槽开口朝上。',
      dimensionsText: '309.3 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[5],
    },
    {
      index: 6,
      id: 'C2',
      name: '右纵隔板',
      groupIndex: 3,
      groupName: '纵向隔板',
      description: '两端有挂钩，中间两道半深槽朝上。',
      orientationHint: '底部 3 个凸舌朝下，两端挂钩朝下，半深槽开口朝上。',
      dimensionsText: '309.3 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[6],
    },
    {
      index: 7,
      id: 'D1',
      name: '前横隔板',
      groupIndex: 4,
      groupName: '横向隔板',
      description: '两端有挂钩，中间两道半深槽朝下。',
      orientationHint: '底部 3 个凸舌朝下，半深槽开口朝下，垂直插入 C 板。',
      dimensionsText: '309.3 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[7],
    },
    {
      index: 8,
      id: 'D2',
      name: '后横隔板',
      groupIndex: 4,
      groupName: '横向隔板',
      description: '两端有挂钩，中间两道半深槽朝下。',
      orientationHint: '底部 3 个凸舌朝下，半深槽开口朝下，垂直插入 C 板。',
      dimensionsText: '309.3 × 42 × 3 mm',
      anchor: CAD_CALLOUT_ANCHORS[8],
    },
  ],
  steps: [
    {
      index: 0,
      title: '清点零件',
      summary: '对照板面激光刻字，确认全部 9 件椴木板件齐全。点击零件或 3D 模型可高亮定位并查看单件轮廓。',
      highlightParts: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      actions: [],
      tipTitle: '板件识别提示',
      tip: '可点击顶部「板材编号对照」核对整板切割位置；取板时轻按边缘，避免掰断隔板挂钩。',
      durationMs: 9200,
      bodyMode: 'parts',
    },
    {
      index: 1,
      title: '放置底板',
      summary: '找到刻有 BASE 的方形底板，平放在平整的桌面上作为组装基准。',
      highlightParts: [0],
      actions: [
        '将有刻字的一面朝上，字母正对自己。靠近你的一边就是前边。',
        '检查四边的缺口和板内的窄槽，清掉残留的小木片。',
      ],
      tipTitle: '拼装提示',
      tip: '边缘的 12 个缺口用来接围挡，板内的 12 条窄槽留给九宫格隔板。',
      focusId: 'base',
      focusLabel: '查看底板窄槽',
      durationMs: 2400,
      bodyMode: 'actions',
    },
    {
      index: 2,
      title: '安装围挡',
      summary: '先立起前后两片 A 板，再从左右两侧水平推入 B 板形成外框。',
      highlightParts: [1, 2, 3, 4],
      actions: [
        '让两道长插口朝上。A1 放前面，A2 放后面，底部凸舌对准底板缺口向内推齐。',
        '扶住两片 A 板。B1 在左、B2 在右，对准两端交错的榫齿，从侧面水平推入。',
        '检查四角是否合拢，四面围挡的上沿应齐平。',
      ],
      tipTitle: '拼装提示',
      tip: '如果角榫顶住，先退出 B 板，检查上下方向和两端高度，不要从上方硬压。',
      focusId: 'corner',
      focusLabel: '查看角榫咬合',
      durationMs: 5600,
      bodyMode: 'actions',
    },
    {
      index: 3,
      title: '拼接内架',
      summary: '先在盒外把 4 片隔板拼成井字形内架，所有挂钩都朝下。',
      highlightParts: [5, 6, 7, 8],
      actions: [
        '将 C1 放左边、C2 放右边，平行立好，两道半深槽朝上。',
        'D1 在前、D2 在后，半深槽朝下。让 D 板的槽口与两块 C 板对齐，垂直插入。',
        '检查 4 个交叉点。全部插到底后，隔板的上沿应一样高。',
      ],
      tipTitle: '拼装提示',
      tip: '分不清 C 和 D 时，先看底部 3 个凸舌：凸舌朝下时，开口在上的为 C，在下的为 D。',
      focusId: 'grid',
      focusLabel: '查看十字插槽',
      durationMs: 4000,
      bodyMode: 'actions',
    },
    {
      index: 4,
      title: '放入内架',
      summary: '双手托住井字内架，从围挡正上方保持水平缓慢下放。',
      highlightParts: [5, 6, 7, 8],
      actions: [
        '让 C 板对准前后围挡的长插口，D 板对准左右围挡的长插口。',
        '确认 8 个挂钩都在围挡外侧，再缓慢下降，让底部 12 个凸舌落进底板窄槽。',
        '沿四边逐一查看，每边应有两个钩头稳妥挂在外面。',
      ],
      tipTitle: '拼装提示',
      tip: '一边落不下时，托住整个内架提起来重新对齐，不要强行掰动单个挂钩。',
      focusId: 'hook',
      focusLabel: '放大查看挂钩',
      durationMs: 4500,
      bodyMode: 'actions',
    },
    {
      index: 5,
      title: '完成检查',
      summary: '转动 3D 模型，对照实物核对以下 3 项关键装配状态。',
      highlightParts: [],
      actions: [
        '四角榫齿完全咬合，盒底放在桌面上平整不晃动。',
        '4 个十字交叉点均已插到底，形成 9 个大小一致的标准方格。',
        '每边 2 个挂钩、共 8 个挂钩全部挂在围挡外侧无翘起。',
      ],
      tipTitle: '如何安全拆卸',
      tip: '拆卸时，先竖直提起整个井字内架，等挂钩和底部凸舌完全脱开，再向外松开四面围挡。',
      focusId: 'hook',
      focusLabel: '查看挂钩位置',
      durationMs: 9200,
      bodyMode: 'inspection',
    },
  ],
  supportsCuttingSheet: true,
  supportsFlatProfile: true,
  supportsMotionDemo: false,
  buildScene: buildPrecisionGridScene,
};
