import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  BuiltKitScene,
  CameraPreset,
  ComplexInspectionInteractiveState,
  PropKitDefinition,
  TargetSearchInteractiveState,
} from '../kits/types';

export interface AssemblyViewportHandle {
  goToPreset: (preset: CameraPreset, frustumOverride?: number) => void;
  zoomBy: (factor: number) => void;
}

interface AssemblyViewportProps {
  kit: PropKitDefinition;
  stepIndex: number;
  progress: number;
  exploded: boolean;
  focusId: string | null;
  motionPosition: number;
  targetSearchState?: TargetSearchInteractiveState;
  complexInspectionState?: ComplexInspectionInteractiveState;
  selectedPartIndex: number | null;
  hoveredPartIndex: number | null;
  showLabels: boolean;
  onSelectPart: (partIndex: number | null) => void;
  onHoverPart: (partIndex: number | null) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const isSoft = /SwiftShader|llvmpipe|Software|Basic Render|WARP/i.test(
      rendererStr
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _worldPos = new THREE.Vector3();
const _projPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

export const AssemblyViewport = forwardRef<
  AssemblyViewportHandle,
  AssemblyViewportProps
>(function AssemblyViewport(
  {
    kit,
    stepIndex,
    progress,
    exploded,
    focusId,
    motionPosition,
    targetSearchState,
    complexInspectionState,
    selectedPartIndex,
    hoveredPartIndex,
    showLabels,
    onSelectPart,
    onHoverPart,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const svgLinesRef = useRef<SVGSVGElement | null>(null);
  const labelsHostRef = useRef<HTMLDivElement | null>(null);

  const [contextLost, setContextLost] = useState(false);

  // Keep latest callbacks & reactive state in refs so WebGLRenderer is never recreated on UI updates
  const propsRef = useRef({
    kit,
    stepIndex,
    progress,
    exploded,
    focusId,
    motionPosition,
    targetSearchState,
    complexInspectionState,
    selectedPartIndex,
    hoveredPartIndex,
    showLabels,
    onSelectPart,
    onHoverPart,
  });
  propsRef.current = {
    kit,
    stepIndex,
    progress,
    exploded,
    focusId,
    motionPosition,
    targetSearchState,
    complexInspectionState,
    selectedPartIndex,
    hoveredPartIndex,
    showLabels,
    onSelectPart,
    onHoverPart,
  };

  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.OrthographicCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    builtKit: BuiltKitScene | null;
    currentFrustum: number;
    targetFrustum: number;
    goalTarget: THREE.Vector3;
    goalPos: THREE.Vector3;
    goalZoom: number;
    animatingCamera: boolean;
    labelButtons: HTMLButtonElement[];
    leaderLines: SVGLineElement[];
    leaderDots: SVGCircleElement[];
    requestRender: () => void;
    updateCallouts: () => void;
    syncPoseAndHighlight: () => void;
    setCameraGoal: (
      preset: CameraPreset,
      frustumOverride?: number,
      immediate?: boolean
    ) => void;
    zoomBy: (factor: number) => void;
  } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      goToPreset(preset: CameraPreset, frustumOverride?: number) {
        engineRef.current?.setCameraGoal(preset, frustumOverride, false);
      },
      zoomBy(factor: number) {
        engineRef.current?.zoomBy(factor);
      },
    }),
    []
  );

