import { create } from 'zustand';

import type { CallLanguage } from '../api/types';
import { DEFAULT_CALL_LANGUAGE } from '../constants/languages';

interface CallLanguageState {
  // Ngôn ngữ người dùng chọn lần gần nhất; dùng sẵn cho lần gửi sau.
  language: CallLanguage;
  setLanguage: (language: CallLanguage) => void;
}

// Giữ trong bộ nhớ trong lúc ứng dụng chạy; mở lại ứng dụng thì về tiếng Việt.
export const useCallLanguageStore = create<CallLanguageState>((set) => ({
  language: DEFAULT_CALL_LANGUAGE,
  setLanguage: (language) => set({ language }),
}));
