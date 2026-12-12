import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Alert, PermissionsAndroid, Platform } from 'react-native';

import { CallGuard, type PhoneCall } from '../../../modules/call-guard';
import * as blacklistApi from '../../api/blacklist';
import { PhoneCallsScreen } from '../../features/phoneCalls/PhoneCallsScreen';
import { PrivateBlacklistScreen } from '../../features/privateBlacklist/PrivateBlacklistScreen';
import { PrivateNumberScreen } from '../../features/privateBlacklist/PrivateNumberScreen';
import { CallAlertSettings } from '../../features/profile/CallAlertSettings';
import type { RootStackScreenProps } from '../../navigation/types';
import { useSessionStore } from '../../auth/sessionStore';
import { alertsActive, useCallAlertStore } from '../callAlertStore';
import { MAX_SHARED_NUMBERS, pushSharedNumbers, stopSharing } from '../shareBlacklist';
import { syncSystemNumbers } from '../syncSystemNumbers';

const mockFiles: Record<string, string> = {};
jest.mock('../../../modules/call-guard', () => ({
  CallGuard: {
    getStatus: jest.fn(),
    requestScreeningRole: jest.fn(),
    getCallLog: jest.fn(),
    // Quy tắc thật nằm trong PhoneNumbers.kt và có test riêng; ở đây chỉ cần hai trường hợp.
    normalize: (raw: string) => (/^0\d{9}$/.test(raw) ? `+84${raw.slice(1)}` : /^\+\d+$/.test(raw) ? raw : null),
    readStore: (name: string) => mockFiles[name] ?? null,
    writeStore: (name: string, json: string) => {
      mockFiles[name] = json;
    },
    takeOpenedNumber: () => null,
  },
}));
jest.mock('../../api/blacklist', () => ({
  getActiveNumbers: jest.fn(),
  shareNumbers: jest.fn(),
  getSharedCount: jest.fn(),
}));

const guard = jest.mocked(CallGuard!);
const getActiveNumbers = jest.mocked(blacklistApi.getActiveNumbers);
const shareNumbers = jest.mocked(blacklistApi.shareNumbers);
const getSharedCount = jest.mocked(blacklistApi.getSharedCount);
const READY = { supported: true, roleHeld: true, callLogGranted: true, notificationsEnabled: true };
const navigation = { navigate: jest.fn(), goBack: jest.fn() };

const call = (over: Partial<PhoneCall>): PhoneCall => ({
  number: '0901111222',
  normalized: '+84901111222',
  name: null,
  at: Date.UTC(2026, 11, 12, 3, 0),
  durationSeconds: 65,
  type: 'INCOMING',
  ...over,
});

function props<T extends keyof import('../../navigation/types').RootStackParamList>(name: T, params?: object) {
  return { navigation, route: { key: name, name, params } } as unknown as RootStackScreenProps<T>;
}

const store = () => useCallAlertStore.getState();

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockFiles).forEach((name) => delete mockFiles[name]);
  guard.getStatus.mockReturnValue(READY);
  store().reload();
  shareNumbers.mockResolvedValue();
  getSharedCount.mockResolvedValue(0);
  useSessionStore.setState({ user: { id: 'u1', email: 'an@example.com', fullName: 'An', roles: ['USER'] } });
});

let queryClient: QueryClient;
afterEach(() => queryClient?.clear());
function renderWithClient(element: ReactElement) {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={queryClient}>{element}</QueryClientProvider>);
}

