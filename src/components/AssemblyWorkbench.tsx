import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Cable,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  FileSpreadsheet,
  Focus,
  Layers,
  MoveHorizontal,
  PackageCheck,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Ruler,
  Scan,
  SlidersHorizontal,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CLEARANCE_MAX_MM,
  CLEARANCE_MIN_MM,
  DEFAULT_COMPLEX_INSPECTION_STATE,
} from '../kits/complexInspectionKit';
import {
  BAR_MAX_HEIGHT_MM,
  BAR_MIN_HEIGHT_MM,
  DEFAULT_TARGET_SEARCH_STATE,
  TARGET_DIGIT_OPTIONS,
  TARGET_LETTER_OPTIONS,
} from '../kits/targetSearchKit';
import type {
  ComplexInspectionInteractiveState,
  PropKitDefinition,
  TargetOrientation,
  TargetSearchInteractiveState,
} from '../kits/types';
import {
  AssemblyViewport,
  type AssemblyViewportHandle,
} from './AssemblyViewport';
import { PartGroupThumbnail } from './BlueprintThumbnails';
import { CuttingSheetModal } from './CuttingSheetModal';
import { PartProfileModal } from './PartProfileModal';
import { ShippingPartsModal } from './ShippingPartsModal';
import {
  WiringDiagramModal,
  type WiringDiagramView,
} from './WiringDiagramModal';

interface AssemblyWorkbenchProps {
  kit: PropKitDefinition;
  onBackHome: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 2] as const;

