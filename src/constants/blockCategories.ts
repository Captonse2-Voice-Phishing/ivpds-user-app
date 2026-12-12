// Danh mục của danh sách đen riêng. Mã được lưu trên máy và gửi lên backend khi chia sẻ: đổi nhãn thì được, không đổi mã.
export const BLOCK_CATEGORIES = [
  { code: 'SPAM', label: 'Spam' },
  { code: 'TELEMARKETING', label: 'Tiếp thị qua điện thoại' },
  { code: 'SCAM', label: 'Lừa đảo' },
  { code: 'DEBT_COLLECTION', label: 'Đòi nợ' },
  { code: 'ROBOCALL', label: 'Cuộc gọi tự động' },
  { code: 'SURVEY', label: 'Khảo sát' },
] as const;

export type BlockCategory = (typeof BLOCK_CATEGORIES)[number]['code'];

export function categoryLabel(code: BlockCategory): string {
  return BLOCK_CATEGORIES.find((item) => item.code === code)?.label ?? code;
}

export const PRIVATE_NOTE_MAX_LENGTH = 200;

// Dòng mô tả hiện trong danh sách và trong thông báo, ví dụ "Đòi nợ, Spam · gọi mỗi sáng".
export function describeEntry(categories: readonly BlockCategory[], note: string): string {
  const names = BLOCK_CATEGORIES.filter((item) => categories.includes(item.code)).map((item) => item.label);
  return [names.join(', '), note].filter(Boolean).join(' · ');
}
