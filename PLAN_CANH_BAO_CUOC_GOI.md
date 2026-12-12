# Kế hoạch: cảnh báo cuộc gọi đến và danh sách đen riêng (bản 1.1)

Trạng thái: **đã viết xong code T1–T5 và thử trên máy ảo** (mục 7). Còn lại: thử trên điện thoại thật, merge, deploy
backend. Ngày lập: 2026-12-12.

## 1. Mục tiêu

1. Khi có số gọi tới nằm trong danh sách đen, app hiện một thông báo nhỏ. App không nghe, ghi âm, từ chối hay tắt
   chuông cuộc gọi.
2. Người dùng xem lịch sử cuộc gọi của máy trong app và thêm một số vào **danh sách đen riêng**.
3. Danh sách đen **toàn hệ thống** giữ như hiện nay: người dùng báo cáo, admin duyệt thì số mới vào danh sách.

| | Danh sách riêng | Danh sách toàn hệ thống |
|---|---|---|
| Ai thêm | Người dùng, có hiệu lực ngay | Admin, khi duyệt báo cáo hoặc tự thêm |
| Cần admin duyệt | Không | Có (ghi âm đính kèm là tùy chọn) |
| Nơi lưu | Trên máy đó; nếu người dùng bật chia sẻ (mục 9) thì số và danh mục được gửi thêm lên máy chủ | Database, app tải một bản sao về máy |
| Ai được cảnh báo | Chỉ máy đó | Mọi người dùng bật tính năng |
| Nội dung thông báo | "Trong danh sách đen của bạn" + danh mục | "⚠️ Số bị báo cáo lừa đảo" + lý do |

Số nằm trong cả hai danh sách: chỉ hiện một thông báo, dùng nội dung toàn hệ thống. Số không nằm trong danh sách nào:
không hiện gì.

Không làm trong bản này: tự chặn cuộc gọi, cảnh báo che màn hình, iPhone, cuộc gọi Zalo/Messenger.

## 2. Luồng hoạt động

```
Có cuộc gọi tới
  → Android gọi CallScreeningService của IVPDS (kể cả khi app đang đóng)
  → chuẩn hóa số, so với 2 danh sách lưu trên máy (không cần mạng, dưới 0,1 giây)
  → không trùng: cho đổ chuông ngay
  → trùng, máy đang khóa: hiện thông báo và cho đổ chuông ngay
  → trùng, máy đang mở khóa: hiện thông báo, 2,5 giây sau mới đổ chuông
Bấm vào thông báo → mở app, màn hình Tra cứu với số đó
```

Vì sao chờ 2,5 giây: khi máy đang mở khóa, khung cuộc gọi của Android luôn đè lên mọi thông báo khác, và thông báo gửi
sau đó cũng không nổi lên được. Không chờ thì cảnh báo chỉ lóe lên khoảng 1 giây. Android cho tối đa 5 giây.

Số gọi đến được so ngay trên máy và **không gửi lên máy chủ**.

## 3. Quyền cần xin

| Quyền | Để làm gì | Nếu người dùng từ chối |
|---|---|---|
| Vai trò "ứng dụng sàng lọc cuộc gọi" (Android 10+) | Biết số đang gọi tới | Không có cảnh báo; phần còn lại vẫn dùng được |
| Thông báo (Android 13+) | Hiện cảnh báo | Như trên |
| `READ_CALL_LOG` | Đọc lịch sử cuộc gọi | Vẫn thêm số vào danh sách riêng bằng cách nhập tay |

Mỗi quyền chỉ được hỏi khi người dùng bật đúng tính năng đó, kèm lời giải thích trước khi hộp thoại của Android hiện ra.

## 4. Giới hạn đã biết

- **Số đã lưu trong danh bạ** không được Android chuyển cho app, trừ khi xin thêm quyền đọc danh bạ. Bản này không xin.
  Khi người dùng thêm một số có tên trong danh bạ, app báo trước là số này sẽ không có cảnh báo.
- **Thông báo nổi chỉ hiện khi máy đang mở khóa.** Khi máy khóa, màn hình cuộc gọi có thể che thông báo; thông báo vẫn
  nằm trong thanh thông báo.
- **Mỗi máy chỉ có một ứng dụng sàng lọc.** Đang dùng Truecaller hoặc tương tự thì phải đổi sang IVPDS.
- **`READ_CALL_LOG` là quyền bị hạn chế chặt:** Android chỉ cấp khi trình cài đặt cho phép. Cài bằng file APK có được cấp
  hay không thì **CHƯA KIỂM CHỨNG**, là việc đầu tiên của bước T0.
- **Google Play** chỉ cho quyền này với ứng dụng gọi điện/SMS/trợ lý mặc định; nhận diện số rác chỉ là ngoại lệ phải xin
  duyệt. Bản cài bằng APK không qua khâu này.
- **Danh sách hệ thống trên máy có thể cũ** nếu lâu không mở app. App hiện thời điểm cập nhật gần nhất.
- Số ẩn và số giả mạo không nhận ra được. Không có cảnh báo không có nghĩa là an toàn.

