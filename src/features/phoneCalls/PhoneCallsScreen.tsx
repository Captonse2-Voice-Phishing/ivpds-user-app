import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Linking,
  PermissionsAndroid,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CallGuard, type PhoneCall } from '../../../modules/call-guard';
import { useCallAlertStore } from '../../callAlerts/callAlertStore';
import { Button, Card, EmptyState, ErrorState, Icon, Notice, Screen, Tag, type IconName } from '../../components';
import type { RootStackScreenProps } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { formatDateTime, formatDuration } from '../../utils/format';

const STACK_EDGES = ['left', 'right', 'bottom'] as const;
const CALL_LIMIT = 100;

const CALL_TYPES: Record<PhoneCall['type'], { label: string; icon: IconName }> = {
  INCOMING: { label: 'Gọi đến', icon: 'arrow-down' },
  OUTGOING: { label: 'Gọi đi', icon: 'arrow-up' },
  MISSED: { label: 'Gọi nhỡ', icon: 'close' },
  REJECTED: { label: 'Đã từ chối', icon: 'remove' },
  BLOCKED: { label: 'Bị chặn', icon: 'ban' },
  OTHER: { label: 'Cuộc gọi', icon: 'call' },
};

type LoadState = 'loading' | 'noPermission' | 'error' | 'ready';

// Lịch sử cuộc gọi của điện thoại. Chỉ hiện trên máy; số chỉ được gửi đi khi người dùng
// bấm Tra cứu, Báo cáo hoặc gửi ghi âm.
export function PhoneCallsScreen({ navigation }: RootStackScreenProps<'PhoneCalls'>) {
  const [state, setState] = useState<LoadState>('loading');
  const [calls, setCalls] = useState<PhoneCall[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [denied, setDenied] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const privateNumbers = useCallAlertStore((store) => store.privateNumbers);
  const systemNumbers = useCallAlertStore((store) => store.system?.numbers);

  const load = useCallback(async () => {
    if (!CallGuard?.getStatus().callLogGranted) {
      setState('noPermission');
      return;
    }
    try {
      setCalls(await CallGuard.getCallLog(CALL_LIMIT));
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc dữ liệu của máy khi mở màn hình
    void load();
    // Có thể vừa có cuộc gọi mới, hoặc vừa cấp quyền trong Cài đặt.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void load();
    });
    return () => subscription.remove();
  }, [load]);

  const askPermission = async () => {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
    setDenied(result !== PermissionsAndroid.RESULTS.GRANTED);
    await load();
  };

  if (state === 'noPermission') {
    return (
      <Screen edges={STACK_EDGES}>
        <Card>
          <Text style={typography.title}>Xem cuộc gọi gần đây trong IVPDS</Text>
          <Text style={typography.body}>
            IVPDS cần quyền đọc nhật ký cuộc gọi để hiện các cuộc gọi của máy, giúp bạn chọn nhanh số cần tra cứu, báo
            cáo hoặc đưa vào danh sách đen.
          </Text>
          <Text style={typography.body}>Lịch sử chỉ hiện trên máy này và không được gửi lên máy chủ.</Text>
          <Button title="Cho phép" icon="call-outline" onPress={() => void askPermission()} />
        </Card>
        {denied ? (
          <>
            <Notice
              tone="warning"
              message="Chưa được cấp quyền. Bạn có thể bật trong Cài đặt của máy, hoặc nhập số bằng tay."
            />
            <Button title="Mở Cài đặt" variant="secondary" onPress={() => void Linking.openSettings()} />
            <Button
              title="Nhập số bằng tay"
              variant="ghost"
              onPress={() => navigation.navigate('PrivateNumber')}
            />
          </>
        ) : null}
      </Screen>
    );
  }

  if (state !== 'ready') {
    return (
      <Screen edges={STACK_EDGES} contentStyle={styles.centered}>
        {state === 'loading' ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <ErrorState message="Không đọc được lịch sử cuộc gọi của máy." onRetry={() => void load()} />
        )}
      </Screen>
    );
  }

  return (
    <Screen edges={STACK_EDGES} scroll={false}>
      <FlatList
        data={calls}
        keyExtractor={callKey}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={() => {
              setRefreshing(true);
              void load().finally(() => setRefreshing(false));
            }}
          />
        }
        ListEmptyComponent={<EmptyState icon="call-outline" title="Máy chưa có cuộc gọi nào" />}
        renderItem={({ item, index }) => {
          const key = callKey(item, index);
          const number = item.normalized;
          return (
            <PhoneCallRow
              call={item}
              open={openKey === key}
              inPrivate={number !== null && number in privateNumbers}
              inSystem={number !== null && systemNumbers !== undefined && number in systemNumbers}
              onToggle={() => setOpenKey((current) => (current === key ? null : key))}
              onPrivate={() =>
                navigation.navigate('PrivateNumber', {
                  phoneNumber: number ?? undefined,
                  contactName: item.name ?? undefined,
                })
              }
              onLookup={() =>
                navigation.navigate('Main', { screen: 'Lookup', params: { phoneNumber: number ?? undefined } })
              }
              onReport={() => navigation.navigate('ReportNumber', { phoneNumber: number ?? undefined })}
              onAnalyze={() =>
                navigation.navigate('Main', {
                  screen: 'Analyze',
                  params: { mode: 'file', callerNumber: number ?? undefined, calledAt: item.at },
                })
              }
            />
          );
        }}
      />
    </Screen>
  );
}

