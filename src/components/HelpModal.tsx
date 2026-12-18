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
        className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[16px] font-bold text-ink">操作说明</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭说明"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:border-workshop hover:text-workshop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5 text-[13.5px]">
          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Mouse className="h-4 w-4 text-workshop" />
              <span>鼠标与触控</span>
            </div>
            <ul className="mt-2.5 space-y-2 text-ink-muted">
              <li className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span className="font-medium text-ink">左键拖动 / 单指滑</span>
                <span>旋转模型</span>
              </li>
              <li className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span className="font-medium text-ink">滚轮 / 双指捏合</span>
                <span>放大或缩小</span>
              </li>
              <li className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span className="font-medium text-ink">右键拖动 / 双指拖</span>
                <span>移动画面</span>
              </li>
              <li className="flex justify-between gap-4">
                <span className="font-medium text-ink">点击零件或编号</span>
                <span>查看对应装法</span>
              </li>
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Keyboard className="h-4 w-4 text-workshop" />
              <span>键盘快捷键</span>
            </div>
            <div className="mt-2.5 grid gap-2.5 text-[12.5px] min-[400px]:grid-cols-2">
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">切换步骤</span>
                <kbd className="font-mono font-semibold text-ink">← / →</kbd>
              </div>
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">播放 / 暂停</span>
                <kbd className="font-mono font-semibold text-ink">Space</kbd>
              </div>
              <div className="flex items-center justify-between rounded-md border border-line bg-surface-soft px-3 py-2">
                <span className="text-ink-muted">隐藏 / 显示底栏</span>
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