## 5. Các bước

### T0. Thử kỹ thuật trên điện thoại thật (cổng kiểm tra)

Viết bản tối thiểu của module và cài bằng APK lên điện thoại. Trả lời bốn câu hỏi:

1. Có xin được vai trò sàng lọc cuộc gọi khi cài bằng APK không?
2. Có được cấp `READ_CALL_LOG` khi cài bằng APK không?
3. Thông báo hiện ra thế nào khi máy mở khóa, khi máy khóa, khi app đã đóng hẳn?
4. Khai báo trong module có tự vào APK qua `expo prebuild` không?

Nếu câu 1 không đạt: dừng và xem lại cả tính năng. Nếu chỉ câu 2 không đạt: thay lịch sử máy bằng **danh sách số lạ vừa
gọi tới** do chính dịch vụ sàng lọc ghi lại từ lúc bật tính năng, không cần `READ_CALL_LOG`.

### T1. Backend

| Việc | Chi tiết |
|---|---|
| API tải danh sách | `GET /api/v1/blacklist/numbers` (cần đăng nhập): các số đang bị chặn kèm lý do. Trả `ETag`; danh sách không đổi thì trả `304` để khỏi tải lại |
| Tài liệu | `docs/API_BACKEND.md` |

Chỉ thêm API mới, không đổi API đang có: báo cáo số vẫn nhận số điện thoại kèm hoặc không kèm cuộc gọi. Không cần
migration và không lưu danh sách riêng trên máy chủ.

### T2. Module Android `modules/call-guard` (Kotlin)

Là Expo local module, không sửa tay thư mục `android/`.

| Thành phần | Nhiệm vụ |
|---|---|
| `CallGuardService` | `CallScreeningService`: chỉ xử lý cuộc gọi đến, luôn cho đổ chuông |
| `NumberMatcher` | So số với hai danh sách, ưu tiên danh sách chung |
| `AlertOpenActivity` | Nhận việc bấm cảnh báo, mở app đúng số vừa bấm |
| `NumberStore` | Lưu hai danh sách trong bộ nhớ riêng của app, dịch vụ đọc được khi app đóng; không đưa vào bản sao lưu của Android |
| `PhoneNumbers.kt` | Chuẩn hóa số giống hệt `PhoneNumbers.java` của backend, để `0901...` và `+84901...` là một |
| `CallGuardModule` | Đọc 100 cuộc gọi gần nhất: số, tên, thời điểm, thời lượng, loại |
| Cầu nối sang TypeScript | Hỏi/xin quyền, đọc/ghi danh sách, đọc lịch sử, nhận số khi bấm thông báo |

Android dưới 10 và iOS: module báo "không hỗ trợ", app ẩn phần cảnh báo.

### T3. Đồng bộ danh sách hệ thống

- Hỏi bản mới mỗi lần khởi động app (không đổi thì máy chủ trả `304`), và khi quay lại app nếu bản trên máy cũ hơn 6
  giờ. Tải lỗi thì giữ bản cũ.
- Thay toàn bộ mỗi lần tải, để số admin đã gỡ cũng biến mất khỏi máy.
- Đăng xuất: giữ cả hai danh sách, cảnh báo vẫn chạy. Danh sách riêng gắn với **máy**, không gắn với tài khoản.

### T4. Màn hình

| Màn hình | Nội dung |
|---|---|
| **Cuộc gọi gần đây** (mới) | Lịch sử của máy, đánh dấu số nằm trong danh sách đen. Bấm một số: *Thêm vào danh sách đen của tôi*, *Tra cứu*, *Báo cáo*, *Phân tích ghi âm* |
| **Danh sách đen của tôi** (mới) | Xem, thêm bằng tay, sửa danh mục và ghi chú, xóa |
| **Chọn danh mục** (mới) | Hiện khi thêm một số vào danh sách riêng, từ lịch sử hoặc nhập tay (xem bên dưới) |
| **Tài khoản** (sửa) | Công tắc "Cảnh báo khi có cuộc gọi đến", trạng thái từng quyền, thời điểm cập nhật danh sách |
| **Phân tích** (sửa) | Nhận sẵn số và thời điểm gọi từ lịch sử |
| **Báo cáo số** (giữ nguyên) | Nhận sẵn số từ lịch sử, gửi được cả khi không có ghi âm |

**Danh mục của danh sách riêng** (người dùng yêu cầu 2026-12-12): Spam, Tiếp thị qua điện thoại, Lừa đảo, Đòi nợ, Cuộc
gọi tự động, Khảo sát. Chọn được nhiều mục, có thể bỏ trống, kèm ghi chú tùy chọn. Danh mục lưu trên máy cùng với số và
hiện trong thông báo, ví dụ "Trong danh sách đen của bạn / 0901111222 · Đòi nợ".

Danh sách lịch sử chỉ hiện trên máy. Chỉ khi người dùng bấm *Tra cứu*, *Báo cáo* hoặc gửi ghi âm, số đó mới được gửi
lên máy chủ.

### T5. Kiểm thử