describe('Danh sách đen chung trên máy', () => {
  it('tải về, rồi lần sau chỉ hỏi bản mới hơn; 304 thì giữ số và đổi thời điểm cập nhật', async () => {
    getActiveNumbers.mockResolvedValueOnce({
      version: 'v1',
      numbers: [{ phoneNumber: '+84902222333', reason: 'giả danh ngân hàng' }],
    });
    await syncSystemNumbers({ force: true });
    expect(JSON.parse(mockFiles.system).numbers).toEqual({ '+84902222333': { label: 'giả danh ngân hàng' } });

    useCallAlertStore.setState({ system: { ...store().system!, updatedAt: '2026-01-01T00:00:00Z' } });
    getActiveNumbers.mockResolvedValueOnce(null);
    await syncSystemNumbers({ force: false });
    expect(getActiveNumbers).toHaveBeenLastCalledWith('v1');
    expect(store().system?.numbers).toHaveProperty('+84902222333');
    expect(store().system?.updatedAt).not.toBe('2026-01-01T00:00:00Z');
  });

  it('thay toàn bộ: số đã gỡ chặn biến mất khỏi máy', async () => {
    store().saveSystem({ version: 'v1', updatedAt: '2026-01-01T00:00:00Z', numbers: { '+84900000000': { label: '' } } });
    getActiveNumbers.mockResolvedValueOnce({ version: 'v2', numbers: [] });
    await syncSystemNumbers({ force: false });
    expect(store().system?.numbers).toEqual({});
  });

  it('bản trên máy còn mới thì không tải; tải lỗi thì giữ bản cũ', async () => {
    store().saveSystem({ version: 'v1', updatedAt: new Date().toISOString(), numbers: { '+84900000000': { label: '' } } });
    await syncSystemNumbers({ force: false });
    expect(getActiveNumbers).not.toHaveBeenCalled();

    getActiveNumbers.mockRejectedValueOnce(new Error('offline'));
    await expect(syncSystemNumbers({ force: true })).rejects.toThrow('offline');
    expect(store().system?.numbers).toHaveProperty('+84900000000');
  });
});

