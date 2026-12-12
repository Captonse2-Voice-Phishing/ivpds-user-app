package expo.modules.callguard

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/** Hiện thông báo "số này nằm trong danh sách đen" lúc đang có cuộc gọi tới. */
object CallAlertNotifier {
  private const val CHANNEL_ID = "incoming-call-alerts"
  private const val TAG = "call-guard"

  // Chỉ giữ cảnh báo mới nhất: còn cảnh báo cũ trong thanh thông báo thì Android gộp nhóm và không cho cái mới nổi lên.
  private const val ID = 1

  /** Trả false nếu không hiện được vì thông báo đang bị tắt. */
  fun show(context: Context, number: String, displayNumber: String, match: NumberMatcher.Match): Boolean {
    if (!canNotify(context)) return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "Cảnh báo cuộc gọi đến", NotificationManager.IMPORTANCE_HIGH)
      )
    }
    return post(context, build(context, number, displayNumber, match))
  }

  fun canNotify(context: Context): Boolean {
    val granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
      PackageManager.PERMISSION_GRANTED
    return granted && NotificationManagerCompat.from(context).areNotificationsEnabled()
  }

  private fun build(
    context: Context, number: String, displayNumber: String, match: NumberMatcher.Match
  ): Notification {
    // Tiêu đề phải ngắn: thông báo nổi chỉ hiện khoảng 30 ký tự.
    val title = when (match.source) {
      NumberMatcher.Source.SYSTEM -> "⚠️ Số bị báo cáo lừa đảo"
      NumberMatcher.Source.PRIVATE -> "Trong danh sách đen của bạn"
    }
    val text = if (match.label == null) displayNumber else "$displayNumber · ${match.label}"
    val open = PendingIntent.getActivity(
      context,
      ID,
      Intent(context, AlertOpenActivity::class.java)
        .putExtra(AlertOpenActivity.EXTRA_NUMBER, number)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    return NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_warning)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setContentIntent(open)
      .build()
  }

  private fun post(context: Context, notification: Notification): Boolean = try {
    val manager = NotificationManagerCompat.from(context)
    manager.cancel(TAG, ID)
    manager.notify(TAG, ID, notification)
    true
  } catch (e: SecurityException) {
    // Quyền vừa bị thu hồi.
    false
  }
}
