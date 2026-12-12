package expo.modules.callguard

import android.content.Context
import android.util.AtomicFile
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException

/**
 * Các file JSON trong bộ nhớ riêng của ứng dụng, để dịch vụ đọc được khi ứng dụng đang đóng. Nằm trong noBackupFilesDir
 * nên không bị đưa vào bản sao lưu của Android: danh sách riêng chỉ có trên máy này.
 */
class NumberStore(context: Context) {
  private val dir = File(context.noBackupFilesDir, "call-guard")

  fun read(name: String): String? = try {
    file(name).readFully().toString(Charsets.UTF_8)
  } catch (e: IOException) {
    null
  }

  /** Ghi trọn vẹn hoặc không ghi gì, kể cả khi máy tắt giữa chừng. */
  fun write(name: String, json: String) {
    dir.mkdirs()
    val file = file(name)
    val stream = file.startWrite()
    try {
      stream.write(json.toByteArray(Charsets.UTF_8))
      file.finishWrite(stream)
    } catch (e: IOException) {
      file.failWrite(stream)
      throw e
    }
  }

  fun alertsEnabled(): Boolean = try {
    JSONObject(read(SETTINGS) ?: "{}").optBoolean("alertsEnabled", false)
  } catch (e: JSONException) {
    false
  }

  fun find(normalized: String): NumberMatcher.Match? = NumberMatcher.find(normalized, read(SYSTEM), read(PRIVATE))

  private fun file(name: String): AtomicFile {
    require(name in NAMES) { "Unknown store: $name" }
    return AtomicFile(File(dir, "$name.json"))
  }

  private companion object {
    const val SETTINGS = "settings"
    const val SYSTEM = "system"
    const val PRIVATE = "private"
    val NAMES = setOf(SETTINGS, SYSTEM, PRIVATE)
  }
}
