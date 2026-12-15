import { ArrowRight, Plus } from 'lucide-react';
import { PROP_KITS, UPCOMING_KIT_SLOTS } from '../kits';
import { KitBlueprintPreview } from './BlueprintThumbnails';

interface HomePageProps {
  onSelectKit: (kitId: string) => void;
}

export function HomePage({ onSelectKit }: HomePageProps) {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-paper">
      {/* Compact Workshop Blueprint Header */}
      <section className="workshop-blueprint-grid border-b border-line">
        <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <h1 className="text-[26px] font-bold leading-[1.25] tracking-tight text-ink sm:text-[34px]">
            2027年数字素养提升实践活动
            <span className="mt-1 block text-workshop">
              C类机器人道具组装指南
            </span>
          </h1>
        </div>
      </section>

      {/* Main Prop Catalog Section */}
      <section
        id="catalog"
        className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3.5">
          <h2 className="text-[20px] font-bold tracking-tight text-ink">
            道具组件目录
          </h2>
          <span className="font-mono text-[12px] text-ink-muted tabular-nums">
            已收录 {PROP_KITS.length} 套
          </span>
        </div>

        {/* Active Prop Kits Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {PROP_KITS.map((kit) => (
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
              <div className="workshop-dot-grid relative h-56 w-full border-b border-line px-4 py-3 sm:h-60">
                {/* Corner drafting ticks */}
                <span className="pointer-events-none absolute top-3 left-3 h-2.5 w-2.5 border-t border-l border-workshop/40" />
                <span className="pointer-events-none absolute top-3 right-3 h-2.5 w-2.5 border-t border-r border-workshop/40" />
                <span className="pointer-events-none absolute bottom-3 left-3 h-2.5 w-2.5 border-b border-l border-workshop/40" />
                <span className="pointer-events-none absolute right-3 bottom-3 h-2.5 w-2.5 border-r border-b border-workshop/40" />

                <KitBlueprintPreview kitId={kit.id} />
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col p-6">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[12px] text-ink-muted tabular-nums">
                  <span className="font-semibold text-workshop">{kit.code}</span>
                  <span className="text-line-strong">·</span>
                  <span>{kit.deliveryMode}</span>
                  <span className="text-line-strong">·</span>
                  <span>
                    {kit.supportsWiringDiagram
                      ? `${kit.partGroups.length} 项套件`
                      : kit.supportsTargetSearchDemo
                        ? `${kit.partGroups.length} 大组件`
                        : kit.supportsComplexInspectionDemo
                          ? `${kit.partCount} 件发货器材`
                          : `${kit.partCount} 件零件`}
                  </span>
                  <span className="text-line-strong">·</span>
                  <span>
                    {kit.supportsWiringDiagram
                      ? `${kit.stepCount} 步组装与接线`
                      : kit.supportsTargetSearchDemo
                        ? `${kit.stepCount} 步架设调试`
                        : kit.supportsComplexInspectionDemo
                          ? `${kit.stepCount} 步拼接调姿`
                          : `${kit.stepCount} 步拼装`}
                  </span>
                </div>

                <h3 className="mt-2.5 text-[21px] font-bold tracking-tight text-ink transition-colors group-hover:text-workshop">
                  {kit.name}
                </h3>
                <p className="mt-1 flex-1 text-[13.5px] text-ink-muted">
                  {kit.subtitle}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                  <div className="space-y-0.5 text-[12px] text-ink-muted">
                    <div className="font-mono text-ink tabular-nums">
                      尺寸：{kit.dimensions}
                    </div>
                    <div>材质：{kit.material}</div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-workshop px-4 py-2 text-[13px] font-medium text-white transition-colors group-hover:bg-workshop-dark">
                    <span>
                      {kit.supportsWiringDiagram
                        ? '进入 3D 接线指南'
                        : '进入 3D 组装指南'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Reserved Future Component Slots */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {UPCOMING_KIT_SLOTS.map((slot) => (
            <div
              key={slot.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-line-strong bg-bench/75 px-6 py-5"
            >
              <div>
                <div className="font-mono text-[12px] font-semibold text-ink-muted">
                  {slot.code} · {slot.category}
                </div>
                <h3 className="mt-1 text-[16px] font-semibold text-ink">
                  {slot.title}
                </h3>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-dashed border-line-strong text-ink-muted">
                <Plus className="h-4 w-4" />
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