function callKey(call: PhoneCall, index: number): string {
  return `${call.at}-${index}`;
}

interface PhoneCallRowProps {
  call: PhoneCall;
  open: boolean;
  inPrivate: boolean;
  inSystem: boolean;
  onToggle: () => void;
  onPrivate: () => void;
  onLookup: () => void;
  onReport: () => void;
  onAnalyze: () => void;
}

function PhoneCallRow({
  call,
  open,
  inPrivate,
  inSystem,
  onToggle,
  onPrivate,
  onLookup,
  onReport,
  onAnalyze,
}: PhoneCallRowProps) {
  const type = CALL_TYPES[call.type];
  // Số ẩn, số tổng đài ngắn: không có gì để tra cứu hay đưa vào danh sách.
  const usable = call.normalized !== null;
  const title = call.name || call.number || 'Số ẩn';
  const duration = call.durationSeconds > 0 ? ` · ${formatDuration(call.durationSeconds)}` : '';

  return (
    <Card>
      <Pressable
        onPress={onToggle}
        disabled={!usable}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${type.label}, ${formatDateTime(new Date(call.at))}`}
        accessibilityState={{ expanded: open, disabled: !usable }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Icon name={type.icon} size={22} color={call.type === 'MISSED' ? colors.danger : colors.primary} />
        <View style={styles.flex}>
          <Text style={typography.bodyStrong}>{title}</Text>
          {call.name && call.number ? <Text style={typography.body}>{call.number}</Text> : null}
          <Text style={typography.small}>
            {type.label} · {formatDateTime(new Date(call.at))}
            {duration}
          </Text>
        </View>
        {usable ? <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color={colors.textSecondary} /> : null}
      </Pressable>
      {inSystem || inPrivate ? (
        <View style={styles.tags}>
          {inSystem ? <Tag label="Danh sách đen chung" tone="danger" icon="warning" /> : null}
          {inPrivate ? <Tag label="Danh sách đen của tôi" tone="warning" icon="ban" /> : null}
        </View>
      ) : null}
      {open ? (
        <View style={styles.actions}>
          <Button
            title={inPrivate ? 'Sửa trong danh sách đen của tôi' : 'Thêm vào danh sách đen của tôi'}
            icon="ban-outline"
            onPress={onPrivate}
          />
          <Button title="Tra cứu" variant="secondary" icon="search" onPress={onLookup} />
          <Button title="Báo cáo số này" variant="secondary" icon="flag-outline" onPress={onReport} />
          <Button title="Phân tích ghi âm" variant="secondary" icon="folder-open-outline" onPress={onAnalyze} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  centered: { justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  list: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.sm },
});
