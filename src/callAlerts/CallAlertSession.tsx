import { useEffect } from 'react';
import { AppState } from 'react-native';

import { CallGuard } from '../../modules/call-guard';
import { navigationRef } from '../navigation/navigationRef';
import { useCallAlertStore } from './callAlertStore';
import { pushSharedNumbers } from './shareBlacklist';
import { syncSystemNumbers } from './syncSystemNumbers';

// Người dùng vừa bấm một cảnh báo cuộc gọi: mở Tra cứu với số đó.
function openAlertedNumber() {
  const phoneNumber = CallGuard?.takeOpenedNumber();
  if (phoneNumber) navigationRef.navigate('Main', { screen: 'Lookup', params: { phoneNumber } });
}

// Chỉ tồn tại khi đã đăng nhập: giữ danh sách trên máy luôn mới và xử lý việc bấm vào cảnh báo.
export function CallAlertSession() {
  useEffect(() => {
    if (!CallGuard) return;
    const { reload } = useCallAlertStore.getState();
    reload();
    // Lỗi mạng thì dùng bản đang có trên máy; lần mở sau sẽ thử lại.
    syncSystemNumbers({ force: true }).catch(() => undefined);

    pushSharedNumbers().catch(() => undefined);
    // Thêm, sửa, xóa số trong danh sách riêng: gửi ngay nếu đang chia sẻ.
    const stopWatching = useCallAlertStore.subscribe((state, previous) => {
      const changed = state.privateNumbers !== previous.privateNumbers || !previous.sharePending;
      if (state.sharePending && changed) pushSharedNumbers().catch(() => undefined);
    });

    // Bấm cảnh báo luôn đưa ứng dụng trở lại tiền cảnh, kể cả khi đang mở sẵn.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      reload();
      openAlertedNumber();
      pushSharedNumbers().catch(() => undefined);
      syncSystemNumbers({ force: false }).catch(() => undefined);
    });
    let removeReady = () => {};
    if (navigationRef.isReady()) openAlertedNumber();
    else removeReady = navigationRef.addListener('ready', openAlertedNumber);

    return () => {
      subscription.remove();
      stopWatching();
      removeReady();
    };
  }, []);

  return null;
}
