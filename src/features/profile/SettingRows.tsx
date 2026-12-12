import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Icon, type IconName } from '../../components';
import { colors, spacing, touchTarget, typography } from '../../theme';

interface LinkRowProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  // Có giá trị thì dòng này mở/đóng một phần nội dung thay vì chuyển màn hình.
  expanded?: boolean;
}

export function LinkRow({ icon, label, onPress, expanded }: LinkRowProps) {
  const trailing: IconName = expanded === undefined ? 'chevron-forward' : expanded ? 'chevron-up' : 'chevron-down';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Icon name={icon} size={24} color={colors.primary} />
      <Text style={[typography.body, styles.flex]}>{label}</Text>
      <Icon name={trailing} size={22} color={colors.textSecondary} />
    </Pressable>
  );
}

interface SwitchRowProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

export function SwitchRow({ label, value, onChange, disabled = false }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      <Text style={[typography.body, styles.flex]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  rowPressed: { opacity: 0.6 },
});
