package expo.modules.callguard

import org.json.JSONException
import org.json.JSONObject

/**
 * So một số với hai danh sách đã lưu. Mỗi danh sách là JSON do ứng dụng ghi (src/callAlerts/callAlertStore.ts), phần
 * được đọc ở đây là `numbers: { số: { label } }`.
 */
object NumberMatcher {
  enum class Source { SYSTEM, PRIVATE }

  data class Match(val source: Source, val label: String?)

  /** Số nằm trong cả hai danh sách thì ưu tiên danh sách chung. */
  fun find(normalized: String, systemJson: String?, privateJson: String?): Match? =
    find(normalized, systemJson, Source.SYSTEM) ?: find(normalized, privateJson, Source.PRIVATE)

  private fun find(normalized: String, json: String?, source: Source): Match? {
    if (json == null) return null
    val entry = try {
      JSONObject(json).optJSONObject("numbers")?.optJSONObject(normalized)
    } catch (e: JSONException) {
      null
    } ?: return null
    return Match(source, entry.optString("label").ifBlank { null })
  }
}
