import * as THREE from 'three';

export interface ControllerBoardBuildOptions {
  parent: THREE.Group;
  maxAnisotropy: number;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  registerMesh: (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    partIndex: number,
    castShadow?: boolean
  ) => THREE.Mesh;
  registerInstanced: (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    partIndex: number,
    castShadow?: boolean
  ) => THREE.InstancedMesh;
  ledMat: THREE.MeshStandardMaterial;
}

export interface ControllerBoardAnchorResult {
  xMotorHeaderLocal: THREE.Vector3;
  limitHeaderLocal: THREE.Vector3;
  dcSocketCenterLocal: THREE.Vector3;
  pcbTopY: number;
}

// Single source of truth for the right-side END STOPS + Spindle/Coolant dual-row header
// Matches WiringDiagramModal.tsx top-to-bottom order 1:1 so silkscreen, pins & 2Pin X- plug align dead-center.
const SHIELD_WIDTH = 190;
const SHIELD_DEPTH = 140;
const SHIELD_CENTER_X = 3; // x spans [-92, +98]

const ENDSTOP_ROWS: { label: string; z: number; isTarget: boolean; isAux: boolean }[] = [
  { label: 'Z+', z: -38.0, isTarget: false, isAux: false },
  { label: 'Z-', z: -28.8, isTarget: false, isAux: false },
  { label: 'Y+', z: -19.6, isTarget: false, isAux: false },
  { label: 'Y-', z: -10.4, isTarget: false, isAux: false },
  { label: 'X+', z: -1.2, isTarget: false, isAux: false },
  { label: 'X-', z: 8.0, isTarget: true, isAux: false },
  { label: '主轴使能', z: 20.8, isTarget: false, isAux: true },
  { label: '主轴方向', z: 30.0, isTarget: false, isAux: true },
  { label: '冷却控制', z: 39.2, isTarget: false, isAux: true },
];

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createUnoPcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Classic Arduino UNO blue solder mask
  ctx.fillStyle = '#0c70b5';
  ctx.fillRect(0, 0, 1024, 768);

  // Subtle darker copper ground plane & routed traces
  ctx.strokeStyle = 'rgba(135, 210, 255, 0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 20; i++) {
    const x = 90 + i * 44;
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, 340);
    ctx.lineTo(x + 22, 362);
    ctx.lineTo(x + 22, 708);
    ctx.stroke();
  }

  // Crisp white silkscreen border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 984, 728);

  // Mounting hole annular silver rings
  const holes: [number, number][] = [
    [72, 74],
    [72, 694],
    [940, 104],
    [940, 664],
  ];
  holes.forEach(([hx, hy]) => {
    ctx.fillStyle = '#d8e3ec';
    ctx.beginPath();
    ctx.arc(hx, hy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#092338';
    ctx.beginPath();
    ctx.arc(hx, hy, 12, 0, Math.PI * 2);
    ctx.fill();
  });

  // Minimal silkscreen markings
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.fillText('主控底层板', 410, 240);
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('RESET', 52, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCncShieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Authentic deep crimson CNC Shield V3 solder mask (matches reference CAD red)
  ctx.fillStyle = '#8b1212';
  ctx.fillRect(0, 0, 1024, 768);

  // Subtle etched copper PCB traces underneath solder mask
  ctx.strokeStyle = 'rgba(240, 140, 140, 0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    const x = 64 + i * 42;
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x, 260);
    ctx.lineTo(x + 14, 274);
    ctx.lineTo(x + 14, 730);
    ctx.stroke();
  }
  for (let j = 0; j < 10; j++) {
    const y = 92 + j * 64;
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(976, y);
    ctx.stroke();
  }

  // White silkscreen border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 988, 732);

  // Solder pads along top & bottom Arduino passthrough rails
  for (let i = 0; i < 18; i++) {
    const px = 156 + i * 40;
    [46, 722].forEach((py) => {
      ctx.fillStyle = '#e4ebf0';
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c0b0b';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Silkscreen outlines around the 4 driver slots (X, Y, Z, A)
  const slots = [
    { label: 'X', x: 164, y: 120, highlight: true },
    { label: 'Y', x: 486, y: 120, highlight: false },
    { label: 'Z', x: 164, y: 428, highlight: false },
    { label: 'A', x: 486, y: 428, highlight: false },
  ];
  slots.forEach((s) => {
    ctx.strokeStyle = s.highlight ? 'rgba(254, 240, 138, 0.85)' : 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = s.highlight ? 3.5 : 2.5;
    ctx.strokeRect(s.x, s.y, 184, 244);

    ctx.fillStyle = s.highlight ? '#fef08a' : '#ffffff';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(s.label, s.x + 8, s.y - 10);
  });

  // Board title & key silkscreen labels
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.fillText('主控盒', 44, 92);
  ctx.font = 'bold 21px "JetBrains Mono", monospace';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('8.4V DC', 28, 696);
  ctx.fillText('X轴', 216, 110);

  // Exact PCB-to-canvas coordinate helpers so silkscreen aligns millimeter-for-millimeter with 3D pins
  const xToPx = (x: number) => ((x - (SHIELD_CENTER_X - SHIELD_WIDTH / 2)) / SHIELD_WIDTH) * 1024;
  const zToPx = (z: number) => ((z + SHIELD_DEPTH / 2) / SHIELD_DEPTH) * 768;

  // Section header cleanly above the END STOPS white+black dual header (clear of all motor headers)
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('限位接口区', xToPx(72), zToPx(-50.5));

  // Right-aligned row labels dead-center on every END STOPS / Spindle / Coolant pin row
  const labelRightX = xToPx(59.8);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ENDSTOP_ROWS.forEach((row) => {
    const py = zToPx(row.z);
    if (row.isTarget) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 27px "JetBrains Mono", monospace';
    } else if (row.isAux) {
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 15px "Noto Sans SC", "PingFang SC", sans-serif';
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
    }
    ctx.fillText(row.label, labelRightX, py);
  });
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds an extruded 7-fin aluminum heatsink profile (matching the A4988 heatsinks in CAD).
 * Oriented centered in X and Z, resting at local y = 0.
 */
function createFinnedHeatsinkGeometry(
  widthX: number,
  heightY: number,
  lengthZ: number,
  finCount: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const baseH = 3.2;
  const hw = widthX / 2;

  const totalGaps = finCount - 1;
  const finThick = (widthX * 0.48) / finCount;
  const gapW = (widthX - finCount * finThick) / totalGaps;

  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, heightY);

  // Step across top from right (+hw) to left (-hw) forming crisp cooling fins
  for (let i = finCount - 1; i >= 0; i--) {
    const finRight = -hw + i * (finThick + gapW) + finThick;
    const finLeft = finRight - finThick;
    shape.lineTo(finRight, heightY);
    shape.lineTo(finLeft, heightY);
    if (i > 0) {
      shape.lineTo(finLeft, baseH);
      shape.lineTo(finLeft - gapW, baseH);
    }
  }
  shape.lineTo(-hw, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -lengthZ / 2);
  return geo;
}

/**
 * Builds the sloped blue 2-pin PCB screw terminal profile (5.08mm industrial terminal block).
 * Extruded along Z (lengthZ), resting at local y = 0, facing -X.
 */
function createScrewTerminalBodyGeometry(
  widthX: number,
  heightY: number,
  lengthZ: number
): THREE.ExtrudeGeometry {
  const hw = widthX / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, heightY);
  shape.lineTo(-hw * 0.28, heightY);
  // Characteristic 45-degree sloped front shoulder facing -X
  shape.lineTo(-hw, heightY * 0.56);
  shape.lineTo(-hw, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: true,
    bevelThickness: 0.4,
    bevelSize: 0.35,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -lengthZ / 2);
  return geo;
}

