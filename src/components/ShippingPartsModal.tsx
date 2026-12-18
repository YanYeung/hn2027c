import { PackageCheck, X } from 'lucide-react';

interface ShippingPartsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShippingItemSpec {
  code: string;
  name: string;
  qty: string;
  usage: string;
  image?: string;
  imageAlt?: string;
}

const SHIPPING_ITEMS: ShippingItemSpec[] = [
  {
    code: 'P1 / P2',
    name: '两节拼接竖杆',
    qty: '2 根（4 节）',
    usage: '两节通过中间螺纹拧紧拼成竖杆，再垂直插进底座。',
    image: '/assets/aistudio/image_9458000a.png',
    imageAlt: '两节拼接竖杆实物图',
  },
  {
    code: 'H1',
    name: '顶部横杆',
    qty: '1 根',
    usage: '整根黄色短杆，用上方 2 个卡扣横向架在两根竖杆顶上。',
    image: '/assets/aistudio/image_91293a3b.png',
    imageAlt: '顶部横杆实物图',
  },
  {
    code: 'B1 / B2',
    name: '半圆底座',
    qty: '2 个',
    usage: '用来插立两根竖杆，建议先灌水或灌沙配重防止倾倒。',
    image: '/assets/aistudio/image_85aa74a4.png',
    imageAlt: '黄色半圆底座实物图',
  },
  {
    code: 'C1 / C2',
    name: '旋转卡扣',
    qty: '4 个',
    usage: '上面 2 个用来固定横杆，下面 2 个用来夹住红圆环并旋转调角度。',
    image: '/assets/aistudio/image_6cdaab35.png',
    imageAlt: '黑色旋转卡扣实物图',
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
        className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line-strong bg-surface shadow-xl lg:max-h-[90vh]"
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
                配件实物对照
              </h2>
              <p className="text-[12.5px] text-ink-muted">
                对照实物照片认清各配件再开始组装
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配件对照窗口"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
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
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                    {item.usage}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 5th Item: Red Hoop */}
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
                <text
                  x="40"
                  y="43"
                  textAnchor="middle"
                  fill="#006d5b"
                  fontSize="10"
                  fontWeight="700"
                >
                  红圆环
                </text>
              </svg>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-workshop/30 bg-workshop-pale px-2 py-0.5 font-mono text-[11px] font-bold text-workshop">
                  R1
                </span>
                <h3 className="text-[14.5px] font-bold text-ink">
                  红色圆环
                </h3>
                <span className="rounded border border-line-strong bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                  1 个
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                由下部 2 个旋转卡扣夹在门框中间，竖直时顶部距横杆约 50cm，可随时翻转为竖直或水平方向。
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