describe('Danh sách đen của tôi', () => {
  it('thêm bằng tay: chọn nhiều danh mục và ghi chú, lưu xuống máy', async () => {
    await render(<PrivateNumberScreen {...props('PrivateNumber')} />);
    await fireEvent.changeText(screen.getByLabelText('Số điện thoại'), '0901111222');
    await fireEvent.press(screen.getByLabelText('Spam'));
    await fireEvent.press(screen.getByLabelText('Đòi nợ'));
    await fireEvent.changeText(screen.getByLabelText('Ghi chú (không bắt buộc)'), ' gọi mỗi sáng ');
    await fireEvent.press(screen.getByLabelText('Thêm vào danh sách'));

    expect(JSON.parse(mockFiles.private).numbers['+84901111222']).toMatchObject({
      label: 'Spam, Đòi nợ · gọi mỗi sáng',
      categories: ['SPAM', 'DEBT_COLLECTION'],
      note: 'gọi mỗi sáng',
    });
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it('đủ sáu danh mục và được bỏ trống', async () => {
    await render(<PrivateNumberScreen {...props('PrivateNumber', { phoneNumber: '+84901111222' })} />);
    for (const label of ['Spam', 'Tiếp thị qua điện thoại', 'Lừa đảo', 'Đòi nợ', 'Cuộc gọi tự động', 'Khảo sát']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    await fireEvent.press(screen.getByLabelText('Thêm vào danh sách'));
    expect(store().privateNumbers['+84901111222'].label).toBe('');
  });

  it('báo lỗi khi số sai hoặc nhập tay một số đã có, không ghi đè', async () => {
    store().savePrivate('+84901111222', ['SCAM'], 'cũ');
    await render(<PrivateNumberScreen {...props('PrivateNumber')} />);
    await fireEvent.changeText(screen.getByLabelText('Số điện thoại'), 'abc');
    await fireEvent.press(screen.getByLabelText('Thêm vào danh sách'));
    expect(screen.getByText('Số điện thoại không hợp lệ')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Số điện thoại'), '0901111222');
    await fireEvent.press(screen.getByLabelText('Thêm vào danh sách'));
    expect(screen.getByText('Số này đã có trong danh sách của bạn')).toBeTruthy();
    expect(store().privateNumbers['+84901111222'].note).toBe('cũ');
  });

  it('sửa số đã có: hiện sẵn danh mục cũ và giữ ngày thêm', async () => {
    store().savePrivate('+84901111222', ['SCAM'], '');
    const { addedAt } = store().privateNumbers['+84901111222'];
    await render(<PrivateNumberScreen {...props('PrivateNumber', { phoneNumber: '+84901111222' })} />);
    expect(screen.getByLabelText('Lừa đảo').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByLabelText('Lừa đảo'));
    await fireEvent.press(screen.getByLabelText('Khảo sát'));
    await fireEvent.press(screen.getByLabelText('Lưu thay đổi'));
    expect(store().privateNumbers['+84901111222']).toMatchObject({ categories: ['SURVEY'], addedAt });
  });

  it('số có tên trong danh bạ: báo trước là sẽ không có cảnh báo', async () => {
    await render(
      <PrivateNumberScreen {...props('PrivateNumber', { phoneNumber: '+84901111222', contactName: 'Chú Ba' })} />,
    );
    expect(screen.getByText(/đã lưu trong danh bạ \(Chú Ba\)/)).toBeTruthy();
  });

  it('xóa sau khi xác nhận, và nhắc khi cảnh báo đang tắt', async () => {
    store().savePrivate('+84901111222', [], '');
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderWithClient(<PrivateBlacklistScreen {...props('PrivateBlacklist')} />);
    expect(screen.getByText(/Cảnh báo cuộc gọi đến đang tắt/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Xóa +84901111222'));
    expect(store().privateNumbers).toHaveProperty('+84901111222');
    const buttons = alertSpy.mock.calls[0][2]!;
    await act(async () => buttons.find((button) => button.text === 'Xóa')?.onPress?.());
    expect(JSON.parse(mockFiles.private).numbers).toEqual({});
    expect(screen.getByText('Danh sách đang trống')).toBeTruthy();
  });
});

describe('Chia sẻ danh sách đen của tôi', () => {
  const LABEL = 'Chia sẻ ẩn danh danh sách này';
  const open = () => renderWithClient(<PrivateBlacklistScreen {...props('PrivateBlacklist')} />);

  it('mặc định tắt; bật sau khi đọc giải thích thì chỉ gửi số và danh mục, không gửi ghi chú', async () => {
    store().savePrivate('+84901111222', ['SPAM'], 'tên chị Lan');
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open();
    await fireEvent(screen.getByLabelText(LABEL), 'valueChange', true);
    expect(shareNumbers).not.toHaveBeenCalled();

    const [, text, buttons] = alertSpy.mock.calls[alertSpy.mock.calls.length - 1];
    expect(text).toMatch(/Họ không biết đó là bạn/);
    await act(async () => buttons!.find((button) => button.text === 'Chia sẻ')?.onPress?.());
    expect(shareNumbers).toHaveBeenCalledWith([{ phoneNumber: '+84901111222', categories: ['SPAM'] }]);
    expect(JSON.parse(mockFiles.settings)).toMatchObject({ sharedBy: 'u1', sharePending: false });
  });

  it('chưa bật thì sửa danh sách không gửi gì', async () => {
    store().savePrivate('+84901111222', ['SPAM'], '');
    await pushSharedNumbers();
    expect(shareNumbers).not.toHaveBeenCalled();
  });

  it('mất mạng: giữ phần chờ và gửi lại sau; người khác đăng nhập thì không gửi thay', async () => {
    store().setSharing({ sharedBy: 'u1' });
    store().savePrivate('+84901111222', ['SCAM'], '');
    shareNumbers.mockRejectedValueOnce(new Error('offline'));
    await expect(pushSharedNumbers()).rejects.toThrow('offline');
    expect(store().sharePending).toBe(true);

    const user = useSessionStore.getState().user!;
    useSessionStore.setState({ user: { ...user, id: 'u2' } });
    await pushSharedNumbers();
    expect(shareNumbers).toHaveBeenCalledTimes(1);

    useSessionStore.setState({ user });
    await pushSharedNumbers();
    expect(shareNumbers).toHaveBeenCalledTimes(2);
    expect(store().sharePending).toBe(false);
  });

  it('danh sách đổi trong lúc đang gửi: gửi tiếp bản mới', async () => {
    store().setSharing({ sharedBy: 'u1' });
    store().savePrivate('+84901111222', [], '');
    shareNumbers.mockImplementationOnce(async () => store().removePrivate('+84901111222'));
    await pushSharedNumbers();
    expect(shareNumbers).toHaveBeenLastCalledWith([]);
    expect(store().sharePending).toBe(false);
  });

  it(`quá ${MAX_SHARED_NUMBERS} số thì gửi những số thêm gần nhất`, async () => {
    const numbers = Object.fromEntries(
      Array.from({ length: MAX_SHARED_NUMBERS + 1 }, (_, i) => [
        `+8490${String(i).padStart(7, '0')}`,
        { label: '', categories: [], note: '', addedAt: new Date(2026, 0, 1, 0, i).toISOString() },
      ]),
    );
    useCallAlertStore.setState({ privateNumbers: numbers, sharedBy: 'u1', sharePending: true });
    await pushSharedNumbers();
    const sent = shareNumbers.mock.calls[0][0];
    expect(sent).toHaveLength(MAX_SHARED_NUMBERS);
    expect(sent.map((item) => item.phoneNumber)).not.toContain('+84900000000');
  });

  it('tắt: xóa trên máy chủ trước; xóa lỗi thì vẫn hiện là đang chia sẻ', async () => {
    store().setSharing({ sharedBy: 'u1' });
    shareNumbers.mockRejectedValueOnce(new Error('offline'));
    await open();
    await fireEvent(screen.getByLabelText(LABEL), 'valueChange', false);
    expect(await screen.findByText(/Chưa gỡ được phần đã chia sẻ/)).toBeTruthy();
    expect(store().sharedBy).toBe('u1');

    await act(stopSharing);
    expect(shareNumbers).toHaveBeenLastCalledWith([]);
    expect(store().sharedBy).toBeNull();
  });

  it('cài lại ứng dụng: báo tài khoản vẫn đang chia sẻ từ trước và cho gỡ', async () => {
    getSharedCount.mockResolvedValue(5);
    await open();
    await fireEvent.press(await screen.findByLabelText('Gỡ phần đã chia sẻ'));
    expect(shareNumbers).toHaveBeenCalledWith([]);
    await waitFor(() => expect(screen.queryByText(/vẫn đang chia sẻ 5 số/)).toBeNull());
  });
});

describe('Cuộc gọi gần đây', () => {
  it('đánh dấu số trong hai danh sách; bấm một số thì có đủ bốn việc', async () => {
    store().savePrivate('+84901111222', ['SPAM'], '');
    store().saveSystem({ version: 'v', updatedAt: new Date().toISOString(), numbers: { '+84902222333': { label: '' } } });
    guard.getCallLog.mockResolvedValue([
      call({}),
      call({ number: '0902222333', normalized: '+84902222333', name: 'Chú Ba', at: Date.UTC(2026, 11, 11) }),
    ]);
    await render(<PhoneCallsScreen {...props('PhoneCalls')} />);
    expect(await screen.findByText('Danh sách đen của tôi')).toBeTruthy();
    expect(screen.getByText('Danh sách đen chung')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText(/^Chú Ba, Gọi đến/));
    await fireEvent.press(screen.getByLabelText('Thêm vào danh sách đen của tôi'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('PrivateNumber', {
      phoneNumber: '+84902222333',
      contactName: 'Chú Ba',
    });
    await fireEvent.press(screen.getByLabelText('Tra cứu'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('Main', {
      screen: 'Lookup',
      params: { phoneNumber: '+84902222333' },
    });
    await fireEvent.press(screen.getByLabelText('Báo cáo số này'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('ReportNumber', { phoneNumber: '+84902222333' });
    await fireEvent.press(screen.getByLabelText('Phân tích ghi âm'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('Main', {
      screen: 'Analyze',
      params: { mode: 'file', callerNumber: '+84902222333', calledAt: Date.UTC(2026, 11, 11) },
    });
  });

  it('số ẩn không bấm được', async () => {
    guard.getCallLog.mockResolvedValue([call({ number: '', normalized: null })]);
    await render(<PhoneCallsScreen {...props('PhoneCalls')} />);
    await fireEvent.press(await screen.findByLabelText(/^Số ẩn/));
    expect(screen.queryByText('Tra cứu')).toBeNull();
  });

  it('chưa có quyền: giải thích trước; bị từ chối thì chỉ cách nhập tay', async () => {
    guard.getStatus.mockReturnValue({ ...READY, callLogGranted: false });
    const request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('denied');
    await render(<PhoneCallsScreen {...props('PhoneCalls')} />);
    expect(await screen.findByText(/không được gửi lên máy chủ/)).toBeTruthy();
    expect(request).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Cho phép'));
    await fireEvent.press(await screen.findByLabelText('Nhập số bằng tay'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('PrivateNumber');
    expect(guard.getCallLog).not.toHaveBeenCalled();
  });
});

describe('Công tắc cảnh báo trong Tài khoản', () => {
  const LABEL = 'Báo khi có số trong danh sách đen gọi tới';

  // Trên Android, Switch của React Native nhận giá trị qua `on`.
  const isOn = () => screen.getByLabelText(LABEL).props.on;

  async function turnOn() {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await fireEvent(screen.getByLabelText(LABEL), 'valueChange', true);
    const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1][2]!;
    await act(async () => buttons.find((button) => button.text === 'Tiếp tục')?.onPress?.());
  }

  beforeEach(() => {
    Platform.OS = 'android';
    guard.getStatus.mockReturnValue({ ...READY, roleHeld: false });
    store().reload();
    getActiveNumbers.mockResolvedValue({ version: 'v1', numbers: [] });
  });
  afterEach(() => {
    Platform.OS = 'ios';
  });

  it('bật: giải thích, xin vai trò, lưu xuống máy và tải danh sách', async () => {
    guard.requestScreeningRole.mockImplementation(async () => {
      guard.getStatus.mockReturnValue(READY);
      return true;
    });
    await render(<CallAlertSettings />);
    expect(isOn()).toBe(false);
    await turnOn();
    await waitFor(() => expect(isOn()).toBe(true));
    expect(JSON.parse(mockFiles.settings)).toMatchObject({ alertsEnabled: true });
    expect(alertsActive(store())).toBe(true);
    expect(await screen.findByText(/Danh sách đen chung: 0 số/)).toBeTruthy();

    await fireEvent(screen.getByLabelText(LABEL), 'valueChange', false);
    expect(JSON.parse(mockFiles.settings)).toMatchObject({ alertsEnabled: false });
  });

  it('không chọn IVPDS: công tắc vẫn tắt và nói rõ lý do', async () => {
    guard.requestScreeningRole.mockResolvedValue(false);
    await render(<CallAlertSettings />);
    await turnOn();
    expect(await screen.findByText(/hãy chọn IVPDS làm ứng dụng nhận diện số gọi đến/)).toBeTruthy();
    expect(isOn()).toBe(false);
  });

  it('ứng dụng khác giành vai trò, hoặc thông báo bị tắt: báo cho người dùng biết', async () => {
    store().setAlertsEnabled(true);
    const view = await render(<CallAlertSettings />);
    expect(screen.getByText(/một ứng dụng khác đang nhận diện số gọi đến/)).toBeTruthy();
    await view.unmount();

    guard.getStatus.mockReturnValue({ ...READY, notificationsEnabled: false });
    store().reload();
    await render(<CallAlertSettings />);
    expect(screen.getByText(/Thông báo của IVPDS đang bị tắt/)).toBeTruthy();
    expect(alertsActive(store())).toBe(false);
  });

  it('Android 9 trở xuống: chỉ nói là không hỗ trợ', async () => {
    guard.getStatus.mockReturnValue({ ...READY, supported: false, roleHeld: false });
    store().reload();
    await render(<CallAlertSettings />);
    expect(screen.getByText('Cảnh báo cuộc gọi đến cần Android 10 trở lên.')).toBeTruthy();
    expect(screen.queryByLabelText(LABEL)).toBeNull();
  });
});
