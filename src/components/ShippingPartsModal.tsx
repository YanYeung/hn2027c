import { CheckCircle2, PackageCheck, X } from 'lucide-react';

interface ShippingPartsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShippingItemSpec {
  code: string;
  name: string;
  qty: string;
  spec: string;
  usage: string;
  image?: string;
  imageAlt?: string;
}

const SHIPPING_ITEMS: ShippingItemSpec[] = [
  {
    code: 'P1 / P2',
    name: '1.5m 两节拼接标志杆',
    qty: '2 根（共 4 节 75cm）',
    spec: '单节 75 cm · 中部黑色螺纹拧紧拼接 · 组装总高 1.5 m',
    usage: '作为障碍左右两根竖杆，底端垂直插入半圆配重底座中。',
    image: '/assets/aistudio/image_9458000a.png',
    imageAlt: '1.5米两节拼接式标志杆实物图（75cm×2）',
  },
  {
    code: 'H1',
    name: '1m 整根标志杆（横杆）',
    qty: '1 根',
    spec: '长度 1000 mm（1 m）· Ø25 mm 黄色 PVC 圆杆',
    usage: '通过上部 2 个卡扣水平架设于双竖杆顶端，有效跨距约 800 mm，两端各余约 100 mm。',
    image: '/assets/aistudio/image_91293a3b.png',
    imageAlt: '1米标志杆实物图',
  },
  {
    code: 'B1 / B2',
    name: '黄色半圆配重底座',
    qty: '2 个',
    spec: '标准半球形配重底座 · 顶部居中 Ø25 mm 插孔',
    usage: '支撑两根 1.5 m 竖杆；室内平整场地建议从底部注水或灌沙增重防倾倒。',
    image: '/assets/aistudio/image_85aa74a4.png',
    imageAlt: '黄色半圆底座实物图',
  },
  {
    code: 'C1 / C2',
    name: '360° 万向旋转卡扣',
    qty: '4 个',
    spec: '上部 2 个固定 1 m 横杆（C1）· 下部 2 个夹持圆环（C2）',
    usage: '内置旋转结构，既可 90° 十字固定横杆，也可夹持圆环实现水平 / 垂直无级翻转。',
    image: '/assets/aistudio/image_6cdaab35.png',
    imageAlt: '黑色万向旋转卡扣实物图',
  },
];

export function ShippingPartsModal({
  open,
  onClose,
}: ShippingPartsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipping-parts-modal-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line-strong bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-workshop/25 bg-workshop-pale text-workshop">
              <PackageCheck className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="shipping-parts-modal-title"
                className="text-[16px] font-bold text-ink"
              >
                复杂巡检道具 · 发货清单与实物对照
              </h2>
              <p className="font-mono text-[11.5px] text-ink-muted">
                发货合计：1 根 1m 杆 · 2 根 1.5m 两节拼接杆 · 2 个半圆底座 · 4 个卡扣 · 1 个 Ø700mm 圆环
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭发货清单窗口"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {/* 4 Real Product Photo Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SHIPPING_ITEMS.map((item) => (
              <div
                key={item.code}
                className="flex flex-col overflow-hidden rounded-lg border border-line bg-bench"
              >
                <div className="relative flex h-48 items-center justify-center border-b border-line bg-white p-3">
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.imageAlt ?? item.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                  <span className="absolute top-2.5 left-2.5 rounded border border-workshop/30 bg-workshop-pale px-2 py-0.5 font-mono text-[11px] font-bold text-workshop">
                    {item.code}
                  </span>
                  <span className="absolute top-2.5 right-2.5 rounded border border-line-strong bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    {item.qty}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <h3 className="text-[14px] font-bold text-ink">
                    {item.name}
                  </h3>
                  <div className="mt-1 font-mono text-[11.5px] text-workshop">
                    {item.spec}
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                    {item.usage}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 5th Item: Ø700mm Hoop + Competition Spec Summary */}
          <div className="mt-4 flex flex-col gap-4 rounded-lg border border-line bg-bench p-4 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-md border border-line bg-white p-2">
              <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r="30"
                  fill="none"
                  stroke="#e03a2e"
                  strokeWidth="6"
                />
                <rect x="35" y="67" width="10" height="6" rx="1" fill="#1e2327" />
                <line
                  x1="12"
                  y1="40"
                  x2="68"
                  y2="40"
                  stroke="#006d5b"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                />
                <text
                  x="40"
                  y="36"
                  textAnchor="middle"
                  fill="#006d5b"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Ø700mm
                </text>
              </svg>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-workshop/30 bg-workshop-pale px-2 py-0.5 font-mono text-[11px] font-bold text-workshop">
                  R1
                </span>
                <h3 className="text-[14.5px] font-bold text-ink">
                  Ø700mm 标准体育训练圆环
                </h3>
                <span className="rounded border border-line-strong bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                  1 个
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                直径约 700 mm，通过左右 2 个旋转卡扣（C2）夹持安装于双竖杆之间。垂直架设时圆环最高点与顶部横杆底部间距约 500 mm；借助旋转卡扣可随时在垂直（0°）与水平（90°）姿态间调节。
              </p>
            </div>
          </div>

          {/* Competition Rule Quick Check */}
          <div className="mt-4 rounded-lg border border-workshop/25 bg-workshop-pale/60 px-4 py-3 text-[12.5px] text-ink">
            <div className="flex items-center gap-1.5 font-semibold text-workshop">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>赛场搭建关键尺寸复核</span>
            </div>
            <ul className="mt-1.5 grid grid-cols-1 gap-1.5 text-ink-muted sm:grid-cols-2">
              <li>• 竖杆高度：2 根 1.5 m（75 cm × 2 节拼接）带半圆底座</li>
              <li>• 顶部横杆：发货 1 m 标志杆，双竖杆跨距约 800 mm</li>
              <li>• 圆环直径：约 700 mm，支持水平 / 垂直角度调节</li>
              <li>• 核心净距：圆环最高点与横杆底部间距约 500 mm</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
