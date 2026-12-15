import { complexInspectionKit } from './complexInspectionKit';
import { mobilePlatformKit } from './mobilePlatformKit';
import { precisionGridKit } from './precisionGridKit';
import { targetSearchKit } from './targetSearchKit';
import type { PropKitDefinition, UpcomingKitSlot } from './types';

/**
 * 道具配置注册表
 * 后续新增 C 类机器人竞赛道具时，只需新建对应 KitDefinition 模块并追加到此数组即可自动接入首页与 3D 工作台。
 */
export const PROP_KITS: PropKitDefinition[] = [
  precisionGridKit,
  mobilePlatformKit,
  targetSearchKit,
  complexInspectionKit,
];

/**
 * 后续扩展预留卡片位（用于在首页展示平台对新增组件的持续扩展能力）
 */
export const UPCOMING_KIT_SLOTS: UpcomingKitSlot[] = [
  {
    id: 'upcoming-prop-05',
    code: '组件 05',
    title: '后续竞赛道具 · 扩展位',
    category: '待接入组件',
    note: '复用统一浅色工坊视觉、爆炸拆解视图、局部特写镜头与零件高亮导览体系。',
  },
];

export function getKitById(id: string): PropKitDefinition | undefined {
  return PROP_KITS.find((kit) => kit.id === id);
}
