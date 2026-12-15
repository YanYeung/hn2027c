import { Crosshair, X } from 'lucide-react';
import { PRECISION_PARTS, polygonToSvgPath } from '../kits/precisionGridData';
import type { PropKitDefinition } from '../kits/types';

interface PartProfileModalProps {
  open: boolean;
  kit: PropKitDefinition;
  partIndex: number;
  onSelectPartIndex: (partIndex: number) => void;
  onClose: () => void;
  onLocateIn3D: (partIndex: number) => void;
}

export function PartProfileModal({
  open,
  kit,
  partIndex,
  onSelectPartIndex,
  onClose,
  onLocateIn3D,
}: PartProfileModalProps) {
  if (!open) return null;

  const partMeta = kit.parts[partIndex] ?? kit.parts[0];
  const rawPart = PRECISION_PARTS[partIndex] ?? PRECISION_PARTS[0];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  rawPart.loops.forEach((loop) =>
    loop.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    })
  );

  const width = maxX - minX;
  const height = maxY - minY;
  const padX = Math.max(width * 0.08, 12);
  const padY = Math.max(height * 0.2, 12);

  const combinedLoopsPath = rawPart.loops
    .map((loop) => polygonToSvgPath(loop))
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="单件平面轮廓与刻字对照"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-[16px] font-bold text-ink">
              单件轮廓对照 · <span className="font-mono text-workshop">{partMeta.id}</span> {partMeta.name}
            </h2>
            <p className="mt-0.5 font-mono text-[12px] text-ink-muted tabular-nums">
              展开外包尺寸：{width.toFixed(1)} × {height.toFixed(1)} mm · 厚度 3.0 mm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Part Switcher Strip */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface-soft px-5 py-2.5">
          {kit.parts.map((p) => {
            const active = p.index === partMeta.index;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPartIndex(p.index)}
                className={`rounded border px-2.5 py-1 font-mono text-[12px] font-semibold transition-colors ${
                  active
                    ? 'border-workshop bg-workshop text-white'
                    : 'border-line bg-surface text-ink hover:border-workshop hover:text-workshop'
                }`}
              >
                {p.id}
              </button>
            );
          })}
        </div>

        {/* 2D Engineering Profile View */}
        <div className="workshop-dot-grid flex-1 overflow-auto p-5">
          <div className="mx-auto flex min-h-[240px] max-w-2xl items-center justify-center rounded-lg border border-line bg-surface p-5">
            <svg
              viewBox={`${minX - padX} ${minY - padY} ${width + padX * 2} ${height + padY * 2}`}
              className="max-h-[320px] w-full select-none"
            >
              {/* Bounding dimension guides */}
              <rect
                x={minX}
                y={minY}
                width={width}
                height={height}
                fill="none"
                stroke="#006d5b"
                strokeOpacity="0.28"
                strokeWidth={Math.max(width, height) * 0.003}
                strokeDasharray="3 3"
              />

              {/* Exact laser-cut flat outline + inner holes */}
              <path
                d={combinedLoopsPath}
                fill="#efc691"
                fillRule="evenodd"
                stroke="#7e4a20"
                strokeWidth={Math.max(width, height) * 0.0055}
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="mx-auto mt-4 max-w-2xl space-y-2 rounded-lg border border-line bg-surface p-4 text-[13px]">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <span className="text-ink-muted">
                所属分组：<strong className="font-semibold text-ink">{partMeta.groupName}</strong>
              </span>
              <span className="font-mono text-ink-muted tabular-nums">
                规格：{partMeta.dimensionsText}
              </span>
            </div>
            <p className="text-ink-muted">{partMeta.description}</p>
            <p className="rounded bg-amber-soft px-3 py-2 text-[12.5px] text-amber-ink">
              装向提示：{partMeta.orientationHint}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-line bg-surface px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-line-strong bg-surface px-4 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-workshop hover:text-workshop"
          >
            关闭
          </button>
          <button
            type="button"
            onClick={() => {
              onLocateIn3D(partMeta.index);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-workshop px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>在 3D 模型上高亮定位</span>
          </button>
        </div>
      </div>
    </div>
  );
}
