import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CallGuard } from '../../../modules/call-guard';
import { useCallAlertStore } from '../../callAlerts/callAlertStore';
import { Button, Chip, Notice, Screen, TextField } from '../../components';
import { BLOCK_CATEGORIES, PRIVATE_NOTE_MAX_LENGTH, type BlockCategory } from '../../constants/blockCategories';
import type { RootStackScreenProps } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';

const STACK_EDGES = ['left', 'right', 'bottom'] as const;

// Thêm một số vào danh sách đen riêng, hoặc sửa danh mục và ghi chú nếu số đã có.
export function PrivateNumberScreen({ navigation, route }: RootStackScreenProps<'PrivateNumber'>) {
  const given = route.params?.phoneNumber;
  const contactName = route.params?.contactName;
  const privateNumbers = useCallAlertStore((state) => state.privateNumbers);
  const savePrivate = useCallAlertStore((state) => state.savePrivate);
  const [existing] = useState(() => (given ? privateNumbers[given] : undefined));

  const [phoneNumber, setPhoneNumber] = useState(given ?? '');
  const [categories, setCategories] = useState<BlockCategory[]>(existing?.categories ?? []);
  const [note, setNote] = useState(existing?.note ?? '');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const toggle = (code: BlockCategory) =>
    setCategories((current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    );

  const save = () => {
    const number = CallGuard?.normalize(phoneNumber) ?? null;
    if (!number) {
      setPhoneError(phoneNumber.trim() ? 'Số điện thoại không hợp lệ' : 'Vui lòng nhập số điện thoại');
      return;
    }
    // Nhập tay một số đã có: không ghi đè danh mục và ghi chú cũ mà người dùng không thấy.
    if (!given && privateNumbers[number]) {
      setPhoneError('Số này đã có trong danh sách của bạn');
      return;
    }
    savePrivate(number, categories, note.trim());
    navigation.goBack();
  };

  return (
    <Screen edges={STACK_EDGES}>
      <TextField
        label="Số điện thoại"
        value={phoneNumber}
        onChangeText={(text) => {
          setPhoneNumber(text);
          setPhoneError(null);
        }}
        error={phoneError}
        editable={!given}
        keyboardType="phone-pad"
        placeholder="Ví dụ 0901234567"
        maxLength={30}
      />
      {contactName ? (
        <Notice
          tone="warning"
          message={`Số này đã lưu trong danh bạ (${contactName}). Android không báo cho ứng dụng khi người trong danh bạ gọi tới, nên sẽ không có cảnh báo.`}
        />
      ) : null}

      <View style={styles.group}>
        <Text style={typography.title}>Chọn danh mục</Text>
        <Text style={styles.muted}>Chọn được nhiều mục, hoặc bỏ trống.</Text>
        <View style={styles.chips}>
          {BLOCK_CATEGORIES.map((item) => (
            <Chip
              key={item.code}
              label={item.label}
              selected={categories.includes(item.code)}
              onPress={() => toggle(item.code)}
            />
          ))}
        </View>
      </View>

      <TextField
        label="Ghi chú (không bắt buộc)"
        value={note}
        onChangeText={setNote}
        maxLength={PRIVATE_NOTE_MAX_LENGTH}
        placeholder="Ví dụ: gọi mời vay tiền"
        hint="Chỉ bạn thấy ghi chú này."
      />
      <Button title={existing ? 'Lưu thay đổi' : 'Thêm vào danh sách'} icon="checkmark" onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  muted: { ...typography.body, color: colors.textSecondary },
});
