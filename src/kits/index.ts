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

export const UPCOMING_KIT_SLOTS: UpcomingKitSlot[] = [];

export function getKitById(id: string): PropKitDefinition | undefined {
  return PROP_KITS.find((kit) => kit.id === id);
}
