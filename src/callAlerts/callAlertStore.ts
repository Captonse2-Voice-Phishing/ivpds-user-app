import { create } from 'zustand';

import { CallGuard, type CallGuardStatus } from '../../modules/call-guard';
import { describeEntry, type BlockCategory } from '../constants/blockCategories';

// Cấu trúc `numbers: { số: { label } }` là phần module Android đọc khi có cuộc gọi tới:
// đổi tên trường thì phải sửa cả NumberMatcher.kt.
export interface PrivateEntry {
  label: string;
  categories: BlockCategory[];
  note: string;
  addedAt: string;
}

export interface SystemList {
  version: string;
  updatedAt: string;
  numbers: Record<string, { label: string }>;
}

interface Settings {
  // Người dùng đã bật cảnh báo trong ứng dụng; chỉ có tác dụng khi còn giữ vai trò sàng lọc cuộc gọi.
  alertsEnabled: boolean;
  // Tài khoản đang chia sẻ danh sách riêng của máy này; null là không chia sẻ.
  sharedBy: string | null;
  // Danh sách đã đổi nhưng chưa gửi được lên máy chủ.
  sharePending: boolean;
}

const DEFAULT_SETTINGS: Settings = { alertsEnabled: false, sharedBy: null, sharePending: false };

interface CallAlertState extends Settings {
  status: CallGuardStatus | null;
  privateNumbers: Record<string, PrivateEntry>;
  system: SystemList | null;
  // Đọc lại mọi thứ từ máy: lúc khởi động và khi quay lại từ Cài đặt.
  reload: () => void;
  setAlertsEnabled: (enabled: boolean) => void;
  setSharing: (change: Partial<Pick<Settings, 'sharedBy' | 'sharePending'>>) => void;
  savePrivate: (number: string, categories: BlockCategory[], note: string) => void;
  removePrivate: (number: string) => void;
  saveSystem: (system: SystemList) => void;
}

function read<T>(name: 'settings' | 'private' | 'system'): T | null {
  const raw = CallGuard?.readStore(name);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const useCallAlertStore = create<CallAlertState>((set, get) => {
  const writePrivate = (privateNumbers: Record<string, PrivateEntry>) => {
    CallGuard?.writeStore('private', JSON.stringify({ numbers: privateNumbers }));
    set({ privateNumbers });
    if (get().sharedBy) writeSettings({ sharePending: true });
  };
  const writeSettings = (change: Partial<Settings>) => {
    const { alertsEnabled, sharedBy, sharePending } = get();
    CallGuard?.writeStore('settings', JSON.stringify({ alertsEnabled, sharedBy, sharePending, ...change }));
    set(change);
  };

  return {
    status: null,
    ...DEFAULT_SETTINGS,
    privateNumbers: {},
    system: null,
    reload: () =>
      set({
        status: CallGuard?.getStatus() ?? null,
        ...DEFAULT_SETTINGS,
        ...read<Partial<Settings>>('settings'),
        privateNumbers: read<{ numbers: Record<string, PrivateEntry> }>('private')?.numbers ?? {},
        system: read<SystemList>('system'),
      }),
    setAlertsEnabled: (alertsEnabled) => writeSettings({ alertsEnabled }),
    setSharing: (change) => writeSettings(change),
    savePrivate: (number, categories, note) => {
      const current = get().privateNumbers;
      const entry: PrivateEntry = {
        label: describeEntry(categories, note),
        categories,
        note,
        addedAt: current[number]?.addedAt ?? new Date().toISOString(),
      };
      writePrivate({ ...current, [number]: entry });
    },
    removePrivate: (number) => {
      const next = { ...get().privateNumbers };
      delete next[number];
      writePrivate(next);
    },
    saveSystem: (system) => {
      CallGuard?.writeStore('system', JSON.stringify(system));
      set({ system });
    },
  };
});

// Cảnh báo đang thực sự chạy, không chỉ là công tắc đã bật.
export function alertsActive(state: CallAlertState): boolean {
  return Boolean(state.alertsEnabled && state.status?.roleHeld && state.status.notificationsEnabled);
}
