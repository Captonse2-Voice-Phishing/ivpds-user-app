package expo.modules.callguard

import android.app.KeyguardManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.telecom.Call
import android.telecom.CallScreeningService

/**
 * Android gọi dịch vụ này khi có cuộc gọi từ số không có trong danh bạ, kể cả khi ứng dụng đang đóng. Mọi cuộc gọi đều
 * được cho đổ chuông; dịch vụ chỉ so số với danh sách trên máy rồi hiện thông báo nếu trùng.
 */
class CallGuardService : CallScreeningService() {
  override fun onScreenCall(callDetails: Call.Details) {
    // Android 9 trở xuống không cho ứng dụng thường giữ vai trò sàng lọc, nên không bao giờ tới đây.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    if (callDetails.callDirection != Call.Details.DIRECTION_INCOMING) return

    // Lỗi khi so số hay hiện thông báo không được làm chậm cuộc gọi.
    val shown = try {
      showAlert(callDetails.handle?.schemeSpecificPart)
    } catch (e: Exception) {
      false
    }
    val allow = Runnable { respondToCall(callDetails, CallResponse.Builder().build()) }
    // Máy đang mở khóa: khung cuộc gọi của Android luôn đè lên thông báo, nên để cảnh báo hiện trước rồi mới đổ chuông.
    // Máy đang khóa thì ngược lại: thông báo nổi lên trên màn hình cuộc gọi, cho đổ chuông ngay.
    if (shown && isInUse()) Handler(Looper.getMainLooper()).postDelayed(allow, READING_TIME_MS) else allow.run()
  }

  private fun showAlert(raw: String?): Boolean {
    val store = NumberStore(this)
    if (!store.alertsEnabled()) return false
    val number = PhoneNumbers.normalize(raw) ?: return false
    val match = store.find(number) ?: return false
    return CallAlertNotifier.show(this, number, raw ?: number, match)
  }

  private fun isInUse() = getSystemService(PowerManager::class.java).isInteractive &&
    !getSystemService(KeyguardManager::class.java).isKeyguardLocked

  private companion object {
    /** Phải ngắn hơn hẳn 5 giây: quá hạn đó Android tự cho cuộc gọi đi tiếp. */
    const val READING_TIME_MS = 2500L
  }
}