  // Mount Three.js engine once
  useEffect(() => {
    const container = containerRef.current;
    const canvasMount = canvasMountRef.current;
    if (!container || !canvasMount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const desktopLayout = window.matchMedia('(min-width: 64rem)');
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvasMount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio IBL environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Three-point workshop studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf6fbf8, 0xd8d2c6, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.08);
    keyLight.position.set(240, 390, 260);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -330;
      keyLight.shadow.camera.right = 330;
      keyLight.shadow.camera.top = 330;
      keyLight.shadow.camera.bottom = -330;
      keyLight.shadow.camera.near = 60;
      keyLight.shadow.camera.far = 1100;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.6;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9ece6, 0.45);
    rimLight.position.set(-260, 210, -240);
    scene.add(rimLight);

    // Subtle ground shadow receiver
    const shadowReceiverGeo = new THREE.PlaneGeometry(1400, 1400);
    const shadowReceiverMat = new THREE.ShadowMaterial({ opacity: 0.11 });
    const shadowReceiver = new THREE.Mesh(shadowReceiverGeo, shadowReceiverMat);
    shadowReceiver.rotation.x = -Math.PI / 2;
    shadowReceiver.position.y = -0.7;
    shadowReceiver.receiveShadow = true;
    scene.add(shadowReceiver);

    // Orthographic engineering camera
    const initialFrustum = propsRef.current.kit.defaultFrustumSize;
    const aspect = width / height;
    const camera = new THREE.OrthographicCamera(
      (-initialFrustum * aspect) / 2,
      (initialFrustum * aspect) / 2,
      initialFrustum / 2,
      -initialFrustum / 2,
      -2600,
      5000
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.085;
    controls.enablePan = true;
    controls.rotateSpeed = 0.78;
    controls.zoomSpeed = 0.95;
    controls.minZoom = 0.48;
    controls.maxZoom = 4.2;
    controls.maxPolarAngle = Math.PI * 0.495;

    let rafId: number | null = null;
    let renderPending = false;
    let disposed = false;
    let lastClockMs = performance.now();
    let softFenceTimer: number | null = null;
    let softPendingAfterFence = false;

    const applyCameraFrustum = (frustum: number, w: number, h: number) => {
      const a = Math.max(w, 1) / Math.max(h, 1);
      const { defaultFrustumSize, overviewAspect = 1 } = propsRef.current.kit;
      const minWidth = Math.min(defaultFrustumSize, frustum) * overviewAspect;
      const halfHeight = Math.max(frustum, minWidth / a) / 2;
      camera.left = -halfHeight * a;
      camera.right = halfHeight * a;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
    };

    const engine = {
      scene,
      camera,
      renderer,
      controls,
      builtKit: null as BuiltKitScene | null,
      currentFrustum: initialFrustum,
      targetFrustum: initialFrustum,
      goalTarget: new THREE.Vector3(),
      goalPos: new THREE.Vector3(),
      goalZoom: 1,
      animatingCamera: false,
      labelButtons: [] as HTMLButtonElement[],
      leaderLines: [] as SVGLineElement[],
      leaderDots: [] as SVGCircleElement[],
      requestRender: () => {},
      updateCallouts: () => {},
      syncPoseAndHighlight: () => {},
      setCameraGoal: (
        preset: CameraPreset,
        frustumOverride?: number,
        immediate = false
      ) => {
        const kitDef = propsRef.current.kit;
        const nextFrustum =
          frustumOverride ??
          (preset.frustumScale
            ? kitDef.defaultFrustumSize * preset.frustumScale
            : kitDef.defaultFrustumSize);

        engine.goalTarget.set(
          preset.target[0],
          preset.target[1],
          preset.target[2]
        );
        engine.goalPos.set(
          preset.target[0] + preset.offset[0],
          preset.target[1] + preset.offset[1],
          preset.target[2] + preset.offset[2]
        );
        engine.goalZoom = preset.zoom ?? 1;
        engine.targetFrustum = nextFrustum;

        // Start mobile animations with the entire first pose already in frame.
        if (immediate || isSoftwareGl || !desktopLayout.matches) {
          engine.currentFrustum = nextFrustum;
          controls.target.copy(engine.goalTarget);
          camera.position.copy(engine.goalPos);
          camera.zoom = engine.goalZoom;
          applyCameraFrustum(
            engine.currentFrustum,
            container.clientWidth,
            container.clientHeight
          );
          controls.update();
          engine.animatingCamera = false;
        } else {
          engine.animatingCamera = true;
        }
        engine.requestRender();
      },
      zoomBy: (factor: number) => {
        engine.animatingCamera = false;
        const nextZoom = THREE.MathUtils.clamp(
          camera.zoom * factor,
          controls.minZoom,
          controls.maxZoom
        );
        camera.zoom = nextZoom;
        camera.updateProjectionMatrix();
        engine.requestRender();
      },
    };

    const syncPoseAndHighlight = () => {
      const built = engine.builtKit;
      if (!built) return;
      const p = propsRef.current;
      built.updatePose({
        stepIndex: p.stepIndex,
        progress: p.progress,
        exploded: p.exploded,
        focusId: p.focusId,
        motionPosition: p.motionPosition,
        targetSearchState: p.targetSearchState,
        complexInspectionState: p.complexInspectionState,
      });

      const activeIndices = new Set<number>();
      if (p.selectedPartIndex !== null) {
        activeIndices.add(p.selectedPartIndex);
      } else if (!p.exploded) {
        const step = p.kit.steps[p.stepIndex];
        step?.highlightParts.forEach((idx) => activeIndices.add(idx));
      }
      if (p.hoveredPartIndex !== null) {
        activeIndices.add(p.hoveredPartIndex);
      }

      built.setHighlight(Array.from(activeIndices), p.focusId);
    };
    engine.syncPoseAndHighlight = syncPoseAndHighlight;

    const updateCallouts = () => {
      const built = engine.builtKit;
      const svg = svgLinesRef.current;
      const p = propsRef.current;
      const buttons = engine.labelButtons;
      const lines = engine.leaderLines;
      const dots = engine.leaderDots;

      if (!built || !svg || buttons.length === 0) return;

      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      if (!p.showLabels) {
        for (let i = 0; i < buttons.length; i++) {
          buttons[i].style.display = 'none';
          lines[i].style.display = 'none';
          dots[i].style.display = 'none';
        }
        return;
      }

      camera.getWorldDirection(_camDir);
      const centerX = w * 0.5;
      const centerY = h * 0.48;
      const minX = 40;
      const maxX = Math.max(minX + 40, w - 40);
      const minY = desktopLayout.matches ? 58 : 18;
      const maxY = Math.max(minY + 40, h - (desktopLayout.matches ? 108 : 18));

      const items: {
        i: number;
        ax: number;
        ay: number;
        lx: number;
        ly: number;
      }[] = [];

      const activeSet = new Set<number>();
      if (p.selectedPartIndex !== null) activeSet.add(p.selectedPartIndex);
      if (p.hoveredPartIndex !== null) activeSet.add(p.hoveredPartIndex);
      if (p.selectedPartIndex === null && !p.exploded) {
        p.kit.steps[p.stepIndex]?.highlightParts.forEach((idx) =>
          activeSet.add(idx)
        );
      }

      for (let i = 0; i < buttons.length; i++) {
        const visible = built.getLabelWorldPosition(i, _worldPos);
        if (!visible) {
          buttons[i].style.display = 'none';
          lines[i].style.display = 'none';
          dots[i].style.display = 'none';
          continue;
        }

        _projPos.copy(_worldPos).project(camera);
        if (_projPos.z < -1.2 || _projPos.z > 1.2) {
          buttons[i].style.display = 'none';
          lines[i].style.display = 'none';
          dots[i].style.display = 'none';
          continue;
        }

        const ax = (_projPos.x * 0.5 + 0.5) * w;
        const ay = (-_projPos.y * 0.5 + 0.5) * h;

        if (ax < -40 || ax > w + 40 || ay < -40 || ay > h + 40) {
          buttons[i].style.display = 'none';
          lines[i].style.display = 'none';
          dots[i].style.display = 'none';
          continue;
        }

        let dx = ax - centerX;
        let dy = ay - centerY;
        const dist = Math.hypot(dx, dy) || 1;
        dx /= dist;
        dy /= dist;

        const push = p.exploded ? 34 : 26;
        const lx = THREE.MathUtils.clamp(ax + dx * push, minX, maxX);
        const ly = THREE.MathUtils.clamp(ay + dy * push - 10, minY, maxY);

        items.push({ i, ax, ay, lx, ly });
      }

      // Simple iterative 2D separation so labels never stack on top of each other
      const minSepX = 74;
      const minSepY = 28;
      for (let iter = 0; iter < 5; iter++) {
        for (let a = 0; a < items.length; a++) {
          for (let b = a + 1; b < items.length; b++) {
            const ia = items[a];
            const ib = items[b];
            const dx = ib.lx - ia.lx;
            const dy = ib.ly - ia.ly;
            if (Math.abs(dx) < minSepX && Math.abs(dy) < minSepY) {
              const pushY = (minSepY - Math.abs(dy)) * 0.52 * (dy >= 0 ? 1 : -1);
              const pushX = (minSepX - Math.abs(dx)) * 0.25 * (dx >= 0 ? 1 : -1);
              ia.ly = THREE.MathUtils.clamp(ia.ly - pushY, minY, maxY);
              ib.ly = THREE.MathUtils.clamp(ib.ly + pushY, minY, maxY);
              ia.lx = THREE.MathUtils.clamp(ia.lx - pushX, minX, maxX);
              ib.lx = THREE.MathUtils.clamp(ib.lx + pushX, minX, maxX);
            }
          }
        }
      }

      for (const item of items) {
        const btn = buttons[item.i];
        const line = lines[item.i];
        const dot = dots[item.i];
        const isActive = activeSet.has(item.i);
        const isSelected = p.selectedPartIndex === item.i;

        btn.style.display = 'inline-flex';
        btn.style.transform = `translate3d(${item.lx.toFixed(1)}px, ${item.ly.toFixed(1)}px, 0) translate(-50%, -50%)`;
        btn.dataset.active = isActive ? 'true' : 'false';
        btn.dataset.selected = isSelected ? 'true' : 'false';

        line.style.display = 'block';
        line.setAttribute('x1', item.ax.toFixed(1));
        line.setAttribute('y1', item.ay.toFixed(1));
        line.setAttribute('x2', item.lx.toFixed(1));
        line.setAttribute('y2', item.ly.toFixed(1));
        line.setAttribute(
          'stroke',
          isSelected ? '#006d5b' : isActive ? '#006d5b' : '#85968e'
        );
        line.setAttribute('stroke-opacity', isActive ? '0.82' : '0.45');
        line.setAttribute('stroke-width', isActive ? '1.4' : '1');

        dot.style.display = 'block';
        dot.setAttribute('cx', item.ax.toFixed(1));
        dot.setAttribute('cy', item.ay.toFixed(1));
        dot.setAttribute('fill', isActive ? '#006d5b' : '#586661');
      }
    };
    engine.updateCallouts = updateCallouts;

    // Software WebGL frame-pacing helper (fenceSync + 80ms cooldown)
    const afterDraw = () => {
      if (!isSoftwareGl) return;
      const gl = renderer.getContext();
      if (!(gl instanceof WebGL2RenderingContext)) return;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) return;
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          softFenceTimer = window.setTimeout(poll, 16);
          return;
        }
        gl.deleteSync(sync);
        softFenceTimer = window.setTimeout(() => {
          softFenceTimer = null;
          if (softPendingAfterFence && !disposed) {
            softPendingAfterFence = false;
            engine.requestRender();
          }
        }, 80);
      };
      softFenceTimer = window.setTimeout(poll, 16);
    };

    const renderFrame = (now: number) => {
      rafId = null;
      renderPending = false;
      if (disposed) return;

      const dt = Math.min((now - lastClockMs) / 1000, 0.05);
      lastClockMs = now;

      let needsMoreFrames = false;

      if (engine.animatingCamera) {
        const lambda = 9.5;
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          engine.goalTarget.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          engine.goalTarget.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          engine.goalTarget.z,
          lambda,
          dt
        );

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          engine.goalPos.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          engine.goalPos.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          engine.goalPos.z,
          lambda,
          dt
        );

        camera.zoom = THREE.MathUtils.damp(
          camera.zoom,
          engine.goalZoom,
          lambda,
          dt
        );
        engine.currentFrustum = THREE.MathUtils.damp(
          engine.currentFrustum,
          engine.targetFrustum,
          lambda,
          dt
        );
        applyCameraFrustum(
          engine.currentFrustum,
          container.clientWidth,
          container.clientHeight
        );

        const posDelta = camera.position.distanceTo(engine.goalPos);
        const tgtDelta = controls.target.distanceTo(engine.goalTarget);
        const zoomDelta = Math.abs(camera.zoom - engine.goalZoom);
        const frusDelta = Math.abs(
          engine.currentFrustum - engine.targetFrustum
        );

        if (
          posDelta < 0.25 &&
          tgtDelta < 0.25 &&
          zoomDelta < 0.004 &&
          frusDelta < 0.4
        ) {
          controls.target.copy(engine.goalTarget);
          camera.position.copy(engine.goalPos);
          camera.zoom = engine.goalZoom;
          engine.currentFrustum = engine.targetFrustum;
          applyCameraFrustum(
            engine.currentFrustum,
            container.clientWidth,
            container.clientHeight
          );
          engine.animatingCamera = false;
        } else {
          needsMoreFrames = true;
        }
      }

      const dampingChanged = controls.update();
      if (dampingChanged && controls.enableDamping) {
        needsMoreFrames = true;
      }

      renderer.render(scene, camera);
      updateCallouts();
      afterDraw();

      if (needsMoreFrames && !disposed) {
        engine.requestRender();
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (isSoftwareGl && softFenceTimer !== null) {
        softPendingAfterFence = true;
        return;
      }
      if (renderPending) return;
      renderPending = true;
      rafId = window.requestAnimationFrame(renderFrame);
    };
    engine.requestRender = requestRender;

    // Cancel camera lerp immediately when the user grabs the canvas
    const onControlStart = () => {
      engine.animatingCamera = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Pointer picking (throttled hover + click vs drag discrimination)
    let downX = 0;
    let downY = 0;
    let lastHoverTime = 0;

    const pickPartAt = (clientX: number, clientY: number): number | null => {
      const built = engine.builtKit;
      if (!built) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(built.interactiveMeshes, false);
      for (const hit of hits) {
        if (!hit.object.visible) continue;
        // Check ancestor visibility too
        let obj: THREE.Object3D | null = hit.object;
        let visible = true;
        while (obj) {
          if (!obj.visible) {
            visible = false;
            break;
          }
          obj = obj.parent;
        }
        if (!visible) continue;
        const idx = hit.object.userData.partIndex;
        if (typeof idx === 'number') return idx;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 6) return;
      const hitIdx = pickPartAt(e.clientX, e.clientY);
      propsRef.current.onSelectPart(hitIdx);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons !== 0) return;
      const now = performance.now();
      if (now - lastHoverTime < 40) return;
      lastHoverTime = now;
      const hitIdx = pickPartAt(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitIdx !== null ? 'pointer' : 'grab';
      if (hitIdx !== propsRef.current.hoveredPartIndex) {
        propsRef.current.onHoverPart(hitIdx);
      }
    };

    const onPointerLeave = () => {
      renderer.domElement.style.cursor = 'grab';
      if (propsRef.current.hoveredPartIndex !== null) {
        propsRef.current.onHoverPart(null);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.max(Math.round(entry.contentRect.width), 1);
      const nextH = Math.max(Math.round(entry.contentRect.height), 1);
      renderer.setSize(nextW, nextH, false);
      applyCameraFrustum(engine.currentFrustum, nextW, nextH);
      requestRender();
    });
    resizeObserver.observe(container);

    engineRef.current = engine;

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (softFenceTimer !== null) window.clearTimeout(softFenceTimer);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        onContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );

      if (engine.builtKit) {
        scene.remove(engine.builtKit.root);
        engine.builtKit.dispose();
        engine.builtKit = null;
      }

      controls.dispose();
      shadowReceiverGeo.dispose();
      shadowReceiverMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === canvasMount) {
        canvasMount.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Swap procedural 3D kit scene cleanly whenever kit.id changes
  useEffect(() => {
    const engine = engineRef.current;
    const svg = svgLinesRef.current;
    const labelsHost = labelsHostRef.current;
    if (!engine || !svg || !labelsHost) return;

    if (engine.builtKit) {
      engine.scene.remove(engine.builtKit.root);
      engine.builtKit.dispose();
      engine.builtKit = null;
    }

    // Clear old callout DOM nodes
    svg.innerHTML = '';
    labelsHost.innerHTML = '';
    engine.labelButtons = [];
    engine.leaderLines = [];
    engine.leaderDots = [];

    const maxAnisotropy = Math.min(
      engine.renderer.capabilities.getMaxAnisotropy(),
      8
    );
    const built = kit.buildScene(maxAnisotropy);
    engine.builtKit = built;
    engine.scene.add(built.root);

    // Pre-create SVG leader lines & callout buttons for this kit's parts
    const svgNS = 'http://www.w3.org/2000/svg';
    kit.parts.forEach((part) => {
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('stroke-linecap', 'round');
      line.style.display = 'none';
      svg.appendChild(line);
      engine.leaderLines.push(line);

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('r', '2.5');
      dot.style.display = 'none';
      svg.appendChild(dot);
      engine.leaderDots.push(dot);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = part.id;
      btn.title = `${part.id} · ${part.name}`;
      btn.className =
        'pointer-events-auto absolute top-0 left-0 hidden items-center justify-center whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-semibold tracking-tight shadow-xs transition-colors ' +
        'border-line-strong bg-white/95 text-ink hover:border-workshop hover:text-workshop ' +
        'data-[active=true]:border-workshop data-[active=true]:bg-workshop-pale data-[active=true]:text-workshop ' +
        'data-[selected=true]:border-workshop data-[selected=true]:bg-workshop data-[selected=true]:text-white';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        propsRef.current.onSelectPart(part.index);
      });
      btn.addEventListener('mouseenter', () => {
        propsRef.current.onHoverPart(part.index);
      });
      btn.addEventListener('mouseleave', () => {
        propsRef.current.onHoverPart(null);
      });
      labelsHost.appendChild(btn);
      engine.labelButtons.push(btn);
    });

    engine.setCameraGoal(kit.defaultCamera, kit.defaultFrustumSize, true);
    engine.syncPoseAndHighlight();
    engine.requestRender();
  }, [kit]);

  // Sync pose, highlight, and callouts on reactive prop changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engine.builtKit) return;
    engine.syncPoseAndHighlight();
    engine.requestRender();
  }, [
    stepIndex,
    progress,
    exploded,
    focusId,
    motionPosition,
    targetSearchState,
    complexInspectionState,
    selectedPartIndex,
    hoveredPartIndex,
    showLabels,
  ]);

  return (
    <div
      ref={containerRef}
      className="workshop-dot-grid relative h-full w-full overflow-hidden select-none"
    >
      {/* Isolated Three.js Canvas Mount (no React children allowed inside) */}
      <div ref={canvasMountRef} className="h-full w-full" />

      {/* 3D-to-2D SVG Leader Lines + Callout Labels Layer */}
      <svg
        ref={svgLinesRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
      <div
        ref={labelsHostRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-paper/95 p-6 text-center">
          <div className="max-w-sm rounded-lg border border-line bg-surface p-5 shadow-sm">
            <p className="text-[15px] font-semibold text-ink">
              3D 画面暂时中断
            </p>
            <p className="mt-1.5 text-[13px] text-ink-muted">
              正在尝试恢复，如未恢复请刷新页面。
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
