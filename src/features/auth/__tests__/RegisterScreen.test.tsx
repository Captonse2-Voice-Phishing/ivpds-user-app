import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import * as authApi from '../../../api/auth';
import { ApiError } from '../../../api/errors';
import type { AuthResponse, RegistrationPending } from '../../../api/types';
import * as session from '../../../auth/session';
import type { RootStackScreenProps } from '../../../navigation/types';
import { PENDING_APPROVAL_NOTICE, RegisterScreen } from '../RegisterScreen';

// Hai kiểu trả lời của backend khi đăng ký (201 có token, 202 chờ duyệt) được kiểm tra với API giả lập;
// backend thật được kiểm tra ở RegistrationApprovalIntegrationTest.
jest.mock('../../../api/auth', () => ({ register: jest.fn() }));
jest.mock('../../../auth/session', () => ({ startSession: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true }) }));
jest.mock('expo-audio', () => ({}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

const register = jest.mocked(authApi.register);
const startSession = jest.mocked(session.startSession);
const navigation = { navigate: jest.fn(), goBack: jest.fn(), popTo: jest.fn() };

const USER = { id: 'u1', email: 'an@example.com', fullName: 'Nguyễn Văn An', roles: ['USER'] };
const AUTH: AuthResponse = {
  accessToken: 'access',
  refreshToken: 'refresh',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: USER,
};
const PENDING: RegistrationPending = {
  code: 'ACCOUNT_PENDING_APPROVAL',
  message: 'Account created. It can sign in after an administrator approves it.',
  user: USER,
};

let queryClient: QueryClient;
afterEach(() => queryClient?.clear());
beforeEach(() => jest.clearAllMocks());

async function renderRegister() {
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const props = {
    navigation,
    route: { key: 'Register', name: 'Register', params: undefined },
  } as unknown as RootStackScreenProps<'Register'>;
  await render(
    <QueryClientProvider client={queryClient}>
      <RegisterScreen {...props} />
    </QueryClientProvider>,
  );
}

async function fillAndSubmit() {
  await fireEvent.changeText(screen.getByLabelText('Họ tên'), 'Nguyễn Văn An');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'an@example.com');
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'MatKhau123');
  await fireEvent.changeText(screen.getByLabelText('Nhập lại mật khẩu'), 'MatKhau123');
  await fireEvent.press(screen.getByRole('button', { name: 'Đăng ký' }));
}

describe('Đăng ký', () => {
  it('201 có token: bắt đầu phiên, không quay về Đăng nhập', async () => {
    register.mockResolvedValue(AUTH);
    await renderRegister();
    await fillAndSubmit();

    await waitFor(() => expect(startSession).toHaveBeenCalled());
    expect(startSession.mock.calls[0][0]).toEqual(AUTH);
    expect(navigation.popTo).not.toHaveBeenCalled();
  });

  it('202 chờ duyệt: không bắt đầu phiên, quay về Đăng nhập kèm lời nhắn', async () => {
    register.mockResolvedValue(PENDING);
    await renderRegister();
    await fillAndSubmit();

    await waitFor(() => expect(navigation.popTo).toHaveBeenCalled());
    expect(navigation.popTo).toHaveBeenCalledWith('Login', { notice: PENDING_APPROVAL_NOTICE });
    expect(startSession).not.toHaveBeenCalled();
  });

  it('email đã đăng ký: lỗi dưới ô email, không bắt đầu phiên', async () => {
    register.mockRejectedValue(new ApiError({ code: 'EMAIL_ALREADY_REGISTERED', status: 409 }));
    await renderRegister();
    await fillAndSubmit();

    expect(await screen.findByText('Email này đã được đăng ký')).toBeTruthy();
    expect(startSession).not.toHaveBeenCalled();
    expect(navigation.popTo).not.toHaveBeenCalled();
  });
});
