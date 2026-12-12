import { CallGuard } from '../../modules/call-guard';
import { getActiveNumbers } from '../api/blacklist';
import { useCallAlertStore } from './callAlertStore';

const MAX_AGE_MS = 6 * 60 * 60 * 1000;

let running: Promise<void> | null = null;

// Tải danh sách đen chung về máy để so số khi không có mạng. Thay toàn bộ mỗi lần, nên số đã được gỡ chặn
// cũng biến mất khỏi máy. Lỗi thì giữ bản cũ; nơi gọi tự quyết định có báo lỗi hay không.
export function syncSystemNumbers({ force }: { force: boolean }): Promise<void> {
  if (!CallGuard) return Promise.resolve();
  const current = useCallAlertStore.getState().system;
  const age = current ? Date.now() - Date.parse(current.updatedAt) : Infinity;
  // Tuổi âm: đồng hồ máy vừa bị lùi, coi như đã cũ.
  if (!force && age >= 0 && age < MAX_AGE_MS) return Promise.resolve();
  running ??= download(current?.version).finally(() => {
    running = null;
  });
  return running;
}

async function download(version: string | undefined): Promise<void> {
  const latest = await getActiveNumbers(version);
  const { system, saveSystem } = useCallAlertStore.getState();
  const updatedAt = new Date().toISOString();
  if (latest) {
    const numbers = Object.fromEntries(
      latest.numbers.map((item) => [item.phoneNumber, { label: item.reason ?? '' }]),
    );
    saveSystem({ version: latest.version, updatedAt, numbers });
  } else if (system) {
    saveSystem({ ...system, updatedAt });
  }
}
