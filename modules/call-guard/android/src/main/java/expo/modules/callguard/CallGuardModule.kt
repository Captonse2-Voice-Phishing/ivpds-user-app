package expo.modules.callguard

import android.Manifest
import android.app.role.RoleManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.provider.CallLog
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ROLE_REQUEST_CODE = 7301

class CallGuardModule : Module() {
  private var rolePromise: Promise? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val roleManager: RoleManager?
    get() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) context.getSystemService(RoleManager::class.java) else null

  override fun definition() = ModuleDefinition {
    Name("CallGuard")

    Function("getStatus") {
      val role = roleManager
      val supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
        role?.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) == true
      mapOf(
        "supported" to supported,
        "roleHeld" to isRoleHeld(),
        "callLogGranted" to hasCallLogPermission(),
        "notificationsEnabled" to CallAlertNotifier.canNotify(context)
      )
    }

    // Mở hộp thoại của Android để chọn ứng dụng sàng lọc cuộc gọi; trả về true nếu người dùng đã chọn IVPDS.
    AsyncFunction("requestScreeningRole") { promise: Promise ->
      val role = roleManager
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || role == null) {
        throw CodedException("CALL_SCREENING_UNSUPPORTED", "Call screening needs Android 10 or later.", null)
      }
      rolePromise?.resolve(false)
      rolePromise = promise
      appContext.throwingActivity.startActivityForResult(
        role.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING), ROLE_REQUEST_CODE
      )
    }

    OnActivityResult { _, result ->
      if (result.requestCode == ROLE_REQUEST_CODE) {
        rolePromise?.resolve(isRoleHeld())
        rolePromise = null
      }
    }

    AsyncFunction("getCallLog") { limit: Int ->
      if (!hasCallLogPermission()) {
        throw CodedException("CALL_LOG_PERMISSION", "READ_CALL_LOG is not granted.", null)
      }
      readCallLog(limit)
    }

    Function("normalize") { number: String -> PhoneNumbers.normalize(number) }

    Function("readStore") { name: String -> NumberStore(context).read(name) }

    Function("writeStore") { name: String, json: String -> NumberStore(context).write(name, json) }

    Function("takeOpenedNumber") { AlertOpenActivity.takeOpenedNumber() }
  }

  private fun isRoleHeld() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
    roleManager?.isRoleHeld(RoleManager.ROLE_CALL_SCREENING) == true

  private fun hasCallLogPermission() =
    ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED

  private fun readCallLog(limit: Int): List<Map<String, Any?>> {
    val columns = arrayOf(
      CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.DATE, CallLog.Calls.DURATION, CallLog.Calls.TYPE
    )
    val result = mutableListOf<Map<String, Any?>>()
    context.contentResolver.query(CallLog.Calls.CONTENT_URI, columns, null, null, "${CallLog.Calls.DATE} DESC")?.use { c ->
      while (result.size < limit && c.moveToNext()) {
        result += mapOf(
          "number" to c.getString(0),
          "normalized" to PhoneNumbers.normalize(c.getString(0)),
          "name" to c.getString(1),
          "at" to c.getLong(2).toDouble(),
          "durationSeconds" to c.getLong(3).toDouble(),
          "type" to when (c.getInt(4)) {
            CallLog.Calls.INCOMING_TYPE -> "INCOMING"
            CallLog.Calls.OUTGOING_TYPE -> "OUTGOING"
            CallLog.Calls.MISSED_TYPE -> "MISSED"
            CallLog.Calls.REJECTED_TYPE -> "REJECTED"
            CallLog.Calls.BLOCKED_TYPE -> "BLOCKED"
            else -> "OTHER"
          }
        )
      }
    }
    return result
  }
}
