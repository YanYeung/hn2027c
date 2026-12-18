import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Eye,
  EyeOff,
  Maximize2,
  X,
} from 'lucide-react';
import fieldLayoutShowcaseImg from '../assets/images/field_layout_showcase_1797330813372.jpg';
import { PROP_KITS } from '../kits';
import { KitBlueprintPreview } from './BlueprintThumbnails';
import { QihanLogo } from './QihanLogo';

interface HomePageProps {
  onSelectKit: (kitId: string) => void;
}

type LayoutViewMode = 'isometric' | 'floorplan';

interface FieldPlacementMeta {
  indexLabel: string;
  zoneName: string;
  assemblyBrief: string;
  /** Callout anchor in percentage of the 16:9 isometric showcase image */
  pinX: number;
  pinY: number;
}

const FIELD_PLACEMENTS: Record<string, FieldPlacementMeta> = {
  'precision-grid': {
    indexLabel: '01',
    zoneName: '农田作业区',
    assemblyBrief: '9 块木板免螺丝拼装',
    pinX: 49.5,
    pinY: 77,
  },
  'mobile-platform': {
    indexLabel: '02',
    zoneName: '河道港口区',
    assemblyBrief: '接线贴板 · 插电即用',
    pinX: 54,
    pinY: 20,
  },
  'target-search': {
    indexLabel: '03',
    zoneName: '林地搜索区',
    assemblyBrief: '支三脚架 · 装横杆与卡片',
    pinX: 79.5,
    pinY: 36,
  },
  'complex-inspection': {
    indexLabel: '04',
    zoneName: '变电站巡检区',
    assemblyBrief: '立双竖杆 · 卡横杆与圆环',
    pinX: 20.5,
    pinY: 29,
  },
};

const FLOORPLAN_IMAGE_PATH = '/assets/aistudio/image_e262d770.png';

