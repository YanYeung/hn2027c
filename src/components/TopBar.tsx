import { Compass, HelpCircle, ArrowRight } from 'lucide-react';
import { PROP_KITS } from '../kits';

interface TopBarProps {
  activeKitId: string | null;
  onSelectHome: () => void;
  onSelectKit: (kitId: string) => void;
  onOpenHelp: () => void;
}

export function TopBar({
  activeKitId,
  onSelectHome,
  onSelectKit,
  onOpenHelp,
}: TopBarProps) {
  const isHome = activeKitId === null;

  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-line bg-surface">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6 lg:gap-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={onSelectHome}
          className="flex min-w-0 items-center gap-2 text-left transition-colors hover:text-workshop lg:gap-3"
          title="2027年数字素养提升实践活动 C类机器人道具组装指南"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-workshop/25 bg-workshop-pale text-workshop">
            <Compass className="h-4 w-4" strokeWidth={2} />
          </span>
          <span className="text-[clamp(11px,3.45vw,14px)] font-semibold tracking-tight text-ink md:max-[832px]:text-[11px] xl:text-[15px]">
            2027年数字素养提升实践活动
            <span className="mx-1.5 hidden font-normal text-line-strong xl:inline">·</span>
            <span className="block text-workshop xl:inline">C类机器人道具组装指南</span>
          </span>
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav
          aria-label="道具切换导航"
          className="hidden items-center gap-3 md:flex lg:gap-7"
        >
          <button
            type="button"
            onClick={onSelectHome}
            className={`relative whitespace-nowrap shrink-0 py-1 text-[13.5px] font-medium transition-colors ${
              isHome
                ? 'text-workshop'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            场地总览
            {isHome && (
              <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-workshop" />
            )}
          </button>

          {PROP_KITS.map((kit) => {
            const active = activeKitId === kit.id;
            return (
              <button
                key={kit.id}
                type="button"
                onClick={() => onSelectKit(kit.id)}
                className={`relative whitespace-nowrap shrink-0 py-1 text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'text-workshop'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {kit.shortName}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-workshop" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex shrink-0 items-center">
          {isHome ? (
            <button
              type="button"
              onClick={() => onSelectKit(PROP_KITS[0].id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-workshop px-2 py-2 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark lg:px-3.5"
            >
              <span>开始组装</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-line-strong bg-surface px-2 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop lg:px-3"
            >
              <HelpCircle className="h-3.5 w-3.5 text-workshop" />
              <span>操作说明</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
