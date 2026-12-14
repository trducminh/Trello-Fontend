import { ApiError } from './api';

export const ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
  INVALID_TOKEN: 'Liên kết không hợp lệ hoặc đã hết hạn.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  TOKEN_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  TOKEN_INVALID: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
  REUSE_DETECTED: 'Phát hiện phiên bất thường. Vui lòng đăng nhập lại.',
  UNAUTHORIZED: 'Bạn cần đăng nhập để tiếp tục.',
  EMAIL_NOT_VERIFIED: 'Email chưa được xác minh. Vui lòng kiểm tra hộp thư.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  ACCOUNT_DISABLED: 'Tài khoản đã bị khóa hoặc vô hiệu hóa. Liên hệ quản trị viên.',
  NOT_FOUND: 'Không tìm thấy dữ liệu.',
  CONFLICT: 'Dữ liệu đã tồn tại.',
  PAYLOAD_TOO_LARGE: 'Tệp quá lớn (tối đa 10 MB).',
  LOCKED_OUT: 'Tài khoản tạm khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau.',
  RATE_LIMITED: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  INTERNAL: 'Lỗi máy chủ. Vui lòng thử lại.',
  NETWORK_ERROR: 'Không kết nối được máy chủ.',
};

/** Like errorMessage, but shows the server's message for VALIDATION_ERROR (field-level reasons). */
export function actionErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.code === 'VALIDATION_ERROR' && err.message) return err.message;
  return errorMessage(err);
}

export function errorMessage(err: unknown, overrides: Record<string, string> = {}): string {
  if (err instanceof ApiError) {
    return overrides[err.code] ?? ERROR_MESSAGES[err.code] ?? err.message;
  }
  return ERROR_MESSAGES.INTERNAL;
}
