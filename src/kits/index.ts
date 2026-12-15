import { mobilePlatformKit } from './mobilePlatformKit';
import { precisionGridKit } from './precisionGridKit';
import type { PropKitDefinition, UpcomingKitSlot } from './types';

/**
 * 道具配置注册表
 * 后续新增 C 类机器人竞赛道具时，只需新建对应 KitDefinition 模块并追加到此数组即可自动接入首页与 3D 工作台。
 */
export const PROP_KITS: PropKitDefinition[] = [
  precisionGridKit,
  mobilePlatformKit,
];

/**
 * 后续扩展预留卡片位（用于在首页展示平台对新增组件的持续扩展能力）
 */
export const UPCOMING_KIT_SLOTS: UpcomingKitSlot[] = [
  {
    id: 'upcoming-prop-03',
    code: '组件 03',
    title: '后续竞赛道具 · 扩展位 A',
    category: '待接入组件',
    note: '支持激光切割板件、机械传动机构或复合任务装置直接接入统一 3D 组装工作台。',
  },
  {
    id: 'upcoming-prop-04',
    code: '组件 04',
    title: '后续竞赛道具 · 扩展位 B',
    category: '待接入组件',
    note: '复用统一浅色工坊视觉、爆炸拆解视图、局部特写镜头与零件高亮导览体系。',
  },
];

export function getKitById(id: string): PropKitDefinition | undefined {
  return PROP_KITS.find((kit) => kit.id === id);
}
