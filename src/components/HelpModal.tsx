import { Keyboard, Mouse, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="3D 交互操作说明"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[16px] font-bold text-ink">3D 工作台操作说明</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭说明"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-[13.5px]">
          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Mouse className="h-4 w-4 text-workshop" />
              <span>鼠标与触控操作</span>
            </div>
            <ul className="mt-2.5 space-y-2 text-ink-muted">
              <li className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span className="font-medium text-ink">左键拖拽 / 单指滑动</span>
                <span>360° 旋转查看模型</span>
              </li>
              <li className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span className="font-medium text-ink">滚轮缩放 / 双指捏合</span>
                <span>放大或缩小视图比例</span>
              </li>
              <li className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span className="font-medium text-ink">右键拖拽 / 双指拖动</span>
                <span>平移视角中心位置</span>
              </li>
              <li className="flex justify-between gap-4">
                <span className="font-medium text-ink">点击零件或 3D 编号</span>
                <span>联动高亮零件并查看说明</span>
              </li>
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Keyboard className="h-4 w-4 text-workshop" />
              <span>键盘快捷键</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 text-[12.5px]">
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">上一步 / 下一步</span>
                <kbd className="font-mono font-semibold text-ink">← / →</kbd>
              </div>
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">播放 / 暂停动画</span>
                <kbd className="font-mono font-semibold text-ink">Space</kbd>
              </div>
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">收起 / 展开控制栏</span>
                <kbd className="font-mono font-semibold text-ink">H</kbd>
              </div>
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">返回全景 / 关闭弹窗</span>
                <kbd className="font-mono font-semibold text-ink">Esc</kbd>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-line bg-surface-soft px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-workshop px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-workshop-dark"
          >
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}
