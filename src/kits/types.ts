import type * as THREE from 'three';

export interface CameraPreset {
  id: string;
  label: string;
  target: [number, number, number];
  offset: [number, number, number];
  zoom?: number;
  frustumScale?: number;
}

export interface PropPartMeta {
  index: number;
  id: string;
  name: string;
  groupIndex: number;
  groupName: string;
  description: string;
  orientationHint: string;
  dimensionsText: string;
  /** Local anchor inside the part's own coordinate space (before part translation) */
  anchor: [number, number, number];
}

export interface PropPartGroup {
  groupIndex: number;
  name: string;
  codes: string;
  description: string;
  partIndices: number[];
}

export interface PropStepDefinition {
  index: number;
  title: string;
  summary: string;
  highlightParts: number[];
  actions: string[];
  tipTitle: string;
  tip: string;
  focusId?: string;
  focusLabel?: string;
  /** Vertical field in mm for steps that start with parts outside the assembled view. */
  overviewFrustumSize?: number;
  durationMs: number;
  /** Optional custom list mode: 'parts' shows the full part groups catalog, 'checklist' shows inspection points */
  bodyMode?: 'parts' | 'actions' | 'inspection';
}

export type TargetOrientation = 'vertical' | 'horizontal';

export interface TargetSearchInteractiveState {
  barHeightMm: number;
  leftSlideMm: number;
  rightSlideMm: number;
  leftOrientation: TargetOrientation;
  rightOrientation: TargetOrientation;
  /** Smoothly damped 0 = vertical (side dovetail slot), 1 = horizontal (top dovetail slot) */
  leftOrientBlend: number;
  rightOrientBlend: number;
  leftSymbol: string;
  rightSymbol: string;
}

export type HoopOrientation = 'vertical' | 'horizontal';

export interface ComplexInspectionInteractiveState {
  /** Target hoop tilt angle in degrees: 0 = 垂直 (vertical), 90 = 水平 (horizontal) */
  hoopAngleDeg: number;
  /** Smoothly damped current display angle in degrees */
  hoopAngleBlendDeg: number;
  /** Vertical gap between hoop highest point (when vertical) and crossbar bottom in mm (default 500mm) */
  clearanceMm: number;
  /** Show 3D dimension guide lines (Ø700mm, 500mm gap, 1500mm pole, 800mm/1000mm crossbar) */
  showDimensions: boolean;
}

export interface PoseUpdateContext {
  stepIndex: number;
  progress: number;
  exploded: boolean;
  focusId: string | null;
  /** Value from -1 to 1 for props with live linear motion demo (e.g., 移动平台道具) */
  motionPosition: number;
  /** Interactive slide/orientation/symbol controls for 目标搜索道具 */
  targetSearchState?: TargetSearchInteractiveState;
  /** Interactive hoop angle/clearance/dimension controls for 复杂巡检道具 */
  complexInspectionState?: ComplexInspectionInteractiveState;
}

export interface BuiltKitScene {
  root: THREE.Group;
  /** Ordered array matching kit.parts indices */
  partObjects: THREE.Object3D[];
  /** Raycast targets — each mesh has userData.partIndex set */
  interactiveMeshes: THREE.Object3D[];
  /** Optional contact shadow mesh whose opacity adapts to base lift */
  shadowPlane?: THREE.Mesh;
  /** Update all part positions/rotations/visibility for current assembly state */
  updatePose: (ctx: PoseUpdateContext) => void;
  /** Highlight selected/hovered part indices */
  setHighlight: (indices: number[], focusId: string | null) => void;
  /** Compute world position of a part's label anchor */
  getLabelWorldPosition: (partIndex: number, out: THREE.Vector3) => boolean;
  /** Dispose all geometries, materials, and procedural textures */
  dispose: () => void;
}

export interface PropKitDefinition {
  id: string;
  code: string;
  name: string;
  shortName: string;
  subtitle: string;
  deliveryMode: string;
  material: string;
  dimensions: string;
  partCount: number;
  stepCount: number;
  summary: string;
  usageNote: string;
  /** Base bounding size in world units (millimeters) used for orthographic framing */
  defaultFrustumSize: number;
  /** Minimum width / height ratio needed to frame the complete assembly. */
  overviewAspect?: number;
  explodedFrustumSize: number;
  defaultCamera: CameraPreset;
  topCamera: CameraPreset;
  focusViews: Record<string, CameraPreset>;
  parts: PropPartMeta[];
  partGroups: PropPartGroup[];
  steps: PropStepDefinition[];
  supportsExploded?: boolean;
  supportsCuttingSheet?: boolean;
  supportsFlatProfile?: boolean;
  supportsWiringDiagram?: boolean;
  supportsMotionDemo?: boolean;
  supportsTargetSearchDemo?: boolean;
  supportsComplexInspectionDemo?: boolean;
  supportsShippingPartsModal?: boolean;
  motionDemoLabel?: string;
  strokeRangeMm?: number;
  buildScene: (maxAnisotropy: number) => BuiltKitScene;
}

export interface UpcomingKitSlot {
  id: string;
  code: string;
  title: string;
  category: string;
  note: string;
}
