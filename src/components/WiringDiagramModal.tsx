import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export type WiringDiagramView = 'full' | 'motor' | 'endstop';

interface WiringDiagramModalProps {
  open: boolean;
  initialView?: WiringDiagramView;
  onClose: () => void;
}

const VIEW_CONFIG: Record<
  WiringDiagramView,
  {
    label: string;
    vb: [number, number, number, number];
    title: string;
    desc: string;
  }
> = {
  full: {
    label: '主控盒全景',
    vb: [0, 0, 680, 440],
    title: '主控盒全景接线总览',
    desc: '点击上方特写标签，或直接点击图中的青绿色虚线热区，即可无损放大核对步进电机 4Pin 线序与 X- 限位开关 2Pin 插座极性。',
  },
  motor: {
    label: '特写：步进电机（红线朝上）',
    vb: [118, 52, 345, 195],
    title: '特写：X 轴步进电机 4Pin 接口（务必红线朝上）',
    desc: '插头位于主控盒左上角银色散热片右侧。四根线自上而下必须依次为：1. 红（最上方，靠近复位键）→ 2. 蓝 → 3. 绿 → 4. 黑。',
  },
  endstop: {
    label: '特写：X- 限位（红接白座）',
    vb: [392, 95, 285, 265],
    title: '特写：X- 微动限位开关 2Pin 接口（红接白座，黑接黑座）',
    desc: '在右侧 END STOPS 双列排针区定位最底行 X- 槽位：红色线必须对应内侧白色插座（信号端），黑色线对应外侧黑色插座（GND 端）。',
  },
};

