import type { ReportStatus } from '../api/types';
import type { Tone } from '../theme';

export const REPORT_STATUS: Record<ReportStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warning' },
  // Đã duyệt: số đã bị chặn lúc duyệt; số có thể được gỡ chặn sau đó (xem numberBlacklisted).
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Không được duyệt', tone: 'neutral' },
};

export const REPORT_REASON_MAX_LENGTH = 1000;

// Câu riêng cho các mã lỗi của API báo cáo số.
export const REPORT_ERRORS: Record<string, string> = {
  NUMBER_ALREADY_REPORTED: 'Bạn đã báo cáo số này rồi.',
  PHONE_NUMBER_ALREADY_BLACKLISTED: 'Số này đã nằm trong danh sách đen.',
  TOO_MANY_PENDING_REPORTS: 'Bạn đang có quá nhiều báo cáo chờ duyệt. Hãy thử lại sau.',
  PHONE_NUMBER_MISMATCH: 'Số điện thoại không khớp với cuộc gọi này.',
};

// Câu riêng cho lỗi khi rút lại báo cáo.
export const WITHDRAW_ERRORS: Record<string, string> = {
  REPORT_ALREADY_REVIEWED: 'Báo cáo này đã được xử lý nên không rút lại được.',
  BLACKLIST_REPORT_NOT_FOUND: 'Báo cáo này không còn tồn tại.',
};

// Gắn cuộc gọi vào báo cáo là đồng ý cho quản trị viên nghe ghi âm để xác minh (backend chỉ cho nghe các cuộc này).
export const REPORT_AUDIO_NOTICE =
  'Quản trị viên có thể nghe ghi âm của cuộc gọi này để xác minh báo cáo. Bạn có thể rút lại báo cáo khi nó còn chờ duyệt; nếu xóa cuộc gọi, ghi âm cũng bị xóa.';

// Trên màn kết quả cuộc gọi: người dùng đã báo cáo số người gọi rồi thì hiện trạng thái thay cho nút báo cáo.
export const MY_REPORT_STATUS_TEXT: Record<ReportStatus, string> = {
  PENDING: 'Bạn đã báo cáo số này · Đang chờ duyệt',
  APPROVED: 'Bạn đã báo cáo số này · Đã được duyệt',
  REJECTED: 'Bạn đã báo cáo số này · Không được duyệt',
};

// Số người gọi nằm trong danh sách chặn: luôn nhắc, bất kể kết quả phân tích audio.
export function blacklistedCallerNotice(reason: string | null): string {
  const why = reason ? ` (lý do: ${reason})` : '';
  return `Số này nằm trong danh sách chặn vì lừa đảo${why}. Hãy cẩn thận, dù kết quả phân tích ra sao.`;
}

// Xóa một cuộc gọi đang là bằng chứng của báo cáo chờ duyệt.
export const DELETE_IN_REPORT_WARNING =
  'Cuộc gọi này đang gắn với một báo cáo chờ duyệt: xóa đi thì quản trị viên không còn nghe được ghi âm để xác minh.';