export function HomePage({ onSelectKit }: HomePageProps) {
  const [viewMode, setViewMode] = useState<LayoutViewMode>('isometric');
  const [showCallouts, setShowCallouts] = useState(true);
  const [hoveredKitId, setHoveredKitId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isoImgError, setIsoImgError] = useState(false);
  const [planImgError, setPlanImgError] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-paper">
      {/* Compact Workshop Blueprint Header */}
      <section className="workshop-blueprint-grid border-b border-line">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-7 sm:px-6 sm:py-8 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-8">
          <div className="shrink-0">
            <h1
              className="text-[clamp(20px,6.5vw,24px)] font-bold leading-[1.25] tracking-tight text-ink sm:text-[32px]"
              style={{ textWrap: 'balance' }}
            >
              2027年数字素养提升实践活动
              <span className="mt-1 block text-workshop">
                C类机器人道具组装指南
              </span>
            </h1>
            <p className="mt-2.5 text-[13.5px] text-ink-muted">
              共 {PROP_KITS.length} 套竞赛道具 · 跟着 3D 动画一步步完成组装
            </p>
          </div>

          <div className="flex flex-1 items-center justify-start lg:justify-center">
            <QihanLogo className="h-12 w-auto text-workshop sm:h-14 lg:h-[68px]" />
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line-strong bg-surface px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop"
            >
              <span>选择道具组装</span>
              <ArrowDown className="h-3.5 w-3.5 text-workshop" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 1: Overall Field Layout Showcase */}
      <section
        id="field-overview"
        className="mx-auto max-w-[1280px] px-4 pt-8 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col justify-between gap-3 pb-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-[20px] font-bold tracking-tight text-ink sm:text-[22px]">
              赛场道具位置一览
            </h2>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              点击<span className="hidden sm:inline">图中标注或</span>下方道具名称，直接进入对应组装步骤
            </p>
          </div>

          {/* Interactive View Switcher & Tools */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="场地视图切换"
              className="inline-flex items-center rounded-lg border border-line bg-surface-soft p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'isometric'}
                onClick={() => setViewMode('isometric')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  viewMode === 'isometric'
                    ? 'bg-surface text-workshop shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                立体布局图
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'floorplan'}
                onClick={() => setViewMode('floorplan')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  viewMode === 'floorplan'
                    ? 'bg-surface text-workshop shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                平面布局图
              </button>
            </div>

            {viewMode === 'isometric' && (
              <button
                type="button"
                onClick={() => setShowCallouts((prev) => !prev)}
                className="hidden items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-line bg-surface px-3 py-2 text-[12.5px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop sm:inline-flex"
              >
                {showCallouts ? (
                  <EyeOff className="h-3.5 w-3.5 text-ink-muted" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-workshop" />
                )}
                <span>{showCallouts ? '隐藏标注' : '显示标注'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-line bg-surface px-3 py-2 text-[12.5px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop"
            >
              <Maximize2 className="h-3.5 w-3.5 text-workshop" />
              <span>放大查看</span>
            </button>
          </div>
        </div>

        {/* Main Showcase Architectural Frame */}
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {viewMode === 'isometric' ? (
            <div className="relative aspect-[16/9] w-full bg-[#f7f9f5]">
              {/* Subtle drafting corner ticks */}
              <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 h-3 w-3 border-t border-l border-workshop/40" />
              <span className="pointer-events-none absolute top-3.5 right-3.5 z-10 h-3 w-3 border-t border-r border-workshop/40" />
              <span className="pointer-events-none absolute bottom-3.5 left-3.5 z-10 h-3 w-3 border-b border-l border-workshop/40" />
              <span className="pointer-events-none absolute right-3.5 bottom-3.5 z-10 h-3 w-3 border-r border-b border-workshop/40" />

              {!isoImgError ? (
                <img
                  src={fieldLayoutShowcaseImg}
                  alt="2027年C类机器人赛场道具整体立体布局展示图，含精准作业道具、移动平台道具、目标搜索道具与复杂巡检道具"
                  referrerPolicy="no-referrer"
                  onError={() => setIsoImgError(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-8 text-center text-ink-muted">
                  <div className="text-[15px] font-semibold text-ink">
                    赛场道具立体布局图
                  </div>
                  <div className="text-[12.5px]">
                    可在下方直接选择任意道具进入组装指南
                  </div>
                </div>
              )}

              {/* Interactive Prop Callouts (Desktop / Tablet) */}
              {showCallouts && !isoImgError && (
                <div className="pointer-events-none absolute inset-0 hidden sm:block">
                  {PROP_KITS.map((kit) => {
                    const meta = FIELD_PLACEMENTS[kit.id];
                    if (!meta) return null;
                    const isActive = hoveredKitId === kit.id;
                    return (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => onSelectKit(kit.id)}
                        onMouseEnter={() => setHoveredKitId(kit.id)}
                        onMouseLeave={() => setHoveredKitId(null)}
                        onFocus={() => setHoveredKitId(kit.id)}
                        onBlur={() => setHoveredKitId(null)}
                        style={{
                          left: `${meta.pinX}%`,
                          top: `${meta.pinY}%`,
                        }}
                        className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-left transition-all duration-150 ${
                          isActive
                            ? 'z-20 scale-[1.03] border-workshop bg-workshop text-white shadow-[0_8px_20px_rgba(0,109,91,0.24)]'
                            : 'z-10 border-line-strong/90 bg-surface/95 text-ink shadow-[0_3px_12px_rgba(28,40,37,0.1)] hover:border-workshop'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] font-bold tabular-nums ${
                            isActive ? 'text-white/90' : 'text-workshop'
                          }`}
                        >
                          {meta.indexLabel}
                        </span>
                        <span className="text-[12.5px] font-semibold">
                          {kit.name}
                        </span>
                        <ArrowRight
                          className={`h-3 w-3 transition-transform ${
                            isActive
                              ? 'translate-x-0.5 text-white'
                              : 'text-ink-muted'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="relative flex flex-col items-center justify-center bg-surface px-4 py-6 sm:px-8 sm:py-8">
              {!planImgError ? (
                <img
                  src={FLOORPLAN_IMAGE_PATH}
                  alt="赛场平面布局图"
                  referrerPolicy="no-referrer"
                  onError={() => setPlanImgError(true)}
                  onClick={() => setLightboxOpen(true)}
                  className="max-h-[620px] w-full cursor-zoom-in object-contain"
                />
              ) : (
                <div className="flex h-80 w-full flex-col items-center justify-center gap-2 text-center text-ink-muted">
                  <div className="text-[15px] font-semibold text-ink">
                    赛场平面布局图
                  </div>
                  <div className="text-[12.5px]">
                    可在下方直接选择任意道具进入组装指南
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Integrated 4-Column Interactive Prop-Zone Index Bar */}
          <div className="grid grid-cols-1 divide-y divide-line border-t border-line bg-bench sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {PROP_KITS.map((kit, idx) => {
              const meta = FIELD_PLACEMENTS[kit.id];
              const isHighlighted = hoveredKitId === kit.id;
              return (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => onSelectKit(kit.id)}
                  onMouseEnter={() => setHoveredKitId(kit.id)}
                  onMouseLeave={() => setHoveredKitId(null)}
                  onFocus={() => setHoveredKitId(kit.id)}
                  onBlur={() => setHoveredKitId(null)}
                  className={`group flex flex-col justify-between px-5 py-4 text-left transition-colors ${
                    idx >= 2 ? 'sm:border-t sm:border-line lg:border-t-0' : ''
                  } ${idx % 2 === 1 ? 'sm:border-l sm:border-line lg:border-l-0' : ''} ${
                    isHighlighted ? 'bg-workshop-pale/65' : 'hover:bg-surface'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-[11.5px] text-ink-muted tabular-nums">
                      <span className="font-semibold text-workshop">
                        {meta?.indexLabel ?? `0${idx + 1}`}
                      </span>
                      <span className="text-line-strong">·</span>
                      <span>{meta?.zoneName ?? '赛场道具'}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span
                        className={`text-[15px] font-bold tracking-tight transition-colors ${
                          isHighlighted
                            ? 'text-workshop'
                            : 'text-ink group-hover:text-workshop'
                        }`}
                      >
                        {kit.name}
                      </span>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          isHighlighted
                            ? 'translate-x-0.5 text-workshop'
                            : 'text-ink-muted group-hover:translate-x-0.5 group-hover:text-workshop'
                        }`}
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-[12px] text-ink-muted">
                    {meta?.assemblyBrief ?? kit.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Individual Prop Assembly Guides */}
      <section
        id="catalog"
        className="mx-auto max-w-[1280px] scroll-mt-16 px-4 py-12 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-line pb-3.5">
          <div>
            <h2 className="text-[20px] font-bold tracking-tight text-ink sm:text-[22px]">
              各道具组装指南
            </h2>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              点击任意道具进入 3D 引导，照着步骤一步步完成组装
            </p>
          </div>
          <span className="font-mono text-[12px] text-ink-muted tabular-nums">
            共 {PROP_KITS.length} 套道具
          </span>
        </div>

        {/* Balanced 2×2 Prop Guides Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {PROP_KITS.map((kit) => {
            return (
              <article
                key={kit.id}
                onClick={() => onSelectKit(kit.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectKit(kit.id);
                  }
                }}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:border-workshop/60 hover:shadow-[0_12px_30px_rgba(0,109,91,0.08)]"
              >
                {/* Blueprint Preview Stage */}
                <div className="workshop-dot-grid relative h-56 w-full border-b border-line px-4 py-3 sm:h-64">
                  {/* Corner drafting ticks */}
                  <span className="pointer-events-none absolute top-3 left-3 h-2.5 w-2.5 border-t border-l border-workshop/40" />
                  <span className="pointer-events-none absolute top-3 right-3 h-2.5 w-2.5 border-t border-r border-workshop/40" />
                  <span className="pointer-events-none absolute bottom-3 left-3 h-2.5 w-2.5 border-b border-l border-workshop/40" />
                  <span className="pointer-events-none absolute right-3 bottom-3 h-2.5 w-2.5 border-r border-b border-workshop/40" />

                  <KitBlueprintPreview kitId={kit.id} />
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center gap-2 font-mono text-[12px] text-ink-muted tabular-nums">
                    <span className="font-semibold text-workshop">
                      {kit.code}
                    </span>
                    <span className="text-line-strong">·</span>
                    <span>共 {kit.stepCount} 步</span>
                  </div>

                  <h3 className="mt-2 text-[21px] font-bold tracking-tight text-ink transition-colors group-hover:text-workshop">
                    {kit.name}
                  </h3>
                  <p className="mt-1 flex-1 text-[13.5px] leading-relaxed text-ink-muted">
                    {kit.subtitle}
                  </p>

                  <div className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
                    <span className="text-[12.5px] text-ink-muted">
                      3D 分步组装演示
                    </span>

                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-workshop px-4 py-2 text-[13px] font-medium text-white transition-colors group-hover:bg-workshop-dark">
                      <span>开始组装</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Quiet Brand Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <QihanLogo className="h-7 w-auto text-workshop" />
          <p className="text-[12.5px] text-ink-muted">
            启涵科教 · 2027年数字素养提升实践活动 C类机器人道具组装指南
          </p>
        </div>
      </footer>

      {/* Lightbox Modal for Full-Resolution Layout & Floorplan Inspection */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="赛场图纸放大查看"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 p-4 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-full w-full max-w-[1280px] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-line p-3 sm:items-center sm:px-5 sm:py-3.5">
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
                <h3 className="text-[15px] font-bold text-ink">
                  {viewMode === 'isometric'
                    ? '赛场道具立体布局图'
                    : '赛场平面布局图'}
                </h3>
                <div className="inline-flex items-center rounded-lg border border-line bg-surface-soft p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('isometric')}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      viewMode === 'isometric'
                        ? 'bg-surface text-workshop shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    立体布局图
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('floorplan')}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      viewMode === 'floorplan'
                        ? 'bg-surface text-workshop shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    平面布局图
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="关闭大图查看"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-ink-muted transition-colors hover:border-workshop hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-[#f7f9f5] p-4 sm:p-6">
              <img
                src={
                  viewMode === 'isometric'
                    ? fieldLayoutShowcaseImg
                    : FLOORPLAN_IMAGE_PATH
                }
                alt={
                  viewMode === 'isometric'
                    ? '赛场道具整体立体布局大图'
                    : '赛场场地尺寸平面大图'
                }
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[76vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
