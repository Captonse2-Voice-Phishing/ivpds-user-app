import { requireOptionalNativeModule, type NativeModule } from 'expo';

export type CallGuardStatus = {
  // Máy có vai trò "ứng dụng sàng lọc cuộc gọi" (Android 10 trở lên).
  supported: boolean;
  roleHeld: boolean;
  callLogGranted: boolean;
  notificationsEnabled: boolean;
};

export type CallGuardStoreName = 'settings' | 'private' | 'system';

export type PhoneCall = {
  number: string | null;
  // null khi không phải số điện thoại thường: số ẩn, đầu số ngắn.
  normalized: string | null;
  // Tên trong danh bạ, nếu có.
  name: string | null;
  at: number;
  durationSeconds: number;
  type: 'INCOMING' | 'OUTGOING' | 'MISSED' | 'REJECTED' | 'BLOCKED' | 'OTHER';
};

declare class CallGuardNativeModule extends NativeModule {
  getStatus(): CallGuardStatus;
  requestScreeningRole(): Promise<boolean>;
  getCallLog(limit: number): Promise<PhoneCall[]>;
  normalize(number: string): string | null;
  readStore(name: CallGuardStoreName): string | null;
  writeStore(name: CallGuardStoreName, json: string): void;
  // Số của cảnh báo người dùng vừa bấm; mỗi lần bấm chỉ trả về một lần.
  takeOpenedNumber(): string | null;
}

// null trên iOS, web và Expo Go: nơi gọi ẩn tính năng.
export const CallGuard = requireOptionalNativeModule<CallGuardNativeModule>('CallGuard');
