package expo.modules.callguard

import android.app.Activity
import android.os.Bundle

/**
 * Nơi đến của việc bấm cảnh báo: ghi nhận số rồi mở ứng dụng, không có giao diện.
 *
 * Không gắn số thẳng vào Intent mở màn hình chính: khi Android khôi phục ứng dụng đã bị tắt, màn hình đó nhận lại Intent
 * của lần mở trước và sẽ tra nhầm số cũ.
 */
class AlertOpenActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    openedNumber = intent.getStringExtra(EXTRA_NUMBER)
    packageManager.getLaunchIntentForPackage(packageName)?.let(::startActivity)
    finish()
  }

  companion object {
    const val EXTRA_NUMBER = "number"

    @Volatile
    private var openedNumber: String? = null

    /** Số của cảnh báo vừa được bấm; mỗi lần bấm chỉ trả về một lần. */
    fun takeOpenedNumber(): String? = openedNumber.also { openedNumber = null }
  }
}
