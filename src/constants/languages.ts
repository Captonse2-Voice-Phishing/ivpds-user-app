import type { AnalysedLanguage, CallLanguage } from '../api/types';

export const CALL_LANGUAGES: readonly CallLanguage[] = ['vi', 'en', 'auto'];

// Nhãn trên bộ chọn ngôn ngữ khi gửi cuộc gọi.
export const CALL_LANGUAGE_OPTIONS: readonly { value: CallLanguage; label: string }[] = [
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'en', label: 'English' },
  { value: 'auto', label: 'Tự nhận' },
];

export const ANALYSED_LANGUAGE_LABELS: Record<AnalysedLanguage, string> = {
  vi: 'Tiếng Việt',
  en: 'Tiếng Anh',
};

export const DEFAULT_CALL_LANGUAGE: CallLanguage = 'vi';

export function isCallLanguage(value: unknown): value is CallLanguage {
  return typeof value === 'string' && (CALL_LANGUAGES as readonly string[]).includes(value);
}

// Ngôn ngữ để hiển thị: ngôn ngữ đã dùng để phân tích; chưa có thì ngôn ngữ người dùng chọn.
export function displayLanguage(chosen: CallLanguage, analysed: AnalysedLanguage | null | undefined): string {
  if (analysed) {
    const label = ANALYSED_LANGUAGE_LABELS[analysed];
    return chosen === 'auto' ? `${label} (tự nhận)` : label;
  }
  return chosen === 'auto' ? 'Tự nhận (chưa xác định)' : ANALYSED_LANGUAGE_LABELS[chosen];
}
