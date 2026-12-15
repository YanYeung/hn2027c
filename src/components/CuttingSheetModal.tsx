import { useState } from 'react';
import { Crosshair, X } from 'lucide-react';
import {
  PRECISION_PARTS,
  SHEET_LABEL_CENTERS,
  polygonToSvgPath,
} from '../kits/precisionGridData';
import type { PropKitDefinition } from '../kits/types';

interface CuttingSheetModalProps {
  open: boolean;
  kit: PropKitDefinition;
  initialPartIndex: number | null;
  onClose: () => void;
  onLocateIn3D: (partIndex: number) => void;
}

export function CuttingSheetModal({
  open,
  kit,
  initialPartIndex,
  onClose,
  onLocateIn3D,
}: CuttingSheetModalProps) {
  const [activeIndex, setActiveIndex] = useState<number>(initialPartIndex ?? 0);

  if (!open) return null;

  const activePart = kit.parts[activeIndex] ?? kit.parts[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="激光切割板材编号对照图"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-[16px] font-bold text-ink">
              板材编号对照图 · 3mm 椴木板排版
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              点击板材上的任意零件轮廓，核对激光刻字编号与位置，也可直接跳转 3D 模型高亮定位。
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

        {/* SVG Sheet Canvas */}
        <div className="workshop-dot-grid flex-1 overflow-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl rounded-lg border border-line bg-surface p-3 shadow-xs">
            <svg
              viewBox="-14 -14 614 422"
              className="h-auto w-full select-none"
            >
              {/* Raw stock sheet boundary */}
              <rect
                x="-6"
                y="-6"
                width="598"
                height="406"
                rx="4"
                fill="#f8f5ef"
                stroke="#c7b59a"
                strokeWidth="1.2"
                strokeDasharray="6 4"
              />

              {PRECISION_PARTS.map((part, idx) => {
                const isSelected = idx === activeIndex;
                const sheetPath = polygonToSvgPath(part.sheet);
                const slotsPath = (part.slots ?? [])
                  .map((s) => polygonToSvgPath(s))
                  .join(' ');
                const [cx, cy] = SHEET_LABEL_CENTERS[idx] ?? [150, 150];

                return (
                  <g
                    key={part.id}
                    onClick={() => setActiveIndex(idx)}
                    className="cursor-pointer"
                  >
                    <path
                      d={slotsPath ? `${sheetPath} ${slotsPath}` : sheetPath}
                      fill={isSelected ? '#d6eee5' : '#efc691'}
                      fillRule="evenodd"
                      stroke={isSelected ? '#006d5b' : '#854e22'}
                      strokeWidth={isSelected ? 2.4 : 1.3}
                      strokeLinejoin="round"
                    />

                    {/* Laser engraved marks */}
                    {part.marks.map((mark, mIdx) => (
                      <polyline
                        key={mIdx}
                        points={mark.map(([x, y]) => `${x},${y}`).join(' ')}
                        fill="none"
                        stroke={isSelected ? '#005446' : '#5e3414'}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}

                    {/* Clean center code readout */}
                    <g pointerEvents="none">
                      <rect
                        x={cx - 21}
                        y={cy - 10}
                        width="42"
                        height="20"
                        rx="3"
                        fill={isSelected ? '#006d5b' : '#ffffff'}
                        fillOpacity={isSelected ? '0.96' : '0.92'}
                        stroke={isSelected ? '#006d5b' : '#b7c4bc'}
                        strokeWidth="1"
                      />
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fontFamily="JetBrains Mono, monospace"
                        fontSize="11"
                        fontWeight="700"
                        fill={isSelected ? '#ffffff' : '#1c2825'}
                      >
                        {part.id}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Footer detail bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line bg-surface px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[13px] font-bold text-workshop">
                {activePart.id}
              </span>
              <span className="text-[14px] font-semibold text-ink">
                {activePart.name}
              </span>
              <span className="font-mono text-[12px] text-ink-muted">
                · {activePart.dimensionsText}
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              {activePart.orientationHint}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onLocateIn3D(activePart.index);
              onClose();
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-workshop px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>在 3D 模型上高亮定位</span>
          </button>
        </div>
      </div>
    </div>
  );
}
