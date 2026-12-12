import { useMemo } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { alertsActive, useCallAlertStore } from '../../callAlerts/callAlertStore';
import { Button, Card, EmptyState, Icon, IconButton, Notice, Screen } from '../../components';
import type { RootStackScreenProps } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { formatDate } from '../../utils/format';
import { ShareSettings } from './ShareSettings';

const STACK_EDGES = ['left', 'right', 'bottom'] as const;

export function PrivateBlacklistScreen({ navigation }: RootStackScreenProps<'PrivateBlacklist'>) {
  const privateNumbers = useCallAlertStore((state) => state.privateNumbers);
  const removePrivate = useCallAlertStore((state) => state.removePrivate);
  const active = useCallAlertStore(alertsActive);

  const items = useMemo(
    () =>
      Object.entries(privateNumbers)
        .map(([number, entry]) => ({ number, ...entry }))
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
    [privateNumbers],
  );

  const confirmRemove = (number: string) => {
    Alert.alert('Xóa khỏi danh sách', `Bạn sẽ không còn được cảnh báo khi ${number} gọi tới.`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => removePrivate(number) },
    ]);
  };

  return (
    <Screen edges={STACK_EDGES} scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.number}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.muted}>Danh sách lưu trên điện thoại này. Gỡ ứng dụng là mất danh sách.</Text>
            {active ? null : (
              <Notice tone="warning" message="Cảnh báo cuộc gọi đến đang tắt. Bật trong trang Tài khoản." />
            )}
            <Button title="Thêm số" icon="add" onPress={() => navigation.navigate('PrivateNumber')} />
            <ShareSettings />
          </View>
        }
        ListEmptyComponent={
          <EmptyState icon="ban-outline" title="Danh sách đang trống" message="Thêm số bạn muốn được nhắc khi gọi tới." />
        }
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <Pressable
              style={({ pressed }) => [styles.flex, pressed && styles.pressed]}
              onPress={() => navigation.navigate('PrivateNumber', { phoneNumber: item.number })}
              accessibilityRole="button"
              accessibilityLabel={`Sửa ${item.number}`}
            >
              <View style={styles.numberRow}>
                <Text style={typography.bodyStrong}>{item.number}</Text>
                <Icon name="create-outline" size={18} color={colors.textSecondary} />
              </View>
              {item.label ? <Text style={typography.body}>{item.label}</Text> : null}
              <Text style={typography.small}>Thêm ngày {formatDate(item.addedAt)}</Text>
            </Pressable>
            <IconButton
              icon="trash-outline"
              accessibilityLabel={`Xóa ${item.number}`}
              color={colors.danger}
              onPress={() => confirmRemove(item.number)}
            />
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  pressed: { opacity: 0.6 },
  muted: { ...typography.body, color: colors.textSecondary },
  list: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  numberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