| Phần | Kiểm tra |
|---|---|
| Backend | API danh sách: đúng số đang chặn, `304`, chưa đăng nhập `401`.  Chạy lại toàn bộ test |
| Kotlin | Chuẩn hóa số cùng bộ ví dụ với backend; so khớp; thứ tự ưu tiên khi trùng cả hai danh sách |
| App | Các màn hình, từ chối quyền, máy không hỗ trợ, đồng bộ lỗi; lint và typecheck |
| Máy ảo | Giả lập cuộc gọi tới từ số trong danh sách riêng, danh sách hệ thống, số thường |
| **Điện thoại thật** | Như trên, thêm: app đóng hẳn, máy khóa, sau khi khởi động lại máy, tắt mạng, số trong danh bạ |

Mục nào chưa thử được thì ghi **NOT VERIFIED**.

### T6. Phát hành

1. Merge và deploy backend lên AWS.
2. Build APK `1.1.0` (`versionCode` 2) ký bằng cùng khóa, cài đè lên bản 1.0.0.

App 1.0.0 vẫn chạy bình thường với backend mới, nên người dùng cập nhật lúc nào cũng được.

## 6. Quyết định đã chốt (2026-12-12)

1. **Danh sách riêng lưu trên máy** (sau đó bổ sung tùy chọn chia sẻ, mục 9)**:** gỡ app hoặc đổi điện thoại là mất, không khôi phục được. Chấp nhận.
2. **Báo cáo lên hệ thống giữ như cũ:** không bắt buộc ghi âm, vì số chỉ vào danh sách chung khi admin duyệt.
3. **Có điện thoại Android 10 trở lên** và một số khác để gọi thử ở T0 và T5.

## 7. Kết quả kiểm thử (2026-12-12)

| Phần | Kết quả |
|---|---|
| Backend | 216/216 test |
| App | 315/315 test, lint và typecheck sạch |
| Kotlin | 4/4 test |

Trên máy ảo Android 16, bản app đầy đủ nối với backend local:

| Trường hợp | Kết quả |
|---|---|
| Xin vai trò sàng lọc, quyền thông báo, quyền nhật ký cuộc gọi (cài bằng `adb`) | Đạt |
| Số trong danh sách riêng, danh sách chung; nhiều cuộc liên tiếp | Có cảnh báo |
| Số thường | Không cảnh báo, không bị chậm |
| App đã đóng, máy khóa, mất mạng, vừa khởi động lại máy | Có cảnh báo |
| Số đã lưu trong danh bạ; công tắc đã tắt | Không cảnh báo, đúng thiết kế |
| Bấm cảnh báo khi app đang mở, ở nền, đã bị tắt | Mở Tra cứu đúng số |

**NOT VERIFIED**, phải thử trên điện thoại thật: cài bằng file APK có được cấp vai trò và `READ_CALL_LOG` không; cảnh báo
hiện thế nào trên giao diện gọi điện của từng hãng; hãng máy có tự tắt app chạy nền không; danh sách chung tải từ AWS (cần
deploy backend trước).

## 8. Tài liệu tham khảo

- CallScreeningService: https://developer.android.com/reference/android/telecom/CallScreeningService
- READ_CALL_LOG: https://developer.android.com/reference/android/Manifest.permission#READ_CALL_LOG
- Chính sách Google Play: https://support.google.com/googleplay/android-developer/answer/10208820
- Thông báo nổi: https://developer.android.com/develop/ui/compose/notifications
- Expo local module: https://docs.expo.dev/modules/get-started/

## 9. Chia sẻ danh sách đen riêng (bổ sung theo yêu cầu, 2026-12-12)

Người dùng có thể chọn chia sẻ ẩn danh danh sách riêng. Người khác tra cứu sẽ thấy:

| Tình trạng số | Màn hình Tra cứu |
|---|---|
| Admin đã duyệt | Đỏ: "Số lừa đảo đã được kiểm chứng" + lý do |
| Chưa duyệt, có người khác chia sẻ | Vàng: "3 người dùng khác đã đưa số này vào danh sách đen", "Lý do: Lừa đảo (2), Spam (1)", kèm lời nhắc chưa được kiểm chứng |
| Không có gì | Như cũ |

Quy tắc:

- Mặc định tắt, gắn với tài khoản đã bật. Chỉ gửi số và danh mục, **không gửi ghi chú**.
- API tra cứu chỉ trả số lượng, không trả ai đã chia sẻ. Máy chủ vẫn lưu tài khoản nào chia sẻ, để mỗi người tính một
  lần và để gỡ được.
- Thêm, sửa, xóa số thì gửi lại toàn bộ danh sách. Mất mạng thì tự gửi lại khi mở app. Tắt chia sẻ là xóa trên máy chủ.
- Không gây cảnh báo cuộc gọi đến và không thay cho *Báo cáo số*.
- Tối đa 200 số mỗi tài khoản. Tài khoản bị khóa thì chia sẻ của nó không còn được tính.

Giới hạn: một người tạo nhiều tài khoản vẫn làm tăng được số lượt. Hai máy dùng chung một tài khoản thì máy gửi sau ghi đè
máy gửi trước.
