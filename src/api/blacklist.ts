import { apiClient } from './client';
import { API_PREFIX } from './config';
import type { ActiveNumbers, BlacklistLookup, BlacklistReport, PageResponse, SharedNumber, SubmitReportRequest } from './types';

const BLACKLIST = `${API_PREFIX}/blacklist`;

export const REPORTS_PAGE_SIZE = 20;

// Tra cứu một số (mọi dạng); backend trả số đã chuẩn hóa.
export async function lookupNumber(phoneNumber: string): Promise<BlacklistLookup> {
  const response = await apiClient.get<BlacklistLookup>(`${BLACKLIST}/lookup`, {
    params: { phoneNumber },
  });
  return response.data;
}

// Toàn bộ số đang bị chặn. Trả null nếu bản `knownVersion` trên máy vẫn là bản mới nhất (304).
export async function getActiveNumbers(knownVersion?: string): Promise<ActiveNumbers | null> {
  const response = await apiClient.get<ActiveNumbers>(`${BLACKLIST}/numbers`, {
    headers: knownVersion ? { 'If-None-Match': `"${knownVersion}"` } : undefined,
    validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
  });
  return response.status === 304 ? null : response.data;
}

// Thay toàn bộ phần chia sẻ của tài khoản; danh sách rỗng là thôi chia sẻ.
export async function shareNumbers(numbers: SharedNumber[]): Promise<void> {
  await apiClient.put(`${BLACKLIST}/shared`, { numbers });
}

export async function getSharedCount(): Promise<number> {
  return (await apiClient.get<{ count: number }>(`${BLACKLIST}/shared`)).data.count;
}

// Báo cáo một số. Gửi callId (cuộc gọi của chính mình) thì backend tự lấy số người gọi.
export async function submitReport(body: SubmitReportRequest): Promise<BlacklistReport> {
  const response = await apiClient.post<BlacklistReport>(`${BLACKLIST}/reports`, body);
  return response.data;
}

// Rút lại một báo cáo còn chờ duyệt; báo cáo đã xử lý trả 409 REPORT_ALREADY_REVIEWED.
export async function withdrawReport(reportId: string): Promise<void> {
  await apiClient.delete(`${BLACKLIST}/reports/${reportId}`);
}

export async function getMyReports(page: number): Promise<PageResponse<BlacklistReport>> {
  const response = await apiClient.get<PageResponse<BlacklistReport>>(`${BLACKLIST}/reports`, {
    params: { page, size: REPORTS_PAGE_SIZE },
  });
  return response.data;
}