export function WiringDiagramModal({
  open,
  initialView = 'full',
  onClose,
}: WiringDiagramModalProps) {
  const [view, setView] = useState<WiringDiagramView>(initialView);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const currentVbRef = useRef<[number, number, number, number]>([
    ...VIEW_CONFIG[initialView].vb,
  ]);

  // Smoothly interpolate SVG viewBox whenever active view changes
  useEffect(() => {
    if (!open) return;
    const target = VIEW_CONFIG[view].vb;
    let rafId = 0;

    const animate = () => {
      const cur = currentVbRef.current;
      let done = true;
      for (let i = 0; i < 4; i++) {
        const diff = target[i] - cur[i];
        if (Math.abs(diff) > 0.35) {
          cur[i] += diff * 0.16;
          done = false;
        } else {
          cur[i] = target[i];
        }
      }
      if (svgRef.current) {
        svgRef.current.setAttribute(
          'viewBox',
          cur.map((v) => v.toFixed(1)).join(' ')
        );
      }
      if (!done) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    rafId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, view]);

  if (!open) return null;

  const activeInfo = VIEW_CONFIG[view];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="主控盒高清俯视接线图解"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-[16px] font-bold text-ink">
              主控盒高清俯视接线图解
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              主控盒接口 · 步进电机 4Pin 与 X- 限位 2Pin 防呆线序对照
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭接线图解"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* View Switcher Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-soft px-5 py-2.5">
          {(['full', 'motor', 'endstop'] as WiringDiagramView[]).map((key) => {
            const active = view === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`rounded-md border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  active
                    ? 'border-workshop bg-workshop text-white'
                    : 'border-line-strong bg-surface text-ink hover:border-workshop hover:text-workshop'
                }`}
              >
                {VIEW_CONFIG[key].label}
              </button>
            );
          })}
        </div>

        {/* Interactive Zoomable SVG Diagram */}
        <div className="workshop-dot-grid flex-1 overflow-auto p-4 sm:p-5">
          <div className="mx-auto max-w-3xl rounded-lg border border-line bg-surface p-3 shadow-xs">
            <svg
              ref={svgRef}
              viewBox={VIEW_CONFIG[initialView].vb.join(' ')}
              className="h-auto max-h-[430px] w-full select-none"
            >
              <defs>
                <linearGradient id="modalHeatsink" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e2e8f0" />
                  <stop offset="50%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
              </defs>

              {/* White 3D-printed controller enclosure */}
              <rect
                x="36"
                y="24"
                width="528"
                height="392"
                rx="16"
                fill="#f1f4ef"
                stroke="#c4d0c7"
                strokeWidth="3.5"
              />
              <rect
                x="48"
                y="36"
                width="504"
                height="368"
                rx="10"
                fill="#ffffff"
                stroke="#dce2da"
                strokeWidth="2"
              />

              {/* Red CNC Shield V3 PCB */}
              <rect
                x="64"
                y="50"
                width="472"
                height="340"
                rx="8"
                fill="#b91c1c"
                stroke="#7f1d1d"
                strokeWidth="2"
              />

              {/* Top & bottom solder pads */}
              <g fill="#e2e8f0" stroke="#991b1b" strokeWidth="1">
                {Array.from({ length: 20 }, (_, i) => (
                  <circle key={`t-${i}`} cx={110 + i * 18} cy={64} r={3.5} />
                ))}
                {Array.from({ length: 8 }, (_, i) => (
                  <circle key={`b1-${i}`} cx={146 + i * 18} cy={376} r={3.5} />
                ))}
                {Array.from({ length: 8 }, (_, i) => (
                  <circle key={`b2-${i}`} cx={326 + i * 18} cy={376} r={3.5} />
                ))}
              </g>

              {/* Top-left Reset Button */}
              <rect
                x="80"
                y="66"
                width="22"
                height="22"
                rx="3"
                fill="#334155"
                stroke="#94a3b8"
                strokeWidth="1.5"
              />
              <circle cx="91" cy="77" r="5.5" fill="#0f172a" />
              <text
                x="106"
                y="81"
                fill="#fca5a5"
                fontSize="9.5"
                fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                fontWeight="700"
              >
                复位键
              </text>

              {/* Bottom-left Blue 12-36V Power Terminal */}
              <rect
                x="74"
                y="295"
                width="44"
                height="58"
                rx="4"
                fill="#0284c7"
                stroke="#0369a1"
                strokeWidth="2"
              />
              <circle
                cx="96"
                cy="312"
                r="7"
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <line
                x1="91"
                y1="312"
                x2="101"
                y2="312"
                stroke="#334155"
                strokeWidth="2"
              />
              <circle
                cx="96"
                cy="336"
                r="7"
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <line
                x1="91"
                y1="336"
                x2="101"
                y2="336"
                stroke="#334155"
                strokeWidth="2"
              />
              <text
                x="72"
                y="368"
                fill="#ffffff"
                fontSize="9.5"
                fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                fontWeight="700"
              >
                8.4V电源
              </text>
              <text x="122" y="316" fill="#fef08a" fontSize="11" fontWeight="bold">
                +
              </text>
              <text x="122" y="340" fill="#ffffff" fontSize="11" fontWeight="bold">
                -
              </text>

              {/* Empty Y, Z, A Driver Sockets + Green Capacitors */}
              <rect
                x="315"
                y="94"
                width="12"
                height="104"
                fill="#eab308"
                stroke="#a16207"
                strokeWidth="1"
              />
              <rect
                x="382"
                y="94"
                width="12"
                height="104"
                fill="#eab308"
                stroke="#a16207"
                strokeWidth="1"
              />
              <circle
                cx="355"
                cy="146"
                r="19"
                fill="#15803d"
                stroke="#052e16"
                strokeWidth="2"
              />
              <text
                x="355"
                y="150"
                textAnchor="middle"
                fill="#dcfce7"
                fontSize="10"
                fontWeight="700"
              >
                Y
              </text>

              <rect
                x="148"
                y="242"
                width="12"
                height="104"
                fill="#eab308"
                stroke="#a16207"
                strokeWidth="1"
              />
              <rect
                x="215"
                y="242"
                width="12"
                height="104"
                fill="#eab308"
                stroke="#a16207"
                strokeWidth="1"
              />
              <circle
                cx="188"
                cy="294"
                r="19"
                fill="#15803d"
                stroke="#052e16"
                strokeWidth="2"
              />
              <text
                x="188"
                y="298"
                textAnchor="middle"
                fill="#dcfce7"
                fontSize="10"
                fontWeight="700"
              >
                Z
              </text>

              <rect
                x="315"
                y="242"
                width="12"
                height="104"
                fill="#dc2626"
                stroke="#7f1d1d"
                strokeWidth="1"
              />
              <rect
                x="382"
                y="242"
                width="12"
                height="104"
                fill="#dc2626"
                stroke="#7f1d1d"
                strokeWidth="1"
              />
              <circle
                cx="355"
                cy="294"
                r="19"
                fill="#15803d"
                stroke="#052e16"
                strokeWidth="2"
              />
              <text
                x="355"
                y="298"
                textAnchor="middle"
                fill="#dcfce7"
                fontSize="10"
                fontWeight="700"
              >
                A
              </text>

              {/* Hotspot 1: X-Axis A4988 Driver + 4Pin Stepper Motor Plug */}
              <g
                onClick={() => setView('motor')}
                className="cursor-pointer transition-opacity hover:opacity-95"
              >
                <rect
                  x="136"
                  y="84"
                  width="166"
                  height="130"
                  rx="8"
                  fill="rgba(0, 109, 91, 0.22)"
                  stroke="#e7f4ee"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                />

                {/* A4988 Red Board */}
                <rect
                  x="146"
                  y="94"
                  width="92"
                  height="108"
                  rx="4"
                  fill="#dc2626"
                  stroke="#fca5a5"
                  strokeWidth="1.5"
                />
                <text
                  x="151"
                  y="108"
                  fill="#ffffff"
                  fontSize="8.5"
                  fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                  fontWeight="700"
                >
                  使能
                </text>
                <text
                  x="151"
                  y="183"
                  fill="#ffffff"
                  fontSize="8"
                  fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                  fontWeight="700"
                >
                  脉冲
                </text>
                <text
                  x="151"
                  y="195"
                  fill="#ffffff"
                  fontSize="8"
                  fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                  fontWeight="700"
                >
                  方向
                </text>
                <text
                  x="214"
                  y="195"
                  fill="#ffffff"
                  fontSize="8"
                  fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                >
                  地线
                </text>
                <text
                  x="146"
                  y="220"
                  fill="#fef08a"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  X 轴接口区
                </text>

                {/* Silver Finned Heatsink */}
                <rect
                  x="164"
                  y="118"
                  width="54"
                  height="52"
                  rx="3"
                  fill="url(#modalHeatsink)"
                  stroke="#64748b"
                  strokeWidth="1.5"
                />
                <line x1="164" y1="128" x2="218" y2="128" stroke="#64748b" strokeWidth="1.5" />
                <line x1="164" y1="138" x2="218" y2="138" stroke="#64748b" strokeWidth="1.5" />
                <line x1="164" y1="148" x2="218" y2="148" stroke="#64748b" strokeWidth="1.5" />
                <line x1="164" y1="158" x2="218" y2="158" stroke="#64748b" strokeWidth="1.5" />

                {/* Potentiometer */}
                <circle
                  cx="193"
                  cy="186"
                  r="7.5"
                  fill="#cbd5e1"
                  stroke="#475569"
                  strokeWidth="1.5"
                />
                <line x1="189" y1="186" x2="197" y2="186" stroke="#334155" strokeWidth="2" />
                <line x1="193" y1="182" x2="193" y2="190" stroke="#334155" strokeWidth="2" />

                {/* 4Pin White Motor Plug */}
                <rect
                  x="250"
                  y="106"
                  width="34"
                  height="84"
                  rx="4"
                  fill="#ffffff"
                  stroke="#94a3b8"
                  strokeWidth="2"
                />
                <rect x="258" y="114" width="18" height="12" rx="2" fill="#e2e8f0" />
                <rect x="258" y="132" width="18" height="12" rx="2" fill="#e2e8f0" />
                <rect x="258" y="150" width="18" height="12" rx="2" fill="#e2e8f0" />
                <rect x="258" y="168" width="18" height="12" rx="2" fill="#e2e8f0" />

                {/* 4 Colored Motor Wires: Red (Top) -> Blue -> Green -> Black (Bottom) */}
                <path
                  d="M 272 120 C 315 120, 345 55, 435 38"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M 272 138 C 320 138, 353 68, 440 50"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M 272 156 C 325 156, 361 81, 445 62"
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M 272 174 C 330 174, 369 94, 450 74"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="6"
                  strokeLinecap="round"
                />

                {/* Workshop Teal Callout */}
                <rect x="292" y="88" width="90" height="22" rx="4" fill="#006d5b" />
                <text
                  x="337"
                  y="102"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                >
                  红线朝最上方!
                </text>
              </g>

              {/* Hotspot 2: END STOPS Dual Header (X- 2Pin Limit Switch) */}
              <g
                onClick={() => setView('endstop')}
                className="cursor-pointer transition-opacity hover:opacity-95"
              >
                <rect
                  x="414"
                  y="100"
                  width="114"
                  height="245"
                  rx="8"
                  fill="rgba(0, 109, 91, 0.22)"
                  stroke="#e7f4ee"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                />

                <text
                  x="432"
                  y="214"
                  fill="#ffffff"
                  fontSize="11"
                  fontFamily="Noto Sans SC, PingFang SC, sans-serif"
                  fontWeight="700"
                  transform="rotate(-90 432 214)"
                >
                  限位接口区
                </text>

                <g
                  fill="#ffffff"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                  textAnchor="end"
                >
                  <text x="466" y="124">Z+</text>
                  <text x="466" y="148">Z-</text>
                  <text x="466" y="172">Y+</text>
                  <text x="466" y="196">Y-</text>
                  <text x="466" y="220">X+</text>
                  <text x="466" y="246" fill="#fef08a" fontSize="13">
                    X-
                  </text>
                  <text x="466" y="280" fontSize="8.5" fill="#fca5a5" fontFamily="Noto Sans SC, PingFang SC, sans-serif">主轴使能</text>
                  <text x="466" y="302" fontSize="8.5" fill="#fca5a5" fontFamily="Noto Sans SC, PingFang SC, sans-serif">主轴方向</text>
                  <text x="466" y="324" fontSize="8.5" fill="#fca5a5" fontFamily="Noto Sans SC, PingFang SC, sans-serif">冷却控制</text>
                </g>

                {/* Inner White Socket Row (Signal) */}
                <rect
                  x="474"
                  y="110"
                  width="16"
                  height="224"
                  rx="2"
                  fill="#ffffff"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />
                {/* Outer Black Socket Row (GND) */}
                <rect
                  x="492"
                  y="110"
                  width="16"
                  height="224"
                  rx="2"
                  fill="#1e293b"
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />

                {/* Unoccupied Pin Dots */}
                <g fill="#94a3b8">
                  {[120, 144, 168, 192, 216, 276, 298, 320].map((py) => (
                    <g key={py}>
                      <circle cx="482" cy={py} r="2.5" />
                      <circle cx="500" cy={py} r="2.5" />
                    </g>
                  ))}
                </g>

                {/* X- 2Pin White Plug Seated */}
                <rect
                  x="470"
                  y="230"
                  width="44"
                  height="24"
                  rx="3"
                  fill="#ffffff"
                  stroke="#006d5b"
                  strokeWidth="2.5"
                />
                {/* Red wire -> Inner White Socket */}
                <path
                  d="M 482 248 C 482 320, 488 370, 505 425"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                {/* Black wire -> Outer Black Socket */}
                <path
                  d="M 500 248 C 500 320, 508 370, 525 425"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />

                {/* Callout Badge */}
                <rect x="524" y="224" width="144" height="46" rx="6" fill="#1c2825" />
                <text x="534" y="243" fill="#fef08a" fontSize="10.5" fontWeight="700">
                  X- 限位开关接口
                </text>
                <text x="534" y="260" fill="#ffffff" fontSize="9.5">
                  红线→白座 · 黑线→黑座
                </text>
                <line x1="514" y1="242" x2="524" y2="242" stroke="#1c2825" strokeWidth="2" />
              </g>
            </svg>
          </div>

          {/* Active View Explanation + Key Pinout Reference */}
          <div className="mx-auto mt-4 max-w-3xl space-y-3">
            <div className="rounded-lg border border-line bg-surface p-4">
              <h3 className="text-[14px] font-bold text-ink">
                {activeInfo.title}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {activeInfo.desc}
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-amber-ink/20 bg-amber-soft px-4 py-3 text-[12.5px] text-amber-ink">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                通电前请务必确认：步进电机 4Pin 插头在 X 轴且红线朝上（红/蓝/绿/黑），限位开关 2Pin 插头在 X- 且红接白座、黑接黑座，所有插头已垂直插紧。
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-line bg-surface px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-workshop px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark"
          >
            关闭图解
          </button>
        </div>
      </div>
    </div>
  );
}
