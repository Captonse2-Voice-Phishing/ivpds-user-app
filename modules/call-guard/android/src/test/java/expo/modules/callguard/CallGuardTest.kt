package expo.modules.callguard

import expo.modules.callguard.NumberMatcher.Source
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CallGuardTest {
  // Cùng bộ ví dụ với PhoneNumbersTest.java của backend: hai bên phải ra cùng một số.
  @Test
  fun normalizesLikeTheBackend() {
    mapOf(
      "0901234567" to "+84901234567",
      "090 123 4567" to "+84901234567",
      "090.123.4567" to "+84901234567",
      "(090) 123-4567" to "+84901234567",
      "84901234567" to "+84901234567",
      "+84901234567" to "+84901234567",
      "+84 901 234 567" to "+84901234567",
      "02812345678" to "+842812345678",
      "+12025550123" to "+12025550123",
      "19001234" to "19001234",
      "113113" to "113113",
    ).forEach { (raw, expected) -> assertEquals(expected, PhoneNumbers.normalize(raw)) }
    listOf(null, "", "   ", "abc", "12345", "09012345678901234", "090-12a-4567", "++84901234567", "0901234567+")
      .forEach { assertNull(it, PhoneNumbers.normalize(it)) }
  }

  private val system = """{"version":"v1","updatedAt":"x","numbers":{"+84901":{"label":"giả danh ngân hàng"},"+84903":{"label":""}}}"""
  private val private = """{"numbers":{"+84901":{"label":"Spam"},"+84902":{"label":"Đòi nợ","categories":["DEBT_COLLECTION"]}}}"""

  @Test
  fun findsTheNumberInTheRightList() {
    assertEquals(NumberMatcher.Match(Source.PRIVATE, "Đòi nợ"), NumberMatcher.find("+84902", system, private))
    assertEquals(NumberMatcher.Match(Source.SYSTEM, null), NumberMatcher.find("+84903", system, private))
    assertNull(NumberMatcher.find("+84904", system, private))
  }

  @Test
  fun theSharedListWinsWhenANumberIsInBoth() {
    assertEquals(NumberMatcher.Match(Source.SYSTEM, "giả danh ngân hàng"), NumberMatcher.find("+84901", system, private))
  }

  @Test
  fun aMissingOrBrokenListDoesNotHideTheOtherOne() {
    assertEquals(Source.PRIVATE, NumberMatcher.find("+84901", null, private)?.source)
    assertEquals(Source.PRIVATE, NumberMatcher.find("+84901", "{broken", private)?.source)
    assertNull(NumberMatcher.find("+84901", null, null))
  }
}
