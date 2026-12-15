import { mobilePlatformKit } from './mobilePlatformKit';
import { precisionGridKit } from './precisionGridKit';
import type { PropKitDefinition, UpcomingKitSlot } from './types';

/**
 * 道具配置注册表（客户定制版：安徽祺胜）
 * 仅展示精准作业与移动平台两个道具；其余道具模块保留在仓库中，随时可恢复。
 */
export const PROP_KITS: PropKitDefinition[] = [
  precisionGridKit,
  mobilePlatformKit,
];

export const UPCOMING_KIT_SLOTS: UpcomingKitSlot[] = [];

export function getKitById(id: string): PropKitDefinition | undefined {
  return PROP_KITS.find((kit) => kit.id === id);
}
