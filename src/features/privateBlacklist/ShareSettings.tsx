import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Text } from 'react-native';

import { getSharedCount } from '../../api/blacklist';
import { queryKeys } from '../../api/queryKeys';
import { useSessionStore } from '../../auth/sessionStore';
import { useCallAlertStore } from '../../callAlerts/callAlertStore';
import { MAX_SHARED_NUMBERS, pushSharedNumbers, stopSharing } from '../../callAlerts/shareBlacklist';
import { Button, Card, Notice } from '../../components';
import { typography } from '../../theme';
import { SwitchRow } from '../profile/SettingRows';

// Công tắc chia sẻ ẩn danh danh sách đen riêng. Mặc định tắt và gắn với tài khoản đã bật nó.
export function ShareSettings() {
  const queryClient = useQueryClient();
  const userId = useSessionStore((state) => state.user?.id);
  const sharing = useCallAlertStore((state) => userId !== undefined && state.sharedBy === userId);
  const pending = useCallAlertStore((state) => state.sharePending);
  const total = useCallAlertStore((state) => Object.keys(state.privateNumbers).length);
  const setSharing = useCallAlertStore((state) => state.setSharing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Đang tắt trên máy này nhưng tài khoản vẫn còn số đã chia sẻ từ trước (cài lại ứng dụng, đổi máy).
  const leftover = useQuery({ queryKey: queryKeys.blacklist.shared, queryFn: getSharedCount, enabled: !sharing });
  const leftoverCount = sharing ? 0 : (leftover.data ?? 0);

  const start = async () => {
    if (!userId) return;
    setSharing({ sharedBy: userId, sharePending: true });
    setBusy(true);
    setError(null);
    // Lỗi thì phần chờ được tự gửi lại khi mở ứng dụng; dòng nhắc bên dưới cho biết điều đó.
    await pushSharedNumbers().catch(() => undefined);
    setBusy(false);
  };

  const stop = async () => {
    setBusy(true);
    setError(null);
    try {
      await stopSharing();
      queryClient.setQueryData(queryKeys.blacklist.shared, 0);
    } catch {
      setError('Chưa gỡ được phần đã chia sẻ. Hãy kiểm tra mạng rồi thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (enabled: boolean) => {
    if (!enabled) {
      void stop();
      return;
    }
    Alert.alert(
      'Chia sẻ danh sách đen',
      'Khi người khác tra cứu một số trong danh sách của bạn, họ sẽ thấy có người dùng đã đưa số này vào danh sách ' +
        'đen và danh mục được chọn. Họ không biết đó là bạn.\n\n' +
        'Số điện thoại và danh mục được gửi lên máy chủ. Ghi chú của bạn thì không. Tắt chia sẻ là xóa phần đã gửi.',
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Chia sẻ', onPress: () => void start() },
      ],
    );
  };

  return (
    <Card>
      <SwitchRow label="Chia sẻ ẩn danh danh sách này" value={sharing} onChange={toggle} disabled={busy} />
      <Text style={typography.small}>
        {sharing
          ? 'Người khác tra cứu các số này sẽ thấy danh mục bạn chọn, không thấy ghi chú hay tên bạn.'
          : 'Giúp người khác nhận ra số đáng ngờ khi họ tra cứu.'}
      </Text>
      {sharing && total > MAX_SHARED_NUMBERS ? (
        <Text style={typography.small}>Chỉ chia sẻ {MAX_SHARED_NUMBERS} số thêm gần đây nhất.</Text>
      ) : null}
      {sharing && pending && !busy ? (
        <Notice tone="warning" message="Có thay đổi chưa gửi được. Ứng dụng sẽ tự gửi lại khi có mạng." />
      ) : null}
      {leftoverCount > 0 ? (
        <>
          <Notice message={`Tài khoản của bạn vẫn đang chia sẻ ${leftoverCount} số từ trước.`} />
          <Button title="Gỡ phần đã chia sẻ" variant="secondary" onPress={() => void stop()} loading={busy} />
        </>
      ) : null}
      {error ? <Notice tone="danger" message={error} /> : null}
    </Card>
  );
}
