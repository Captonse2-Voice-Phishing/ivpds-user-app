import { CallGuard } from '../../modules/call-guard';
import { shareNumbers } from '../api/blacklist';
import { useSessionStore } from '../auth/sessionStore';
import { useCallAlertStore } from './callAlertStore';

// Giới hạn của backend cho mỗi tài khoản; quá thì chia sẻ những số thêm gần đây nhất.
export const MAX_SHARED_NUMBERS = 200;

let running: Promise<void> | null = null;

// Gửi phần còn chờ lên máy chủ. Chỉ gửi số và danh mục, không gửi ghi chú. Không làm gì nếu không có thay đổi, hoặc
// người đang đăng nhập không phải người đã bật chia sẻ. Lỗi thì phần chờ được giữ lại cho lần sau.
export function pushSharedNumbers(): Promise<void> {
  running ??= push().finally(() => {
    running = null;
  });
  return running;
}

async function push(): Promise<void> {
  for (;;) {
    const { sharedBy, sharePending, privateNumbers } = useCallAlertStore.getState();
    const userId = useSessionStore.getState().user?.id;
    if (!CallGuard || !sharePending || !userId || sharedBy !== userId) return;
    await shareNumbers(
      Object.entries(privateNumbers)
        .sort(([, a], [, b]) => b.addedAt.localeCompare(a.addedAt))
        .slice(0, MAX_SHARED_NUMBERS)
        .map(([phoneNumber, entry]) => ({ phoneNumber, categories: entry.categories })),
    );
    // Danh sách đổi trong lúc đang gửi: gửi lại bản mới.
    if (useCallAlertStore.getState().privateNumbers === privateNumbers) {
      useCallAlertStore.getState().setSharing({ sharePending: false });
      return;
    }
  }
}

// Thôi chia sẻ và xóa phần đã chia sẻ trên máy chủ. Xóa không được thì vẫn coi là đang chia sẻ.
export async function stopSharing(): Promise<void> {
  await running?.catch(() => undefined);
  await shareNumbers([]);
  useCallAlertStore.getState().setSharing({ sharedBy: null, sharePending: false });
}