/**
 * Builds a high-fidelity CAD assembly of the White 3D-Printed Cradle + Blue Arduino UNO R3
 * + Stacked Red CNC Shield V3 + 4x A4988 Stepper Drivers with 7-fin Aluminum Heatsinks,
 * USB Type-B port, DC Barrel Jack, Blue 2-Pin Screw Terminal, Tactile Reset Switches,
 * and Instanced Metallic Pin Header Forests.
 */
export function buildArduinoCncShieldAssembly(
  opts: ControllerBoardBuildOptions
): ControllerBoardAnchorResult {
  const {
    parent,
    maxAnisotropy,
    trackGeo,
    trackMat,
    trackTex,
    registerMesh,
    registerInstanced,
    ledMat,
  } = opts;

  // =========================================================================
  // Shared High-Contrast PBR Materials
  // =========================================================================
  const whiteCaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f3ef,
      roughness: 0.58,
      metalness: 0.02,
    })
  );
  const unoBlueTex = trackTex(createUnoPcbTexture(maxAnisotropy));
  const unoBlueTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: unoBlueTex,
      roughness: 0.36,
      metalness: 0.14,
    })
  );
  const unoBlueSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a5d98,
      roughness: 0.44,
      metalness: 0.14,
    })
  );
  const shieldRedTex = trackTex(createCncShieldTexture(maxAnisotropy));
  const shieldRedTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: shieldRedTex,
      roughness: 0.36,
      metalness: 0.14,
    })
  );
  const shieldRedSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x730e0e,
      roughness: 0.46,
      metalness: 0.14,
    })
  );
  const a4988RedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x820f0f,
      roughness: 0.35,
      metalness: 0.14,
    })
  );
  const socketYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a63a,
      roughness: 0.46,
      metalness: 0.06,
    })
  );
  const headerBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1652c4,
      roughness: 0.42,
      metalness: 0.06,
    })
  );
  const terminalBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a47b8,
      roughness: 0.36,
      metalness: 0.08,
    })
  );
  const headerWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  const matteBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171b20,
      roughness: 0.64,
      metalness: 0.08,
    })
  );
  const darkCavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090b0d,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const aluminumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8d0d8,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const brushedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb6c0ca,
      roughness: 0.28,
      metalness: 0.86,
    })
  );
  const pinMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdde4ec,
      roughness: 0.2,
      metalness: 0.92,
    })
  );
  const goldPinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdca734,
      roughness: 0.24,
      metalness: 0.9,
    })
  );
  const smdBrownCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c4b36,
      roughness: 0.38,
      metalness: 0.12,
    })
  );
  const unoYellowBtnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.36,
      metalness: 0.06,
    })
  );

  // =========================================================================
  // 1. White 3D-Printed Tall Protective Enclosure (y = 0..46.8 with framed side port cutouts)
  // =========================================================================
  const caseBaseShape = createRoundedRectShape(224, 166, 9);
  const caseBaseGeo = trackGeo(
    new THREE.ExtrudeGeometry(caseBaseShape, {
      depth: 10.6,
      bevelEnabled: true,
      bevelThickness: 0.8,
      bevelSize: 0.8,
      bevelSegments: 2,
    })
  );
  caseBaseGeo.rotateX(Math.PI / 2);
  const caseBaseMesh = registerMesh(parent, caseBaseGeo, whiteCaseMat, 3);
  caseBaseMesh.position.set(0, 11.4, 0);

  // Tall enclosing side walls rising from y = 11.4 up to y = 46.8 (flush around the CNC Shield deck)
  const wallH = 35.4; // y = 11.4 .. 46.8
  const wallMidY = 11.4 + wallH / 2; // 29.1
  const wallGeoLong = trackGeo(new THREE.BoxGeometry(214, wallH, 5.8));
  const backWall = registerMesh(parent, wallGeoLong, whiteCaseMat, 3);
  backWall.position.set(0, wallMidY, -79.6);
  const frontWall = registerMesh(parent, wallGeoLong, whiteCaseMat, 3);
  frontWall.position.set(0, wallMidY, 79.6);

  // Subtle decorative cooling louver recesses on front & back walls for authentic 3D-printed look
  const ventSlotGeo = trackGeo(new THREE.BoxGeometry(46, 3.2, 1.2));
  [-44, 24].forEach((vx) => {
    [22, 30, 38].forEach((vy) => {
      const fSlot = registerMesh(parent, ventSlotGeo, darkCavityMat, 3, false);
      fSlot.position.set(vx, vy, 82.2);
      const bSlot = registerMesh(parent, ventSlotGeo, darkCavityMat, 3, false);
      bSlot.position.set(vx, vy, -82.2);
    });
  });

  // Right wall (+X) full height
  const rightWall = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.8, wallH, 165)),
    whiteCaseMat,
    3
  );
  rightWall.position.set(108.8, wallMidY, 0);

  // Left wall (-X) full-height pillars + upper lintel bridges framing the Yellow Reset, USB-B & DC 8.4V ports
  [
    { z: -73.5, len: 18 }, // back-left corner post (z = -82.5 .. -64.5)
    { z: -38.5, len: 11 }, // pillar between UNO Reset (-54) & USB-B (-18)
    { z: 12.5, len: 31 },  // pillar between USB-B (-18) & DC Jack (+42)
    { z: 68.5, len: 28 },  // front-left corner post (z = +54.5 .. +82.5)
  ].forEach((pillar) => {
    const pMesh = registerMesh(
      parent,
      trackGeo(new THREE.BoxGeometry(5.8, wallH, pillar.len)),
      whiteCaseMat,
      3
    );
    pMesh.position.set(-108.8, wallMidY, pillar.z);
  });

  // Lower sill + upper lintel bridges framing the USB-B and DC 8.4V jack openings cleanly
  const usbSill = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.8, 8.2, 31)),
    whiteCaseMat,
    3
  );
  usbSill.position.set(-108.8, 15.5, -18);

  const usbLintel = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.8, 5.2, 31)),
    whiteCaseMat,
    3
  );
  usbLintel.position.set(-108.8, 44.2, -18);

  const dcSill = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.8, 8.2, 27)),
    whiteCaseMat,
    3
  );
  dcSill.position.set(-108.8, 15.5, 42);

  const dcLintel = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.8, 8.4, 27)),
    whiteCaseMat,
    3
  );
  dcLintel.position.set(-108.8, 42.6, 42);

  // Crisp "DC 8.4V" engraved badge plate on the front-left white enclosure wall right beside the DC jack
  const dcBadgeCanvas = document.createElement('canvas');
  dcBadgeCanvas.width = 256;
  dcBadgeCanvas.height = 96;
  const bCtx = dcBadgeCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0f2f29';
  bCtx.fillRect(0, 0, 256, 96);
  bCtx.strokeStyle = '#5eead4';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(4, 4, 248, 88);
  bCtx.fillStyle = '#fef08a';
  bCtx.font = 'bold 42px "JetBrains Mono", monospace';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('DC 8.4V', 128, 50);
  const dcBadgeTex = trackTex(new THREE.CanvasTexture(dcBadgeCanvas));
  dcBadgeTex.colorSpace = THREE.SRGBColorSpace;
  dcBadgeTex.anisotropy = maxAnisotropy;
  const dcBadgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: dcBadgeTex,
      roughness: 0.38,
      metalness: 0.08,
    })
  );
  const dcBadgeSide = registerMesh(
    parent,
    trackGeo(new THREE.PlaneGeometry(24, 9)),
    dcBadgeMat,
    3,
    false
  );
  dcBadgeSide.rotation.y = -Math.PI / 2;
  dcBadgeSide.position.set(-111.9, 42.6, 42);

  const dcBadgeFront = registerMesh(
    parent,
    trackGeo(new THREE.PlaneGeometry(34, 12.5)),
    dcBadgeMat,
    3,
    false
  );
  dcBadgeFront.position.set(-84, 30, 82.7);

  // 4 internal corner standoffs + M3 silver mounting screw heads holding the Blue UNO board
  const standoffGeo = trackGeo(new THREE.CylinderGeometry(5.2, 5.8, 4.0, 16));
  const screwHeadGeo = trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 2.2, 12));
  [
    [-93, -60],
    [-93, 60],
    [88, -56],
    [88, 56],
  ].forEach(([sx, sz]) => {
    const boss = registerMesh(parent, standoffGeo, whiteCaseMat, 3);
    boss.position.set(sx, 13.4, sz);
    const screw = registerMesh(parent, screwHeadGeo, brushedSteelMat, 3, false);
    screw.position.set(sx, 21.1, sz);
  });

  // =========================================================================
  // 2. Lower Tier: Blue Arduino UNO R3 PCB (y = 15.4 .. 20.0)
  // =========================================================================
  const unoTopY = 20.0;
  const unoPcbMats = [
    unoBlueSideMat,
    unoBlueSideMat,
    unoBlueTopMat,
    unoBlueSideMat,
    unoBlueSideMat,
    unoBlueSideMat,
  ];
  const unoPcb = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(204, 4.6, 146)),
    unoPcbMats,
    3
  );
  unoPcb.position.set(-4, 17.7, 0);

  // Subtle metallic bevelled front notch tabs on the +X side of the UNO
  const unoTab = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5, 4.6, 108)),
    unoBlueSideMat,
    3
  );
  unoTab.position.set(100.5, 17.7, 0);

  // --- 2a. Hollow Brushed-Steel USB Type-B Connector (left-center edge of Blue UNO) ---
  const usbGroup = new THREE.Group();
  usbGroup.position.set(-97, unoTopY, -18);
  parent.add(usbGroup);

  const usbW = 28; // along X
  const usbH = 21; // along Y
  const usbD = 26; // along Z
  const usbWallT = 2.0;

  // Rear solid shell + 4 hollow front shroud walls so the recessed USB-B cavity is truly 3D
  const usbRear = registerMesh(
    usbGroup,
    trackGeo(new THREE.BoxGeometry(10, usbH, usbD)),
    brushedSteelMat,
    3
  );
  usbRear.position.set(9, usbH / 2, 0);

  const usbTop = registerMesh(
    usbGroup,
    trackGeo(new THREE.BoxGeometry(usbW, usbWallT, usbD)),
    brushedSteelMat,
    3
  );
  usbTop.position.set(0, usbH - usbWallT / 2, 0);

  const usbBot = registerMesh(
    usbGroup,
    trackGeo(new THREE.BoxGeometry(usbW, usbWallT, usbD)),
    brushedSteelMat,
    3
  );
  usbBot.position.set(0, usbWallT / 2, 0);

  const usbSideGeo = trackGeo(new THREE.BoxGeometry(usbW, usbH - usbWallT * 2, usbWallT));
  [-1, 1].forEach((dir) => {
    const wall = registerMesh(usbGroup, usbSideGeo, brushedSteelMat, 3);
    wall.position.set(0, usbH / 2, dir * (usbD / 2 - usbWallT / 2));
  });

  // Dark inner cavity backing + white/grey trapezoid center tongue + 4 gold USB contacts
  const usbCavityBack = registerMesh(
    usbGroup,
    trackGeo(new THREE.BoxGeometry(1.5, usbH - 4.2, usbD - 4.2)),
    darkCavityMat,
    3,
    false
  );
  usbCavityBack.position.set(3.5, usbH / 2, 0);

  const usbTongue = registerMesh(
    usbGroup,
    trackGeo(new THREE.BoxGeometry(14, 8.5, 11)),
    headerWhiteMat,
    3,
    false
  );
  usbTongue.position.set(-4.5, usbH / 2 - 0.5, 0);

  const usbContactGeo = trackGeo(new THREE.BoxGeometry(10, 1.0, 1.8));
  [
    [-3.5, usbH / 2 + 4.1, -2.8],
    [-3.5, usbH / 2 + 4.1, 2.8],
    [-3.5, usbH / 2 - 5.1, -2.8],
    [-3.5, usbH / 2 - 5.1, 2.8],
  ].forEach(([cx, cy, cz]) => {
    const pin = registerMesh(usbGroup, usbContactGeo, goldPinMat, 3, false);
    pin.position.set(cx, cy, cz);
  });

  // Side retention latch dimples on USB-B shell
  const usbDimpleGeo = trackGeo(new THREE.BoxGeometry(6, 4.5, 0.8));
  [-1, 1].forEach((dir) => {
    const dimple = registerMesh(usbGroup, usbDimpleGeo, darkCavityMat, 3, false);
    dimple.position.set(-4, usbH / 2, dir * (usbD / 2 + 0.2));
  });

  // --- 2b. Sculpted Black DC 5.5x2.1mm Barrel Jack (front-left edge of Blue UNO, z = +42) ---
  const dcSocketCenterLocal = new THREE.Vector3(-110, 28.5, 42);
  const dcGroup = new THREE.Group();
  dcGroup.position.set(-96, unoTopY, 42);
  parent.add(dcGroup);

  const dcBody = registerMesh(
    dcGroup,
    trackGeo(new THREE.BoxGeometry(26, 17, 19)),
    matteBlackMat,
    3
  );
  dcBody.position.set(0, 8.5, 0);

  // Raised circular front face bezel protruding to x = -110 (local -14)
  const dcBezel = registerMesh(
    dcGroup,
    trackGeo(new THREE.CylinderGeometry(8.2, 8.6, 3.2, 24)),
    matteBlackMat,
    3
  );
  dcBezel.rotation.z = Math.PI / 2;
  dcBezel.position.set(-13.8, 8.5, 0);

  // Deep circular dark bore + centered bright metallic contact pin
  const dcBore = registerMesh(
    dcGroup,
    trackGeo(new THREE.CylinderGeometry(5.6, 5.6, 3.6, 20)),
    darkCavityMat,
    3,
    false
  );
  dcBore.rotation.z = Math.PI / 2;
  dcBore.position.set(-14.0, 8.5, 0);

  const dcPin = registerMesh(
    dcGroup,
    trackGeo(new THREE.CylinderGeometry(1.65, 1.65, 9.0, 14)),
    pinMetalMat,
    3,
    false
  );
  dcPin.rotation.z = Math.PI / 2;
  dcPin.position.set(-11.2, 8.5, 0);

  // --- 2c. SOT-223 Voltage Regulator between USB-B and DC Barrel Jack ---
  const regGroup = new THREE.Group();
  regGroup.position.set(-97.5, unoTopY, 12);
  parent.add(regGroup);

  const regBody = registerMesh(
    regGroup,
    trackGeo(new THREE.BoxGeometry(9.5, 3.4, 13.5)),
    matteBlackMat,
    3
  );
  regBody.position.set(0, 1.7, 0);

  const regTab = registerMesh(
    regGroup,
    trackGeo(new THREE.BoxGeometry(4.2, 1.2, 7.6)),
    brushedSteelMat,
    3,
    false
  );
  regTab.position.set(6.2, 0.7, 0);

  const regLeadGeo = trackGeo(new THREE.BoxGeometry(3.6, 1.1, 1.8));
  [-4.2, 0, 4.2].forEach((lz) => {
    const lead = registerMesh(regGroup, regLeadGeo, brushedSteelMat, 3, false);
    lead.position.set(-6.0, 0.65, lz);
  });

  // --- 2d. Yellow Tactile Reset Switch on Blue UNO Corner (exposed ledge, z = -54) ---
  const unoRstGroup = new THREE.Group();
  unoRstGroup.position.set(-98, unoTopY, -54);
  parent.add(unoRstGroup);

  const unoRstBase = registerMesh(
    unoRstGroup,
    trackGeo(new THREE.BoxGeometry(11.5, 3.4, 11.5)),
    headerWhiteMat,
    3
  );
  unoRstBase.position.set(0, 1.7, 0);

  const unoRstCapMetal = registerMesh(
    unoRstGroup,
    trackGeo(new THREE.BoxGeometry(10.8, 0.9, 10.8)),
    brushedSteelMat,
    3,
    false
  );
  unoRstCapMetal.position.set(0, 3.7, 0);

  const unoRstPlunger = registerMesh(
    unoRstGroup,
    trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 3.4, 18)),
    unoYellowBtnMat,
    3
  );
  unoRstPlunger.position.set(0, 5.2, 0);

  const smdLegGeo = trackGeo(new THREE.BoxGeometry(2.6, 1.0, 1.6));
  [
    [-6.6, -3.5],
    [-6.6, 3.5],
    [6.6, -3.5],
    [6.6, 3.5],
  ].forEach(([lx, lz]) => {
    const leg = registerMesh(unoRstGroup, smdLegGeo, pinMetalMat, 3, false);
    leg.position.set(lx, 0.6, lz);
  });

  // --- 2e. UNO Interior ATmega328P DIP-28 + 16MHz Crystal (visible peeking under Shield) ---
  const atmegaChip = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(58, 6.5, 16)),
    matteBlackMat,
    3
  );
  atmegaChip.position.set(14, unoTopY + 3.25, 20);

  const crystalBody = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(15, 4.0, 7.5)),
    aluminumMat,
    3,
    false
  );
  crystalBody.position.set(-46, unoTopY + 2.0, -10);

  // --- 2f. Black Dual-Segment Stacking Female Headers (bridging UNO y=20 to Shield y=44) ---
  const stackH = 24.0;
  const stackY = unoTopY + stackH / 2;
  const stackBlocks: { x: number; z: number; len: number }[] = [
    // Front (+Z) dual segments (iconic black side blocks in CAD reference)
    { x: -34, z: 62.5, len: 52 },
    { x: 35, z: 62.5, len: 74 },
    // Back (-Z) dual segments
    { x: -28, z: -62.5, len: 64 },
    { x: 41, z: -62.5, len: 62 },
  ];
  stackBlocks.forEach((b) => {
    const blk = registerMesh(
      parent,
      trackGeo(new THREE.BoxGeometry(b.len, stackH, 8.2)),
      matteBlackMat,
      3
    );
    blk.position.set(b.x, stackY, b.z);
  });

  // =========================================================================
  // 3. Upper Tier: Red CNC Shield V3 PCB (y = 44.0 .. 48.6)
  // =========================================================================
  const shieldBotY = 44.0;
  const shieldThick = 4.6;
  const pcbTopY = shieldBotY + shieldThick; // 48.6

  const shieldPcbMats = [
    shieldRedSideMat,
    shieldRedSideMat,
    shieldRedTopMat,
    shieldRedSideMat,
    shieldRedSideMat,
    shieldRedSideMat,
  ];
  // Offset to x = +3 (span x ∈ [-92, +98]) so the Blue UNO's yellow reset, USB-B & DC jack peek out naturally
  const shieldPcb = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(190, shieldThick, 140)),
    shieldPcbMats,
    3
  );
  shieldPcb.position.set(3, shieldBotY + shieldThick / 2, 0);

  // --- 3a. Black Tactile Reset Switch on CNC Shield Top-Left Corner ---
  const shieldRstGroup = new THREE.Group();
  shieldRstGroup.position.set(-80, pcbTopY, -54);
  parent.add(shieldRstGroup);

  const sRstBody = registerMesh(
    shieldRstGroup,
    trackGeo(new THREE.BoxGeometry(13.5, 5.2, 13.5)),
    matteBlackMat,
    3
  );
  sRstBody.position.set(0, 2.6, 0);

  const sRstPlate = registerMesh(
    shieldRstGroup,
    trackGeo(new THREE.BoxGeometry(12.6, 0.9, 12.6)),
    brushedSteelMat,
    3,
    false
  );
  sRstPlate.position.set(0, 5.5, 0);

  const sRstCap = registerMesh(
    shieldRstGroup,
    trackGeo(new THREE.CylinderGeometry(4.0, 4.0, 4.2, 18)),
    matteBlackMat,
    3
  );
  sRstCap.position.set(0, 7.6, 0);

  [
    [-7.4, -4.2],
    [-7.4, 4.2],
    [7.4, -4.2],
    [7.4, 4.2],
  ].forEach(([lx, lz]) => {
    const leg = registerMesh(shieldRstGroup, smdLegGeo, pinMetalMat, 3, false);
    leg.position.set(lx, 0.65, lz);
  });

  // --- 3b. Power Status Indicator LED (lights emerald green when 12V DC is seated) ---
  const ledCollar = registerMesh(
    parent,
    trackGeo(new THREE.CylinderGeometry(4.2, 4.6, 2.4, 14)),
    matteBlackMat,
    3,
    false
  );
  ledCollar.position.set(-80, pcbTopY + 1.2, -37);

  const powerLed = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(3.6, 14, 14)),
    ledMat
  );
  powerLed.position.set(-80, pcbTopY + 3.2, -37);
  parent.add(powerLed);

  // --- 3c. Sculpted Cobalt-Blue 2-Pin Power Screw Terminal (bottom-left, z = +42) ---
  const termGroup = new THREE.Group();
  termGroup.position.set(-79, pcbTopY, 42);
  parent.add(termGroup);

  const termBodyGeo = trackGeo(createScrewTerminalBodyGeometry(22, 21, 32));
  registerMesh(termGroup, termBodyGeo, terminalBlueMat, 3);

  // Two recessed circular screw wells + metallic slotted/Phillips screw heads on top
  const wellGeo = trackGeo(new THREE.CylinderGeometry(5.8, 5.8, 1.4, 18));
  const screwHeadTermGeo = trackGeo(new THREE.CylinderGeometry(4.9, 4.9, 1.8, 18));
  const slotBarGeo = trackGeo(new THREE.BoxGeometry(6.4, 0.7, 1.2));
  const wireHoleGeo = trackGeo(new THREE.BoxGeometry(3.2, 8.2, 8.8));

  [-7.6, 7.6].forEach((tz) => {
    const well = registerMesh(termGroup, wellGeo, darkCavityMat, 3, false);
    well.position.set(2.5, 20.8, tz);

    const head = registerMesh(termGroup, screwHeadTermGeo, aluminumMat, 3, false);
    head.position.set(2.5, 20.6, tz);

    const slotA = registerMesh(termGroup, slotBarGeo, darkCavityMat, 3, false);
    slotA.position.set(2.5, 21.6, tz);

    const slotB = registerMesh(termGroup, slotBarGeo, darkCavityMat, 3, false);
    slotB.rotation.y = Math.PI / 2;
    slotB.position.set(2.5, 21.6, tz);

    // Wire-entry clamping openings on the -X face
    const entry = registerMesh(termGroup, wireHoleGeo, darkCavityMat, 3, false);
    entry.position.set(-9.8, 6.2, tz);
  });

  // --- 3d. Left-Edge Control/Jumper Pin Header Bases (White/Blue & Yellow/Blue like CAD) ---
  // Bank 1 (White + Blue 2x6 header)
  const bank1White = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.2, 5.6, 34)),
    headerWhiteMat,
    3
  );
  bank1White.position.set(-82.5, pcbTopY + 2.8, -12);

  const bank1Blue = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.2, 5.6, 34)),
    headerBlueMat,
    3
  );
  bank1Blue.position.set(-76.5, pcbTopY + 2.8, -12);

  // Bank 2 (Yellow + Blue 2x4 + 2x4 cluster)
  const bank2Yellow = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(10.5, 5.6, 17)),
    socketYellowMat,
    3
  );
  bank2Yellow.position.set(-79.5, pcbTopY + 2.8, 15);

  const bank2Blue = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(5.2, 5.6, 17)),
    headerBlueMat,
    3
  );
  bank2Blue.position.set(-71.5, pcbTopY + 2.8, 15);

  // =========================================================================
  // 4. Stepper Driver Slots (2×2 Grid: X Populated with A4988; Y, Z, A Empty Sockets)
  // =========================================================================
  const driverSlots: { name: string; x: number; z: number; hasDriver: boolean }[] = [
    { name: 'X', x: -46, z: -24, hasDriver: true },
    { name: 'Y', x: 14, z: -24, hasDriver: false },
    { name: 'Z', x: -46, z: 32, hasDriver: false },
    { name: 'A', x: 14, z: 32, hasDriver: false },
  ];

  // Shared geometries reused cleanly across driver slots
  const yellowRailGeo = trackGeo(new THREE.BoxGeometry(6.0, 14.5, 42));
  const emptyRailHoleGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.8, 2.6));
  const microstepBaseGeo = trackGeo(new THREE.BoxGeometry(10.5, 4.2, 15.5));
  const blackSpacerGeo = trackGeo(new THREE.BoxGeometry(5.6, 4.0, 42));
  const a4988PcbGeo = trackGeo(new THREE.BoxGeometry(34, 3.0, 44));
  const capBodyGeo = trackGeo(new THREE.CylinderGeometry(7.2, 7.2, 13.5, 20));
  const capTopVentGeo = trackGeo(new THREE.CylinderGeometry(5.8, 5.8, 0.7, 16));
  const thermalPadGeo = trackGeo(new THREE.BoxGeometry(19.5, 1.0, 21.5));
  const finnedHeatsinkGeo = trackGeo(createFinnedHeatsinkGeometry(21.5, 14.5, 22.5, 7));
  const trimBaseGeo = trackGeo(new THREE.BoxGeometry(6.6, 2.4, 6.6));
  const trimDialGeo = trackGeo(new THREE.CylinderGeometry(2.5, 2.5, 1.0, 16));
  const trimSlotGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.5, 0.8));
  const mlccBodyGeo = trackGeo(new THREE.BoxGeometry(6.6, 4.2, 4.4));
  const mlccEndGeo = trackGeo(new THREE.BoxGeometry(1.3, 4.3, 4.5));

  // Curved silver capacitor wire lead geometry (iconic detail inside each driver socket)
  const capLeadCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.2, 5.5, 4.5),
    new THREE.Vector3(-5.8, 4.2, 11.5),
    new THREE.Vector3(-5.8, 0, 12.2),
  ]);
  const capLeadGeoL = trackGeo(new THREE.TubeGeometry(capLeadCurveL, 12, 0.55, 6, false));
  const capLeadCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.2, 5.5, 4.5),
    new THREE.Vector3(5.8, 4.2, 11.5),
    new THREE.Vector3(5.8, 0, 12.2),
  ]);
  const capLeadGeoR = trackGeo(new THREE.TubeGeometry(capLeadCurveR, 12, 0.55, 6, false));

  // Accumulate transforms for InstancedMesh batches (short pins + tiny SMD chips + empty socket holes)
  const shortPinPositions: THREE.Vector3[] = [];
  const smdChipTransforms: { pos: THREE.Vector3; rotY: number }[] = [];
  const emptySocketHolePositions: THREE.Vector3[] = [];

  driverSlots.forEach((drv) => {
    const drvGroup = new THREE.Group();
    drvGroup.position.set(drv.x, pcbTopY, drv.z);
    parent.add(drvGroup);

    // 4a. Tall mustard-yellow female socket rails (present on all 4 CNC Shield slots)
    [-13.5, 13.5].forEach((dx) => {
      const yRail = registerMesh(drvGroup, yellowRailGeo, socketYellowMat, 3);
      yRail.position.set(dx, 7.25, 0);

      if (drv.hasDriver) {
        // Black male header spacer bar seated atop each yellow socket
        const bSpacer = registerMesh(drvGroup, blackSpacerGeo, matteBlackMat, 3);
        bSpacer.position.set(dx, 16.5, 0);
      } else {
        // Exposed dark female pin-socket holes along top of empty yellow rails
        for (let p = 0; p < 8; p++) {
          const pz = -17.5 + p * 5.0;
          emptySocketHolePositions.push(
            new THREE.Vector3(drv.x + dx, pcbTopY + 14.3, drv.z + pz)
          );
        }
      }
    });

    // 4b. Black cylindrical electrolytic capacitor with silver top vent & curved leads inside every slot
    const capBody = registerMesh(drvGroup, capBodyGeo, matteBlackMat, 3);
    capBody.rotation.x = Math.PI / 2;
    capBody.position.set(0, 7.4, -7.0);

    const capVent = registerMesh(drvGroup, capTopVentGeo, aluminumMat, 3, false);
    capVent.rotation.x = Math.PI / 2;
    capVent.position.set(0, 7.4, -13.9);

    const leadL = registerMesh(drvGroup, capLeadGeoL, pinMetalMat, 3, false);
    leadL.position.z = -4.5;
    const leadR = registerMesh(drvGroup, capLeadGeoR, pinMetalMat, 3, false);
    leadR.position.z = -4.5;

    if (!drv.hasDriver) {
      // Exposed M0/M1/M2 2×3 microstepping jumper pin array inside unoccupied Y, Z, A sockets
      const msBase = registerMesh(drvGroup, microstepBaseGeo, matteBlackMat, 3, false);
      msBase.position.set(0, 2.1, 11.5);
      for (let r = 0; r < 3; r++) {
        const mz = 7.2 + r * 4.3;
        shortPinPositions.push(new THREE.Vector3(drv.x - 2.6, pcbTopY + 6.4, drv.z + mz));
        shortPinPositions.push(new THREE.Vector3(drv.x + 2.6, pcbTopY + 6.4, drv.z + mz));
      }
      return;
    }

    // 4c. Deep crimson A4988 carrier PCB (X-axis only)
    const aBoard = registerMesh(drvGroup, a4988PcbGeo, a4988RedMat, 3);
    aBoard.position.set(0, 20.0, 0);

    // 4d. Dark thermal pad + 7-Fin Extruded Aluminum Heatsink
    const tPad = registerMesh(drvGroup, thermalPadGeo, matteBlackMat, 3, false);
    tPad.position.set(0, 22.0, -0.5);

    const heatsink = registerMesh(drvGroup, finnedHeatsinkGeo, aluminumMat, 3);
    heatsink.position.set(0, 22.5, -0.5);

    // 4e. Silver Rotary Vref Trim Potentiometer (at -Z end of A4988)
    const trimBase = registerMesh(drvGroup, trimBaseGeo, brushedSteelMat, 3, false);
    trimBase.position.set(4.5, 22.7, -16.8);

    const trimDial = registerMesh(drvGroup, trimDialGeo, aluminumMat, 3, false);
    trimDial.position.set(4.5, 24.3, -16.8);

    const trimSlotA = registerMesh(drvGroup, trimSlotGeo, darkCavityMat, 3, false);
    trimSlotA.position.set(4.5, 24.9, -16.8);
    const trimSlotB = registerMesh(drvGroup, trimSlotGeo, darkCavityMat, 3, false);
    trimSlotB.rotation.y = Math.PI / 2;
    trimSlotB.position.set(4.5, 24.9, -16.8);

    // 4f. Warm-brown Ceramic MLCC Capacitor with silver end-caps (at +Z end of A4988)
    const mlcc = registerMesh(drvGroup, mlccBodyGeo, smdBrownCapMat, 3, false);
    mlcc.position.set(-4.0, 23.6, 16.5);
    [-3.3, 3.3].forEach((ex) => {
      const capEnd = registerMesh(drvGroup, mlccEndGeo, pinMetalMat, 3, false);
      capEnd.position.set(-4.0 + ex, 23.6, 16.5);
    });

    // 4g. Queue 16 soldered header pin tips along both edges of the X-axis A4988 PCB
    for (let p = 0; p < 8; p++) {
      const pz = -17.5 + p * 5.0;
      shortPinPositions.push(new THREE.Vector3(drv.x - 13.5, pcbTopY + 22.2, drv.z + pz));
      shortPinPositions.push(new THREE.Vector3(drv.x + 13.5, pcbTopY + 22.2, drv.z + pz));
    }

    // 4h. Queue 6 tiny SMD resistors/caps around the X-axis A4988 top face
    [
      [-6.5, -16.5, 0],
      [-6.5, -13.2, 0],
      [6.5, 16.2, Math.PI / 2],
      [3.5, 16.2, Math.PI / 2],
      [7.8, 12.6, 0],
      [-7.8, 12.6, 0],
    ].forEach(([sx, sz, rotY]) => {
      smdChipTransforms.push({
        pos: new THREE.Vector3(drv.x + sx, pcbTopY + 22.1, drv.z + sz),
        rotY,
      });
    });
  });

  // Batch empty female socket pin-holes on Y, Z, A yellow rails into one InstancedMesh
  if (emptySocketHolePositions.length > 0) {
    const holeDummy = new THREE.Object3D();
    const emptyHoleInst = registerInstanced(
      parent,
      emptyRailHoleGeo,
      darkCavityMat,
      emptySocketHolePositions.length,
      3,
      false
    );
    emptySocketHolePositions.forEach((p, idx) => {
      holeDummy.position.copy(p);
      holeDummy.updateMatrix();
      emptyHoleInst.setMatrixAt(idx, holeDummy.matrix);
    });
    emptyHoleInst.instanceMatrix.needsUpdate = true;
    emptyHoleInst.computeBoundingSphere();
  }

  // =========================================================================
  // 5. Stepper Motor 4-Pin Headers & END STOPS Dual-Row Headers
  // =========================================================================
  const tallPinPositions: THREE.Vector3[] = [];

  // 5a. X-axis 4-Pin Motor Header (Part 4 interactive — EXACT original X=-16, Z=-24)
  const xMotorHeaderLocal = new THREE.Vector3(-16, pcbTopY + 5.0, -24);
  const motorHeaderBaseGeo = trackGeo(new THREE.BoxGeometry(8.2, 5.2, 36));
  const xMotorHeaderMesh = registerMesh(parent, motorHeaderBaseGeo, matteBlackMat, 4);
  xMotorHeaderMesh.position.set(-16, pcbTopY + 2.6, -24);

  // Y, Z, A 4-Pin Motor Headers (Part 3 visual completeness)
  const otherMotorHeaders: [number, number][] = [
    [-16, 32], // Z-axis
    [43, -24], // Y-axis
    [43, 32], // A-axis
  ];
  otherMotorHeaders.forEach(([hx, hz]) => {
    const hMesh = registerMesh(parent, motorHeaderBaseGeo, matteBlackMat, 3);
    hMesh.position.set(hx, pcbTopY + 2.6, hz);
  });

  // Queue 4 tall vertical metallic square pins for each of the 4 motor headers
  [
    [-16, -24],
    [-16, 32],
    [43, -24],
    [43, 32],
  ].forEach(([hx, hz]) => {
    for (let i = 0; i < 4; i++) {
      tallPinPositions.push(
        new THREE.Vector3(hx, pcbTopY + 11.4, hz - 13.5 + i * 9.0)
      );
    }
  });

  // 5b. END STOPS Dual-Row Headers (Part 5 interactive — White inner X=+66, Black outer X=+78)
  const xMinRow = ENDSTOP_ROWS.find((r) => r.isTarget)!;
  const limitHeaderLocal = new THREE.Vector3(72, pcbTopY + 6.0, xMinRow.z);
  const endstopBaseGeo = trackGeo(new THREE.BoxGeometry(8.5, 6.2, 90));
  const whiteEndstopRow = registerMesh(parent, endstopBaseGeo, headerWhiteMat, 5);
  whiteEndstopRow.position.set(66, pcbTopY + 3.1, 0.6);

  const blackEndstopRow = registerMesh(parent, endstopBaseGeo, matteBlackMat, 5);
  blackEndstopRow.position.set(78, pcbTopY + 3.1, 0.6);

  // Queue exact 9 pairs of tall metallic pins matching ENDSTOP_ROWS (Z+..X- & spindle/coolant)
  ENDSTOP_ROWS.forEach((row) => {
    tallPinPositions.push(new THREE.Vector3(66, pcbTopY + 12.0, row.z));
    tallPinPositions.push(new THREE.Vector3(78, pcbTopY + 12.0, row.z));
  });

  // 5c. Far-Right Tall Passthrough/Control Pin Comb (shifted cleanly right for 2Pin plug clearance)
  const rightCombBase = registerMesh(
    parent,
    trackGeo(new THREE.BoxGeometry(7.2, 5.2, 106)),
    matteBlackMat,
    3
  );
  rightCombBase.position.set(91.4, pcbTopY + 2.6, -1);
  for (let i = 0; i < 14; i++) {
    const pz = -50 + i * 7.6;
    tallPinPositions.push(new THREE.Vector3(89.5, pcbTopY + 13.2, pz));
    tallPinPositions.push(new THREE.Vector3(93.3, pcbTopY + 13.2, pz));
  }

  // 5d. Queue Left-Edge Jumper Bank tall pins (Bank 1 White+Blue 2×6 & Bank 2 Yellow+Blue)
  for (let i = 0; i < 6; i++) {
    const pz = -26.5 + i * 5.8;
    tallPinPositions.push(new THREE.Vector3(-82.5, pcbTopY + 11.6, pz));
    tallPinPositions.push(new THREE.Vector3(-76.5, pcbTopY + 11.6, pz));
  }
  for (let i = 0; i < 3; i++) {
    const pz = 9.2 + i * 5.8;
    tallPinPositions.push(new THREE.Vector3(-82.2, pcbTopY + 11.6, pz));
    tallPinPositions.push(new THREE.Vector3(-76.8, pcbTopY + 11.6, pz));
    tallPinPositions.push(new THREE.Vector3(-71.5, pcbTopY + 11.6, pz));
  }

  // 5e. Queue Arduino Shield front & back through-hole pin tips above the black stacking headers
  for (let i = 0; i < 18; i++) {
    const px = -54 + i * 7.4;
    if (Math.abs(px + 2) < 3.5) continue; // Authentic UNO header pitch gap
    shortPinPositions.push(new THREE.Vector3(px, pcbTopY + 1.8, 62.5));
    shortPinPositions.push(new THREE.Vector3(px, pcbTopY + 1.8, -62.5));
  }

  // =========================================================================
  // 6. InstancedMesh Batches (High-Performance CAD Pin Forests & SMD Parts)
  // =========================================================================
  const dummy = new THREE.Object3D();

  // Batch A: Tall Vertical Square Metallic Header Pins
  const tallPinGeo = trackGeo(new THREE.BoxGeometry(1.65, 13.5, 1.65));
  const tallPinInst = registerInstanced(
    parent,
    tallPinGeo,
    pinMetalMat,
    tallPinPositions.length,
    3,
    false
  );
  tallPinPositions.forEach((p, idx) => {
    dummy.position.copy(p);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tallPinInst.setMatrixAt(idx, dummy.matrix);
  });
  tallPinInst.instanceMatrix.needsUpdate = true;
  tallPinInst.computeBoundingSphere();

  // Batch B: Short Through-Hole Soldered Pin Tips (A4988 & Shield Edges)
  const shortPinGeo = trackGeo(new THREE.BoxGeometry(1.35, 3.6, 1.35));
  const shortPinInst = registerInstanced(
    parent,
    shortPinGeo,
    pinMetalMat,
    shortPinPositions.length,
    3,
    false
  );
  shortPinPositions.forEach((p, idx) => {
    dummy.position.copy(p);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    shortPinInst.setMatrixAt(idx, dummy.matrix);
  });
  shortPinInst.instanceMatrix.needsUpdate = true;
  shortPinInst.computeBoundingSphere();

  // Batch C: Tiny Dark SMD Resistors & Decoupling Capacitors
  const smdChipGeo = trackGeo(new THREE.BoxGeometry(2.6, 1.1, 1.45));
  const smdChipInst = registerInstanced(
    parent,
    smdChipGeo,
    matteBlackMat,
    smdChipTransforms.length,
    3,
    false
  );
  smdChipTransforms.forEach((item, idx) => {
    dummy.position.copy(item.pos);
    dummy.rotation.set(0, item.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    smdChipInst.setMatrixAt(idx, dummy.matrix);
  });
  smdChipInst.instanceMatrix.needsUpdate = true;
  smdChipInst.computeBoundingSphere();

  return {
    xMotorHeaderLocal,
    limitHeaderLocal,
    dcSocketCenterLocal,
    pcbTopY,
  };
}
