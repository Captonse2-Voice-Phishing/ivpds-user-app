package expo.modules.callguard

/**
 * Chuẩn hóa số điện thoại giống hệt PhoneNumbers.java của backend, để 0901234567, 84901234567 và +84901234567 là một số.
 * Sửa một bên thì phải sửa bên kia.
 */
object PhoneNumbers {
  private val separators = Regex("[\\s.()-]")
  private val canonical = Regex("\\+?[0-9]{6,15}")

  /** Trả null nếu không phải số điện thoại (số ẩn, rỗng, mã dịch vụ ngắn). */
  fun normalize(raw: String?): String? {
    val digits = raw?.trim()?.replace(separators, "") ?: return null
    return when {
      !canonical.matches(digits) -> null
      digits.startsWith("+") -> digits
      digits.startsWith("0") && digits.length >= 10 -> "+84" + digits.substring(1)
      digits.startsWith("84") && digits.length >= 11 -> "+$digits"
      else -> digits
    }
  }
}
