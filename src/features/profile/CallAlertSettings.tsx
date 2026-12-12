import { useState } from 'react';
import { Alert, Linking, PermissionsAndroid, Platform, Text } from 'react-native';

import { CallGuard } from '../../../modules/call-guard';
import { useCallAlertStore } from '../../callAlerts/callAlertStore';
import { syncSystemNumbers } from '../../callAlerts/syncSystemNumbers';
import { Button, Notice } from '../../components';
import { typography } from '../../theme';
import { formatDateTime } from '../../utils/format';
import { SwitchRow } from './SettingRows';

// Công tắc cảnh báo cuộc gọi đến, trạng thái quyền và thời điểm cập nhật danh sách chung.
export function CallAlertSettings() {
  const status = useCallAlertStore((state) => state.status);
  const alertsEnabled = useCallAlertStore((state) => state.alertsEnabled);
  const system = useCallAlertStore((state) => state.system);
  const setAlertsEnabled = useCallAlertStore((state) => state.setAlertsEnabled);
  const reload = useCallAlertStore((state) => state.reload);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!CallGuard || !status) return null;
  if (!status.supported) {
    return <Text style={typography.small}>Cảnh báo cuộc gọi đến cần Android 10 trở lên.</Text>;
  }
  const guard = CallGuard;

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      // Android 13+: thông báo là quyền phải xin. Bị từ chối thì vẫn đi tiếp, lời nhắc bên dưới chỉ cách bật.
      if (Platform.OS === 'android' && Platform.Version >= 33 && !status.notificationsEnabled) {
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      }
      const held = status.roleHeld || (await guard.requestScreeningRole());
      setAlertsEnabled(held);
      if (!held) setMessage('Chưa bật được: hãy chọn IVPDS làm ứng dụng nhận diện số gọi đến.');
      else syncSystemNumbers({ force: true }).catch(() => undefined);
    } catch {
      setMessage('Không mở được phần cài đặt của Android. Hãy thử lại.');
    } finally {
      reload();
      setBusy(false);
    }
  };

  const toggle = (enabled: boolean) => {
    if (!enabled) {
      setAlertsEnabled(false);
      return;
    }
    if (status.roleHeld && status.notificationsEnabled) {
      void turnOn();
      return;
    }
    Alert.alert(
      'Cảnh báo cuộc gọi đến',
      'Khi số gọi tới nằm trong danh sách đen, IVPDS hiện một thông báo nhỏ. ' +
        'Android sẽ hỏi bạn cho phép IVPDS nhận diện số gọi đến.\n\n' +
        'IVPDS không nghe, ghi âm hay chặn cuộc gọi, và không gửi số gọi đến lên máy chủ.',
      [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Tiếp tục', onPress: () => void turnOn() },
      ],
    );
  };

  const update = () => {
    setBusy(true);
    setMessage(null);
    syncSystemNumbers({ force: true })
      .catch(() => setMessage('Chưa cập nhật được danh sách. Hãy kiểm tra mạng rồi thử lại.'))
      .finally(() => setBusy(false));
  };

  const on = alertsEnabled && status.roleHeld;
  return (
    <>
      <SwitchRow label="Báo khi có số trong danh sách đen gọi tới" value={on} onChange={toggle} disabled={busy} />
      {alertsEnabled && !status.roleHeld ? (
        <Notice
          tone="warning"
          message="Cảnh báo đã dừng vì một ứng dụng khác đang nhận diện số gọi đến. Bật lại công tắc để dùng IVPDS."
        />
      ) : null}
      {on && !status.notificationsEnabled ? (
        <>
          <Notice tone="warning" message="Thông báo của IVPDS đang bị tắt nên cảnh báo không hiện được." />
          <Button title="Mở Cài đặt" variant="secondary" onPress={() => void Linking.openSettings()} />
        </>
      ) : null}
      {message ? <Notice tone="danger" message={message} /> : null}
      {on ? (
        <>
          <Text style={typography.small}>
            {system
              ? `Danh sách đen chung: ${Object.keys(system.numbers).length} số, cập nhật lúc ${formatDateTime(system.updatedAt)}.`
              : 'Chưa tải được danh sách đen chung.'}{' '}
            Người đã lưu trong danh bạ gọi tới thì không có cảnh báo.
          </Text>
          <Button title="Cập nhật danh sách" variant="ghost" icon="refresh" onPress={update} loading={busy} />
        </>
      ) : null}
    </>
  );
}
