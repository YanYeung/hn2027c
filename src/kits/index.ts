import { complexInspectionKit } from './complexInspectionKit';
import { mobilePlatformKit } from './mobilePlatformKit';
import { precisionGridKit } from './precisionGridKit';
import { targetSearchKit } from './targetSearchKit';
import type { PropKitDefinition, UpcomingKitSlot } from './types';

// 安徽祺胜客户版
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