export function AssemblyWorkbench({
  kit,
  onBackHome,
}: AssemblyWorkbenchProps) {
  const viewportRef = useRef<AssemblyViewportHandle | null>(null);

  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [exploded, setExploded] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);

  const [selectedPartIndex, setSelectedPartIndex] = useState<number | null>(
    null
  );
  const [hoveredPartIndex, setHoveredPartIndex] = useState<number | null>(null);
  const [showLabels, setShowLabels] = useState(true);

  const [dockOpen, setDockOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Linear slide motion demo state (used when kit.supportsMotionDemo is true)
  const [isMotionDemo, setIsMotionDemo] = useState(false);
  const [motionPosition, setMotionPosition] = useState(0);

  // Target Search interactive demo state (used when kit.supportsTargetSearchDemo is true)
  const [targetSearchState, setTargetSearchState] =
    useState<TargetSearchInteractiveState>(DEFAULT_TARGET_SEARCH_STATE);
  const [isTargetAutoSlide, setIsTargetAutoSlide] = useState(false);
  const [targetControlsOpen, setTargetControlsOpen] = useState(true);

  // Complex Inspection interactive demo state (used when kit.supportsComplexInspectionDemo is true)
  const [complexInspectionState, setComplexInspectionState] =
    useState<ComplexInspectionInteractiveState>(
      DEFAULT_COMPLEX_INSPECTION_STATE
    );
  const [isHoopAutoSwing, setIsHoopAutoSwing] = useState(false);
  const [inspectionControlsOpen, setInspectionControlsOpen] = useState(true);

  // Kit-specific reference modals
  const [cuttingSheetOpen, setCuttingSheetOpen] = useState(false);
  const [profilePartIndex, setProfilePartIndex] = useState<number | null>(null);
  const [wiringDiagramView, setWiringDiagramView] =
    useState<WiringDiagramView | null>(null);
  const [shippingPartsOpen, setShippingPartsOpen] = useState(false);

  // Reset state cleanly when switching to a different prop kit
  useEffect(() => {
    setStepIndex(0);
    setProgress(1);
    setIsPlaying(false);
    setExploded(false);
    setFocusId(null);
    setSelectedPartIndex(null);
    setHoveredPartIndex(null);
    setIsMotionDemo(false);
    setMotionPosition(0);
    setTargetSearchState(DEFAULT_TARGET_SEARCH_STATE);
    setIsTargetAutoSlide(false);
    setTargetControlsOpen(true);
    setComplexInspectionState(DEFAULT_COMPLEX_INSPECTION_STATE);
    setIsHoopAutoSwing(false);
    setInspectionControlsOpen(true);
    setCuttingSheetOpen(false);
    setProfilePartIndex(null);
    setWiringDiagramView(null);
    setShippingPartsOpen(false);
  }, [kit.id]);

  const currentStep = kit.steps[stepIndex] ?? kit.steps[0];
  const selectedPart =
    selectedPartIndex !== null ? kit.parts[selectedPartIndex] ?? null : null;

  const supportsExploded = kit.supportsExploded !== false;
  const canAnimateStep = !exploded && stepIndex > 0;

  // Step animation playback loop
  useEffect(() => {
    if (!isPlaying || !canAnimateStep) return;

    let rafId = 0;
    let lastTime = performance.now();
    const durationMs = Math.max(currentStep.durationMs, 900);

    const tick = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;
      const delta = (dt / durationMs) * playbackSpeed;

      setProgress((prev) => {
        const next = prev + delta;
        if (next >= 1) {
          setIsPlaying(false);
          return 1;
        }
        return next;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, canAnimateStep, currentStep.durationMs, playbackSpeed]);

  // Auto-trigger reciprocating 1m platform motion once DC power is seated in Step 4 (final step),
  // and stop cleanly whenever DC power is unplugged (Steps 1-3 or timeline scrubbed back).
  const isDcPoweredOn =
    Boolean(kit.supportsWiringDiagram && kit.supportsMotionDemo) &&
    stepIndex === kit.steps.length - 1 &&
    progress >= 0.8;

  const prevDcPoweredRef = useRef(false);
  useEffect(() => {
    if (!kit.supportsWiringDiagram || !kit.supportsMotionDemo) {
      prevDcPoweredRef.current = false;
      return;
    }
    if (isDcPoweredOn && !prevDcPoweredRef.current) {
      setIsMotionDemo(true);
    } else if (!isDcPoweredOn && prevDcPoweredRef.current) {
      setIsMotionDemo(false);
    }
    prevDcPoweredRef.current = isDcPoweredOn;
  }, [isDcPoweredOn, kit.supportsMotionDemo, kit.supportsWiringDiagram]);

  // Continuous reciprocating motion demo for belt-driven linear stage
  useEffect(() => {
    if (!isMotionDemo || !kit.supportsMotionDemo) return;

    let rafId = 0;
    let phase = Math.asin(Math.max(-1, Math.min(1, motionPosition)));
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      phase += dt * 0.42;
      setMotionPosition(Math.sin(phase));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMotionDemo, kit.supportsMotionDemo]);

  // Smooth orientation detach -> rotate 90° -> re-insert animation for Target Search prop
  useEffect(() => {
    if (!kit.supportsTargetSearchDemo) return;
    const targetLeft = targetSearchState.leftOrientation === 'horizontal' ? 1 : 0;
    const targetRight =
      targetSearchState.rightOrientation === 'horizontal' ? 1 : 0;
    if (
      Math.abs(targetSearchState.leftOrientBlend - targetLeft) < 0.002 &&
      Math.abs(targetSearchState.rightOrientBlend - targetRight) < 0.002
    ) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const speed = 1.45; // full slide-out, 90° turn, and slide-in in ~0.7s

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let stillMoving = false;
      setTargetSearchState((prev) => {
        const gL = prev.leftOrientation === 'horizontal' ? 1 : 0;
        const gR = prev.rightOrientation === 'horizontal' ? 1 : 0;

        const stepTowards = (cur: number, goal: number) => {
          const diff = goal - cur;
          if (Math.abs(diff) <= speed * dt) return goal;
          stillMoving = true;
          return cur + Math.sign(diff) * speed * dt;
        };

        const nextL = stepTowards(prev.leftOrientBlend, gL);
        const nextR = stepTowards(prev.rightOrientBlend, gR);

        if (nextL === prev.leftOrientBlend && nextR === prev.rightOrientBlend) {
          return prev;
        }
        return {
          ...prev,
          leftOrientBlend: nextL,
          rightOrientBlend: nextR,
        };
      });

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    kit.supportsTargetSearchDemo,
    targetSearchState.leftOrientation,
    targetSearchState.rightOrientation,
    targetSearchState.leftOrientBlend,
    targetSearchState.rightOrientBlend,
  ]);

  // Smooth auto-sliding demonstration along the 80cm square tube
  useEffect(() => {
    if (!isTargetAutoSlide || !kit.supportsTargetSearchDemo) return;

    let rafId = 0;
    let phase = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      phase += dt * 1.1;
      const wave = (Math.sin(phase) + 1) * 0.5; // 0..1
      const leftMm = Math.round(-330 + wave * 230); // -330 .. -100 mm
      const rightMm = Math.round(100 + (1 - wave) * 230); // 330 .. 100 mm
      setTargetSearchState((prev) => ({
        ...prev,
        leftSlideMm: leftMm,
        rightSlideMm: rightMm,
      }));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isTargetAutoSlide, kit.supportsTargetSearchDemo]);

  // Smoothly interpolate Complex Inspection hoop rotation angle when switching Vertical / Horizontal
  useEffect(() => {
    if (!kit.supportsComplexInspectionDemo) return;
    if (
      Math.abs(
        complexInspectionState.hoopAngleBlendDeg -
          complexInspectionState.hoopAngleDeg
      ) < 0.15
    ) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const degPerSec = 175;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let stillMoving = false;
      setComplexInspectionState((prev) => {
        const diff = prev.hoopAngleDeg - prev.hoopAngleBlendDeg;
        if (Math.abs(diff) <= degPerSec * dt) {
          return { ...prev, hoopAngleBlendDeg: prev.hoopAngleDeg };
        }
        stillMoving = true;
        return {
          ...prev,
          hoopAngleBlendDeg: prev.hoopAngleBlendDeg + Math.sign(diff) * degPerSec * dt,
        };
      });

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    kit.supportsComplexInspectionDemo,
    complexInspectionState.hoopAngleDeg,
    complexInspectionState.hoopAngleBlendDeg,
  ]);

  // Smooth auto-swing demonstration between Vertical (0°) and Horizontal (90°)
  useEffect(() => {
    if (!isHoopAutoSwing || !kit.supportsComplexInspectionDemo) return;

    let rafId = 0;
    let phase = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      phase += dt * 1.15;
      const angle = Math.round(((1 - Math.cos(phase)) * 0.5) * 90);
      setComplexInspectionState((prev) => ({
        ...prev,
        hoopAngleDeg: angle,
        hoopAngleBlendDeg: angle,
      }));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isHoopAutoSwing, kit.supportsComplexInspectionDemo]);

  const goToStep = useCallback(
    (targetIdx: number, autoPlay = false) => {
      const clamped = Math.max(0, Math.min(kit.steps.length - 1, targetIdx));
      const targetStep = kit.steps[clamped];

      setExploded(false);
      setStepIndex(clamped);
      setSelectedPartIndex(null);

      if (autoPlay && clamped > 0) {
        setProgress(0);
        setIsPlaying(true);
      } else {
        setProgress(1);
        setIsPlaying(false);
      }

      // For wiring-guide kits, auto-focus camera on the active plug header or platform mounting zone
      if (
        kit.supportsWiringDiagram &&
        targetStep?.focusId &&
        (targetStep.focusId === 'motor' ||
          targetStep.focusId === 'endstop' ||
          targetStep.focusId === 'platform') &&
        kit.focusViews[targetStep.focusId]
      ) {
        setFocusId(targetStep.focusId);
        viewportRef.current?.goToPreset(kit.focusViews[targetStep.focusId]);
      } else {
        setFocusId(null);
        viewportRef.current?.goToPreset(
          kit.defaultCamera,
          kit.defaultFrustumSize
        );
      }
    },
    [kit]
  );

  const toggleExploded = useCallback(
    (nextExploded: boolean) => {
      if (!supportsExploded) return;
      setExploded(nextExploded);
      setFocusId(null);
      setIsPlaying(false);
      if (nextExploded) {
        setIsMotionDemo(false);
        setIsTargetAutoSlide(false);
        setIsHoopAutoSwing(false);
      }
      viewportRef.current?.goToPreset(
        kit.defaultCamera,
        nextExploded ? kit.explodedFrustumSize : kit.defaultFrustumSize
      );
    },
    [kit, supportsExploded]
  );

  const toggleFocusView = useCallback(
    (nextFocusId: string | null) => {
      if (!nextFocusId || focusId === nextFocusId) {
        setFocusId(null);
        viewportRef.current?.goToPreset(
          kit.defaultCamera,
          exploded ? kit.explodedFrustumSize : kit.defaultFrustumSize
        );
        return;
      }

      const preset = kit.focusViews[nextFocusId];
      if (!preset) return;

      setExploded(false);
      setIsPlaying(false);
      setProgress(1);
      setFocusId(nextFocusId);
      viewportRef.current?.goToPreset(preset);
    },
    [exploded, focusId, kit]
  );

  const handleTogglePlay = useCallback(() => {
    if (!canAnimateStep) return;
    setIsPlaying((prev) => {
      if (!prev && progress >= 0.99) {
        setProgress(0);
      }
      return !prev;
    });
  }, [canAnimateStep, progress]);

  const handleResetView = useCallback(() => {
    setFocusId(null);
    viewportRef.current?.goToPreset(
      kit.defaultCamera,
      exploded ? kit.explodedFrustumSize : kit.defaultFrustumSize
    );
  }, [exploded, kit]);

  const handleTopView = useCallback(() => {
    setFocusId(null);
    viewportRef.current?.goToPreset(
      kit.topCamera,
      exploded ? kit.explodedFrustumSize : kit.defaultFrustumSize
    );
  }, [exploded, kit]);

  const handleLocatePartIn3D = useCallback((partIdx: number) => {
    setSelectedPartIndex(partIdx);
  }, []);

  const openContextWiringDiagram = useCallback(() => {
    if (currentStep.focusId === 'motor') {
      setWiringDiagramView('motor');
    } else if (currentStep.focusId === 'endstop') {
      setWiringDiagramView('endstop');
    } else {
      setWiringDiagramView('full');
    }
  }, [currentStep.focusId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (cuttingSheetOpen) {
          setCuttingSheetOpen(false);
          return;
        }
        if (profilePartIndex !== null) {
          setProfilePartIndex(null);
          return;
        }
        if (wiringDiagramView !== null) {
          setWiringDiagramView(null);
          return;
        }
        if (shippingPartsOpen) {
          setShippingPartsOpen(false);
          return;
        }
        if (focusId) {
          toggleFocusView(null);
          return;
        }
        if (selectedPartIndex !== null) {
          setSelectedPartIndex(null);
        }
        return;
      }

      if (
        cuttingSheetOpen ||
        profilePartIndex !== null ||
        wiringDiagramView !== null ||
        shippingPartsOpen
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex < kit.steps.length - 1) {
          goToStep(stepIndex + 1, true);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (stepIndex > 0) {
          goToStep(stepIndex - 1, false);
        }
      } else if (e.key === ' ') {
        if (canAnimateStep) {
          e.preventDefault();
          handleTogglePlay();
        }
      } else if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canAnimateStep,
    cuttingSheetOpen,
    focusId,
    goToStep,
    handleTogglePlay,
    kit.steps.length,
    profilePartIndex,
    selectedPartIndex,
    shippingPartsOpen,
    stepIndex,
    toggleFocusView,
    wiringDiagramView,
  ]);

  const strokeRange = kit.strokeRangeMm ?? 240;
  const strokeDisplayMm = Math.round(((motionPosition + 1) / 2) * strokeRange);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-paper lg:h-[calc(100vh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* Main 3D Viewport Stage */}
      <section className="relative flex h-[58vh] min-h-[420px] flex-1 flex-col lg:h-full">
        <AssemblyViewport
          ref={viewportRef}
          kit={kit}
          stepIndex={stepIndex}
          progress={progress}
          exploded={exploded}
          focusId={focusId}
          motionPosition={motionPosition}
          targetSearchState={
            kit.supportsTargetSearchDemo ? targetSearchState : undefined
          }
          complexInspectionState={
            kit.supportsComplexInspectionDemo
              ? complexInspectionState
              : undefined
          }
          selectedPartIndex={selectedPartIndex}
          hoveredPartIndex={hoveredPartIndex}
          showLabels={showLabels}
          onSelectPart={setSelectedPartIndex}
          onHoverPart={setHoveredPartIndex}
        />

        {/* Top-Left Minimal Utility Bar */}
        <div className="pointer-events-none absolute top-3.5 left-3.5 z-20 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink shadow-xs transition-colors hover:border-workshop hover:text-workshop"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回目录</span>
          </button>

          {kit.supportsCuttingSheet && (
            <button
              type="button"
              onClick={() => setCuttingSheetOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink shadow-xs transition-colors hover:border-workshop hover:text-workshop"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-workshop" />
              <span>板材编号对照</span>
            </button>
          )}

          {kit.supportsWiringDiagram && (
            <button
              type="button"
              onClick={openContextWiringDiagram}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-workshop/40 bg-surface px-3 py-1.5 text-[12.5px] font-medium text-workshop shadow-xs transition-colors hover:bg-workshop hover:text-white"
            >
              <Cable className="h-3.5 w-3.5" />
              <span>高清接线图解</span>
            </button>
          )}

          {kit.supportsShippingPartsModal && (
            <button
              type="button"
              onClick={() => setShippingPartsOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-workshop/40 bg-surface px-3 py-1.5 text-[12.5px] font-medium text-workshop shadow-xs transition-colors hover:bg-workshop hover:text-white"
            >
              <PackageCheck className="h-3.5 w-3.5" />
              <span>发货实物对照</span>
            </button>
          )}

          {focusId && (
            <button
              type="button"
              onClick={() => toggleFocusView(null)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md bg-workshop px-3 py-1.5 text-[12.5px] font-medium text-white shadow-xs transition-colors hover:bg-workshop-dark"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>退出特写 · 返回全景</span>
            </button>
          )}
        </div>

        {/* Top-Right Sidebar Collapse Toggle (Desktop) */}
        <div className="pointer-events-none absolute top-3.5 right-3.5 z-20 hidden lg:flex">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            title={sidebarOpen ? '收起右侧说明栏' : '展开右侧说明栏'}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink shadow-xs transition-colors hover:border-workshop hover:text-workshop"
          >
            {sidebarOpen ? (
              <>
                <PanelRightClose className="h-3.5 w-3.5 text-workshop" />
                <span>收起说明</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="h-3.5 w-3.5 text-workshop" />
                <span>展开说明</span>
              </>
            )}
          </button>
        </div>

        {/* Bottom Dock + Optional Selected Part Inspector Strip */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-2">
          {/* Selected Part Detail Bar */}
          {selectedPart && (
            <div className="pointer-events-auto flex w-full max-w-[760px] flex-wrap items-center justify-between gap-3 rounded-lg border border-workshop/35 bg-surface px-3.5 py-2.5 shadow-md">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono text-[13px] font-bold text-workshop">
                    {selectedPart.id}
                  </span>
                  <span className="text-[13.5px] font-semibold text-ink">
                    {selectedPart.name}
                  </span>
                  <span className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                    · {selectedPart.dimensionsText}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                  {selectedPart.orientationHint}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {kit.supportsFlatProfile && (
                  <button
                    type="button"
                    onClick={() => setProfilePartIndex(selectedPart.index)}
                    className="inline-flex items-center gap-1 rounded border border-workshop/30 bg-workshop-pale px-2.5 py-1 text-[12px] font-medium text-workshop transition-colors hover:bg-workshop hover:text-white"
                  >
                    <Scan className="h-3.5 w-3.5" />
                    <span>单件轮廓</span>
                  </button>
                )}
                {kit.supportsWiringDiagram && (
                  <button
                    type="button"
                    onClick={() =>
                      setWiringDiagramView(
                        selectedPart.id === '电机接口' ||
                          selectedPart.id === '步进电机'
                          ? 'motor'
                          : selectedPart.id === '限位接口' ||
                              selectedPart.id === '限位开关'
                            ? 'endstop'
                            : 'full'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-workshop/30 bg-workshop-pale px-2.5 py-1 text-[12px] font-medium text-workshop transition-colors hover:bg-workshop hover:text-white"
                  >
                    <Cable className="h-3.5 w-3.5" />
                    <span>查看线序图</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedPartIndex(null)}
                  aria-label="取消选中零件"
                  className="flex h-7 w-7 items-center justify-center rounded border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Target Search Interactive Slide / Orientation / Height / Symbol Tray */}
          {kit.supportsTargetSearchDemo &&
            dockOpen &&
            targetControlsOpen &&
            !exploded &&
            (stepIndex === 0 || stepIndex === kit.steps.length - 1) && (
              <div className="pointer-events-auto w-full max-w-[800px] rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-workshop" />
                    <span>架空横杆高度 · 滑块滑动与 R/C、1-2-3 卡片姿态演示</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded border border-line bg-bench px-2 py-0.5">
                      <span className="whitespace-nowrap text-[11px] text-ink-muted">
                        离地高度
                      </span>
                      <input
                        type="range"
                        min={BAR_MIN_HEIGHT_MM}
                        max={BAR_MAX_HEIGHT_MM}
                        step={10}
                        value={targetSearchState.barHeightMm}
                        onChange={(e) =>
                          setTargetSearchState((prev) => ({
                            ...prev,
                            barHeightMm: Number(e.target.value),
                          }))
                        }
                        aria-label="架空横杆离地高度（600至900毫米）"
                        className="workshop-range w-20"
                      />
                      <span className="w-[46px] text-right font-mono text-[11px] font-semibold text-workshop tabular-nums">
                        {targetSearchState.barHeightMm} mm
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsTargetAutoSlide((prev) => !prev)}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                        isTargetAutoSlide
                          ? 'border-workshop bg-workshop text-white'
                          : 'border-line-strong bg-surface text-ink hover:border-workshop hover:text-workshop'
                      }`}
                    >
                      <MoveHorizontal className="h-3 w-3" />
                      <span>{isTargetAutoSlide ? '停止自动滑动' : '自动滑动'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsTargetAutoSlide(false);
                        setTargetSearchState((prev) => ({
                          ...DEFAULT_TARGET_SEARCH_STATE,
                          leftOrientBlend: prev.leftOrientBlend,
                          rightOrientBlend: prev.rightOrientBlend,
                        }));
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-line bg-surface-soft px-2 py-0.5 text-[11.5px] font-medium text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                    >
                      <RotateCw className="h-3 w-3" />
                      <span>恢复默认</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {/* Left Module M1 Controls (字母 R 行 / C 列) */}
                  <div className="rounded-md border border-line bg-bench px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] font-semibold text-workshop">
                        M1 字母卡滑块
                      </span>
                      <div className="inline-flex rounded border border-line bg-surface p-0.5">
                        {(
                          [
                            ['vertical', '垂直'],
                            ['horizontal', '水平'],
                          ] as [TargetOrientation, string][]
                        ).map(([orient, label]) => (
                          <button
                            key={orient}
                            type="button"
                            onClick={() =>
                              setTargetSearchState((prev) => ({
                                ...prev,
                                leftOrientation: orient,
                              }))
                            }
                            className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              targetSearchState.leftOrientation === orient
                                ? 'bg-workshop text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="range"
                        min={-340}
                        max={-85}
                        value={targetSearchState.leftSlideMm}
                        onChange={(e) => {
                          setIsTargetAutoSlide(false);
                          setTargetSearchState((prev) => ({
                            ...prev,
                            leftSlideMm: Number(e.target.value),
                          }));
                        }}
                        aria-label="左侧字母卡滑块沿方管位置"
                        className="workshop-range flex-1"
                      />
                      <span className="w-[54px] shrink-0 text-right font-mono text-[11px] text-ink-muted tabular-nums">
                        {Math.abs(targetSearchState.leftSlideMm)} mm
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-1.5">
                      <span className="text-[11px] text-ink-muted">
                        字母卡（二选一）
                      </span>
                      <div className="flex items-center gap-1.5">
                        {TARGET_LETTER_OPTIONS.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() =>
                              setTargetSearchState((prev) => ({
                                ...prev,
                                leftSymbol: sym,
                              }))
                            }
                            className={`inline-flex h-5 items-center justify-center whitespace-nowrap rounded border px-2 font-mono text-[11px] font-bold transition-colors ${
                              targetSearchState.leftSymbol === sym
                                ? 'border-workshop bg-workshop text-white'
                                : 'border-line bg-surface text-ink hover:border-workshop hover:text-workshop'
                            }`}
                          >
                            {sym === 'R' ? 'R（行）' : 'C（列）'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Module M2 Controls (数字 1 / 2 / 3) */}
                  <div className="rounded-md border border-line bg-bench px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] font-semibold text-workshop">
                        M2 数字卡滑块
                      </span>
                      <div className="inline-flex rounded border border-line bg-surface p-0.5">
                        {(
                          [
                            ['vertical', '垂直'],
                            ['horizontal', '水平'],
                          ] as [TargetOrientation, string][]
                        ).map(([orient, label]) => (
                          <button
                            key={orient}
                            type="button"
                            onClick={() =>
                              setTargetSearchState((prev) => ({
                                ...prev,
                                rightOrientation: orient,
                              }))
                            }
                            className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              targetSearchState.rightOrientation === orient
                                ? 'bg-workshop text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="range"
                        min={85}
                        max={340}
                        value={targetSearchState.rightSlideMm}
                        onChange={(e) => {
                          setIsTargetAutoSlide(false);
                          setTargetSearchState((prev) => ({
                            ...prev,
                            rightSlideMm: Number(e.target.value),
                          }));
                        }}
                        aria-label="右侧数字卡滑块沿方管位置"
                        className="workshop-range flex-1"
                      />
                      <span className="w-[54px] shrink-0 text-right font-mono text-[11px] text-ink-muted tabular-nums">
                        {targetSearchState.rightSlideMm} mm
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-1.5">
                      <span className="text-[11px] text-ink-muted">
                        数字卡（三选一）
                      </span>
                      <div className="flex items-center gap-1.5">
                        {TARGET_DIGIT_OPTIONS.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() =>
                              setTargetSearchState((prev) => ({
                                ...prev,
                                rightSymbol: sym,
                              }))
                            }
                            className={`flex h-5 w-7 items-center justify-center rounded border font-mono text-[11px] font-bold transition-colors ${
                              targetSearchState.rightSymbol === sym
                                ? 'border-workshop bg-workshop text-white'
                                : 'border-line bg-surface text-ink hover:border-workshop hover:text-workshop'
                            }`}
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

          {/* Complex Inspection Interactive Hoop Angle / 500mm Clearance / Dimension Ruler Tray */}
          {kit.supportsComplexInspectionDemo &&
            dockOpen &&
            inspectionControlsOpen &&
            !exploded &&
            (stepIndex === 0 || stepIndex === kit.steps.length - 1) && (
              <div className="pointer-events-auto w-full max-w-[800px] rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-workshop" />
                    <span>Ø700mm 圆环姿态（水平 / 垂直）与 500mm 净距调节</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setComplexInspectionState((prev) => ({
                          ...prev,
                          showDimensions: !prev.showDimensions,
                        }))
                      }
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                        complexInspectionState.showDimensions
                          ? 'border-workshop/40 bg-workshop-pale text-workshop'
                          : 'border-line bg-surface-soft text-ink-muted hover:border-workshop hover:text-workshop'
                      }`}
                    >
                      <Ruler className="h-3 w-3" />
                      <span>尺寸标尺</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsHoopAutoSwing((prev) => !prev)}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                        isHoopAutoSwing
                          ? 'border-workshop bg-workshop text-white'
                          : 'border-line-strong bg-surface text-ink hover:border-workshop hover:text-workshop'
                      }`}
                    >
                      <RotateCw className="h-3 w-3" />
                      <span>{isHoopAutoSwing ? '停止翻转' : '演示翻转'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsHoopAutoSwing(false);
                        setComplexInspectionState((prev) => ({
                          ...DEFAULT_COMPLEX_INSPECTION_STATE,
                          hoopAngleBlendDeg: prev.hoopAngleBlendDeg,
                        }));
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-line bg-surface-soft px-2 py-0.5 text-[11.5px] font-medium text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>恢复标准</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {/* Left: Hoop Angle Control (Vertical 0° / Tilted / Horizontal 90°) */}
                  <div className="rounded-md border border-line bg-bench px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] font-semibold text-workshop">
                        R1 圆环角度
                      </span>
                      <div className="inline-flex rounded border border-line bg-surface p-0.5">
                        {[
                          { deg: 0, label: '垂直 0°' },
                          { deg: 45, label: '45°' },
                          { deg: 90, label: '水平 90°' },
                        ].map((preset) => (
                          <button
                            key={preset.deg}
                            type="button"
                            onClick={() => {
                              setIsHoopAutoSwing(false);
                              setComplexInspectionState((prev) => ({
                                ...prev,
                                hoopAngleDeg: preset.deg,
                              }));
                            }}
                            className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              Math.abs(
                                complexInspectionState.hoopAngleDeg - preset.deg
                              ) < 2
                                ? 'bg-workshop text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={90}
                        step={1}
                        value={Math.round(complexInspectionState.hoopAngleDeg)}
                        onChange={(e) => {
                          setIsHoopAutoSwing(false);
                          const deg = Number(e.target.value);
                          setComplexInspectionState((prev) => ({
                            ...prev,
                            hoopAngleDeg: deg,
                            hoopAngleBlendDeg: deg,
                          }));
                        }}
                        aria-label="圆环水平与垂直角度调节（0至90度）"
                        className="workshop-range flex-1"
                      />
                      <span className="w-[46px] shrink-0 text-right font-mono text-[11px] font-semibold text-ink tabular-nums">
                        {Math.round(complexInspectionState.hoopAngleBlendDeg)}°
                      </span>
                    </div>
                  </div>

                  {/* Right: Hoop-to-Crossbar Vertical Clearance Control (Default 500mm) */}
                  <div className="rounded-md border border-line bg-bench px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] font-semibold text-workshop">
                        环顶至横杆底部间距
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                        赛规标准约 500 mm
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="range"
                        min={CLEARANCE_MIN_MM}
                        max={CLEARANCE_MAX_MM}
                        step={10}
                        value={complexInspectionState.clearanceMm}
                        onChange={(e) =>
                          setComplexInspectionState((prev) => ({
                            ...prev,
                            clearanceMm: Number(e.target.value),
                          }))
                        }
                        aria-label="圆环最高点与横杆底部间距（400至560毫米）"
                        className="workshop-range flex-1"
                      />
                      <span className="w-[54px] shrink-0 text-right font-mono text-[11px] font-semibold text-workshop tabular-nums">
                        {complexInspectionState.clearanceMm} mm
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

          {/* Unified Collapsible Bottom Control Dock */}
          {dockOpen ? (
            <div className="pointer-events-auto flex w-full max-w-[800px] flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-line-strong bg-surface px-3 py-2 shadow-md">
              {/* Group 1: Assembled vs Exploded (only for kits that support disassembly) */}
              {supportsExploded && (
                <div className="inline-flex rounded-md border border-line bg-surface-soft p-0.5">
                  <button
                    type="button"
                    onClick={() => toggleExploded(false)}
                    className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      !exploded
                        ? 'bg-workshop text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    组装图
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleExploded(true)}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      exploded
                        ? 'bg-workshop text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Layers className="h-3 w-3" />
                    <span>分解图</span>
                  </button>
                </div>
              )}

              {/* Group 2: Step Animation Playback OR 1m Stroke Motion Preview */}
              {canAnimateStep ? (
                <div className="flex min-w-[200px] flex-1 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? '暂停当前步骤动画' : '播放当前步骤动画'}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-workshop text-white transition-colors hover:bg-workshop-dark"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                    )}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(progress * 100)}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setProgress(Number(e.target.value) / 100);
                    }}
                    aria-label="当前步骤动画进度"
                    className="workshop-range flex-1"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      const idx = SPEED_OPTIONS.indexOf(
                        playbackSpeed as (typeof SPEED_OPTIONS)[number]
                      );
                      setPlaybackSpeed(
                        SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]
                      );
                    }}
                    title="切换播放速度"
                    className="shrink-0 rounded border border-line bg-surface-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink tabular-nums transition-colors hover:border-workshop hover:text-workshop"
                  >
                    {playbackSpeed}×
                  </button>
                </div>
              ) : kit.supportsMotionDemo && !exploded ? (
                <div className="flex min-w-[220px] flex-1 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMotionDemo((prev) => !prev)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      isMotionDemo
                        ? 'border-workshop bg-workshop text-white'
                        : 'border-line-strong bg-surface text-ink hover:border-workshop hover:text-workshop'
                    }`}
                  >
                    <MoveHorizontal className="h-3.5 w-3.5" />
                    <span>
                      {isMotionDemo
                        ? '停止演示'
                        : kit.motionDemoLabel || '行程演示'}
                    </span>
                  </button>

                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={Math.round(motionPosition * 100)}
                    onChange={(e) => {
                      setIsMotionDemo(false);
                      setMotionPosition(Number(e.target.value) / 100);
                    }}
                    aria-label="手动调节滑台行程位置"
                    className="workshop-range flex-1"
                  />

                  <span className="w-[62px] shrink-0 text-right font-mono text-[11px] text-ink-muted tabular-nums">
                    {strokeDisplayMm} mm
                  </span>
                </div>
              ) : (
                <div className="hidden flex-1 items-center justify-center font-mono text-[11.5px] text-ink-muted sm:flex">
                  {exploded
                    ? '当前为整机爆炸分解视图 · 点选零件可查看说明'
                    : '拖拽旋转模型 · 滚轮缩放 · 点击下一步观看动画'}
                </div>
              )}

              {/* Group 3: Motion quick-toggle + Labels + Camera Tools + Collapse */}
              <div className="flex items-center gap-1">
                {kit.supportsMotionDemo && canAnimateStep && (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        kit.supportsWiringDiagram &&
                        stepIndex < kit.steps.length - 1
                      ) {
                        goToStep(kit.steps.length - 1, true);
                        return;
                      }
                      setIsMotionDemo((prev) => !prev);
                    }}
                    title={
                      isDcPoweredOn
                        ? isMotionDemo
                          ? '暂停通电往复运行'
                          : '恢复通电往复运行'
                        : '跳转到第 4 步插电并演示往复运行'
                    }
                    className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11.5px] font-medium transition-colors ${
                      isMotionDemo
                        ? 'border-workshop bg-workshop text-white'
                        : 'border-line text-ink-muted hover:border-workshop hover:text-workshop'
                    }`}
                  >
                    <MoveHorizontal className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {isMotionDemo ? '往复中' : '通电运行'}
                    </span>
                  </button>
                )}

                {kit.supportsTargetSearchDemo && !exploded && (
                  <button
                    type="button"
                    onClick={() => {
                      if (stepIndex > 0 && stepIndex < kit.steps.length - 1) {
                        goToStep(kit.steps.length - 1, false);
                        setTargetControlsOpen(true);
                        return;
                      }
                      setTargetControlsOpen((prev) => !prev);
                    }}
                    title="展开或收起滑块滑动与横竖姿态调试面板"
                    className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded border px-2 text-[11.5px] font-medium transition-colors ${
                      targetControlsOpen &&
                      (stepIndex === 0 || stepIndex === kit.steps.length - 1)
                        ? 'border-workshop/40 bg-workshop-pale text-workshop'
                        : 'border-line text-ink-muted hover:border-workshop hover:text-workshop'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">姿态调试</span>
                  </button>
                )}

                {kit.supportsComplexInspectionDemo && !exploded && (
                  <button
                    type="button"
                    onClick={() => {
                      if (stepIndex > 0 && stepIndex < kit.steps.length - 1) {
                        goToStep(kit.steps.length - 1, false);
                        setInspectionControlsOpen(true);
                        return;
                      }
                      setInspectionControlsOpen((prev) => !prev);
                    }}
                    title="展开或收起圆环角度与 500mm 间距调试面板"
                    className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded border px-2 text-[11.5px] font-medium transition-colors ${
                      inspectionControlsOpen &&
                      (stepIndex === 0 || stepIndex === kit.steps.length - 1)
                        ? 'border-workshop/40 bg-workshop-pale text-workshop'
                        : 'border-line text-ink-muted hover:border-workshop hover:text-workshop'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">圆环调姿</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowLabels((prev) => !prev)}
                  title="显示或隐藏零件编号牵引线"
                  className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11.5px] font-medium transition-colors ${
                    showLabels
                      ? 'border-workshop/40 bg-workshop-pale text-workshop'
                      : 'border-line text-ink-muted hover:border-workshop hover:text-workshop'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">编号</span>
                </button>

                <button
                  type="button"
                  onClick={handleTopView}
                  title="切换顶视俯瞰"
                  className="inline-flex h-7 items-center gap-1 rounded border border-line px-2 text-[11.5px] font-medium text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">顶视</span>
                </button>

                <button
                  type="button"
                  onClick={() => viewportRef.current?.zoomBy(1.22)}
                  title="放大视图"
                  aria-label="放大视图"
                  className="flex h-7 w-7 items-center justify-center rounded border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => viewportRef.current?.zoomBy(0.82)}
                  title="缩小视图"
                  aria-label="缩小视图"
                  className="flex h-7 w-7 items-center justify-center rounded border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleResetView}
                  title="重置默认视角"
                  aria-label="重置默认视角"
                  className="flex h-7 w-7 items-center justify-center rounded border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  title="收起底部控制栏 (快捷键 H)"
                  aria-label="收起底部控制栏"
                  className="flex h-7 w-7 items-center justify-center rounded border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setDockOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-[12px] font-medium text-ink shadow-sm transition-colors hover:border-workshop hover:text-workshop"
            >
              <ChevronUp className="h-3.5 w-3.5 text-workshop" />
              <span>展开 3D 控制栏 (H)</span>
            </button>
          )}
        </div>
      </section>

      {/* Right-Hand Docked Engineering Step Sheet */}
      {sidebarOpen && (
        <aside className="flex w-full shrink-0 flex-col border-t border-line bg-surface lg:h-full lg:w-[396px] lg:border-t-0 lg:border-l xl:w-[416px]">
          {/* Kit Identity Header */}
          <div className="border-b border-line px-5 py-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11.5px] text-ink-muted tabular-nums">
              <span className="font-semibold text-workshop">{kit.code}</span>
              <span className="text-line-strong">·</span>
              <span>{kit.deliveryMode}</span>
              <span className="text-line-strong">·</span>
              <span>{kit.dimensions}</span>
            </div>
            <h1 className="mt-1 text-[19px] font-bold tracking-tight text-ink">
              {kit.name}
            </h1>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              {kit.usageNote}
            </p>
          </div>

          {/* Step Selector Strip (Stateless Navigation — No Progress Tracking) */}
          <div className="border-b border-line bg-surface-soft px-5 py-3">
            <div className="flex items-center justify-between text-[11.5px] font-medium text-ink-muted">
              <span>步骤切换</span>
              <span className="font-mono tabular-nums">
                第 {String(stepIndex + 1).padStart(2, '0')} 步 /{' '}
                {String(kit.steps.length).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-2 flex gap-1.5">
              {kit.steps.map((s) => {
                const active = s.index === stepIndex;
                return (
                  <button
                    key={s.index}
                    type="button"
                    onClick={() => goToStep(s.index, s.index > 0)}
                    className={`flex-1 rounded-md border py-1.5 font-mono text-[12px] font-semibold tabular-nums transition-colors ${
                      active
                        ? 'border-workshop bg-workshop text-white'
                        : 'border-line bg-surface text-ink hover:border-workshop hover:text-workshop'
                    }`}
                  >
                    {String(s.index + 1).padStart(2, '0')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Step Details */}
          <div className="flex-1 overflow-y-auto px-5 py-5">
            <h2 className="text-[17px] font-bold text-ink">
              {currentStep.title}
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-muted">
              {currentStep.summary}
            </p>

            {/* Step Body: Part Groups Catalog OR Action/Inspection Steps */}
            {currentStep.bodyMode === 'parts' ? (
              <div className="mt-5 space-y-2.5">
                {kit.partGroups.map((group) => (
                  <div
                    key={group.groupIndex}
                    className="rounded-lg border border-line bg-bench p-3 transition-colors hover:border-line-strong"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-14 shrink-0 rounded border border-line bg-surface p-1">
                        <PartGroupThumbnail
                          kitId={kit.id}
                          groupIndex={group.groupIndex}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-semibold text-ink">
                            {group.name}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted">
                            {group.codes}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12px] leading-snug text-ink-muted">
                          {group.description}
                        </p>
                      </div>
                    </div>

                    {/* Interactive Part Code Buttons */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {group.partIndices.map((pIdx) => {
                        const part = kit.parts[pIdx];
                        if (!part) return null;
                        const active = selectedPartIndex === pIdx;
                        return (
                          <button
                            key={part.id}
                            type="button"
                            onClick={() =>
                              setSelectedPartIndex(active ? null : pIdx)
                            }
                            onMouseEnter={() => setHoveredPartIndex(pIdx)}
                            onMouseLeave={() => setHoveredPartIndex(null)}
                            className={`rounded border px-2 py-0.5 font-mono text-[11.5px] font-semibold transition-colors ${
                              active
                                ? 'border-workshop bg-workshop text-white'
                                : 'border-line-strong bg-surface text-ink hover:border-workshop hover:text-workshop'
                            }`}
                          >
                            {part.id}
                          </button>
                        );
                      })}

                      {kit.supportsFlatProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            setProfilePartIndex(group.partIndices[0] ?? 0)
                          }
                          className="ml-auto text-[11.5px] font-medium text-workshop hover:underline"
                        >
                          查看轮廓
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {/* Highlighted Parts in this Step */}
                {currentStep.highlightParts.length > 0 && (
                  <div>
                    <div className="text-[12px] font-medium text-ink-muted">
                      本步涉及接口与部件（点击高亮定位）
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {currentStep.highlightParts.map((pIdx) => {
                        const part = kit.parts[pIdx];
                        if (!part) return null;
                        const active = selectedPartIndex === pIdx;
                        return (
                          <button
                            key={part.id}
                            type="button"
                            onClick={() =>
                              setSelectedPartIndex(active ? null : pIdx)
                            }
                            onMouseEnter={() => setHoveredPartIndex(pIdx)}
                            onMouseLeave={() => setHoveredPartIndex(null)}
                            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[12px] transition-colors ${
                              active
                                ? 'border-workshop bg-workshop text-white'
                                : 'border-line-strong bg-bench text-ink hover:border-workshop hover:text-workshop'
                            }`}
                          >
                            <span className="font-mono font-bold">
                              {part.id}
                            </span>
                            <span>{part.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Numbered Engineering Actions / Pre-Power Inspection Points */}
                <ol className="space-y-2.5">
                  {currentStep.actions.map((actionText, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 rounded-lg border border-line bg-bench px-3.5 py-2.5 text-[13px] leading-relaxed text-ink"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-workshop-pale font-mono text-[11px] font-bold text-workshop tabular-nums">
                        {i + 1}
                      </span>
                      <span>{actionText}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Workshop Caution / Tip Callout */}
            <div className="mt-5 rounded-lg border border-amber-ink/20 bg-amber-soft p-3.5">
              <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-amber-ink">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{currentStep.tipTitle}</span>
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-amber-ink/90">
                {currentStep.tip}
              </p>
            </div>

            {/* Detail Focus Camera Button + DC Power-On Demo + High-Res Wiring Diagram Button */}
            <div className="mt-4 space-y-2">
              {kit.supportsWiringDiagram &&
                kit.supportsMotionDemo &&
                stepIndex === kit.steps.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFocusId(null);
                      viewportRef.current?.goToPreset(
                        kit.defaultCamera,
                        kit.defaultFrustumSize
                      );
                      setIsMotionDemo(false);
                      setProgress(0);
                      setIsPlaying(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-workshop px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark"
                  >
                    <Play className="h-4 w-4" />
                    <span>演示 DC 插电通电与平台往复运行</span>
                  </button>
                )}

              {currentStep.focusId && currentStep.focusLabel && (
                <button
                  type="button"
                  onClick={() => toggleFocusView(currentStep.focusId!)}
                  className={`flex w-full items-center justify-center gap-2 rounded-md border px-3.5 py-2 text-[13px] font-medium transition-colors ${
                    focusId === currentStep.focusId
                      ? 'border-workshop bg-workshop text-white'
                      : 'border-workshop/35 bg-workshop-pale text-workshop hover:bg-workshop hover:text-white'
                  }`}
                >
                  <Focus className="h-4 w-4" />
                  <span>
                    {focusId === currentStep.focusId
                      ? '退出局部特写视图'
                      : currentStep.focusLabel}
                  </span>
                </button>
              )}

              {kit.supportsWiringDiagram && (
                <button
                  type="button"
                  onClick={openContextWiringDiagram}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop"
                >
                  <Cable className="h-4 w-4 text-workshop" />
                  <span>打开主控盒高清俯视接线图</span>
                </button>
              )}

              {kit.supportsShippingPartsModal && (
                <button
                  type="button"
                  onClick={() => setShippingPartsOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop"
                >
                  <PackageCheck className="h-4 w-4 text-workshop" />
                  <span>查看 10 件发货清单实物照片</span>
                </button>
              )}
            </div>
          </div>

          {/* Sticky Prev / Next Footer */}
          <div className="flex items-center gap-2.5 border-t border-line bg-surface px-5 py-3.5">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => goToStep(stepIndex - 1, false)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>上一步</span>
            </button>

            <button
              type="button"
              disabled={stepIndex >= kit.steps.length - 1}
              onClick={() => goToStep(stepIndex + 1, true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-workshop px-3 py-2 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>下一步</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Precision Laser-Cut Reference Modals */}
      {kit.supportsCuttingSheet && cuttingSheetOpen && (
        <CuttingSheetModal
          open={cuttingSheetOpen}
          kit={kit}
          initialPartIndex={selectedPartIndex}
          onClose={() => setCuttingSheetOpen(false)}
          onLocateIn3D={handleLocatePartIn3D}
        />
      )}

      {kit.supportsFlatProfile && (
        <PartProfileModal
          open={profilePartIndex !== null}
          kit={kit}
          partIndex={profilePartIndex ?? 0}
          onSelectPartIndex={setProfilePartIndex}
          onClose={() => setProfilePartIndex(null)}
          onLocateIn3D={handleLocatePartIn3D}
        />
      )}

      {/* Mobile Platform CNC Shield V3 High-Res Wiring Diagram Modal */}
      {kit.supportsWiringDiagram && wiringDiagramView !== null && (
        <WiringDiagramModal
          open={wiringDiagramView !== null}
          initialView={wiringDiagramView}
          onClose={() => setWiringDiagramView(null)}
        />
      )}

      {/* Complex Inspection Shipping Parts Photo Reference Modal */}
      {kit.supportsShippingPartsModal && shippingPartsOpen && (
        <ShippingPartsModal
          open={shippingPartsOpen}
          onClose={() => setShippingPartsOpen(false)}
        />
      )}
    </div>
  );
}
