# RESTful API Specification — HaUI - DMS (v3.0 · CS1 Cầu Diễn)

- **Base URL:** `http://localhost:5000/api`
- **Envelope chuẩn:** `{ code: "OK" | "<ERROR_CODE>", message: string, data: any }`
- **Phân trang chuẩn:** `data: { items, total, page, limit, summary? }` (`limit <= 100`)
- **Xác thực:** `Authorization: Bearer <jwt_7d>` mang claim `tv` (`User.tokenVersion` — kiểm tra thu hồi phiên tức thì, trả `401 TOKEN_REVOKED` nếu phiên đã bị đăng xuất/thu hồi/đổi mật khẩu/khóa).
- **4 vai trò RBAC:** `admin`, `manager`, `staff`, `student`.

---

## 1. Trang Chủ Công Khai & Tiếp Nhận Đơn (`/api/public`, không cần token)

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/health` | Kiểm tra tình trạng server (`status: "healthy"`, `version: "3.0.0"`) |
| `GET` | `/api/public/campuses` | Thông tin KTX Cơ sở 1 (Cầu Diễn — Nhà `A14`, `A15`), địa chỉ hành chính 2026 & **Bảng giá chính thức 2026–2027** (2 hạng `high_quality` & `standard`, 2 kỳ hạn `6_months` & `12_months`) |
| `GET` | `/api/public/announcements` | Bảng tin & Thông báo công khai trên trang chủ KTX (`?campus=&limit=`), sắp xếp theo mức ưu tiên (`urgent > important > normal`) |
| `GET` | `/api/public/periods/open` | Danh sách Đợt đăng ký đang mở (`?studentCode=&faculty=` → tự phân luồng `freshman` vs `returning` từ 4 chữ số đầu MSSV và gắn `eligibility`) |
| `GET` | `/api/public/rooms/available` | Thống kê loại phòng còn chỗ trống lọc theo `?periodId=&campus=&buildingId=&gender=&roomTier=&capacity=&maxFloor=` (trả `roomTypes[]` có `isFull` để khóa loại phòng hết chỗ) |
| `POST` | `/api/contracts/register-online` | **Đăng ký KTX trực tuyến & Tự động xếp phòng 100%** `{ periodId, ...studentFields, roomId?, preferredRoomTier?, preferredCapacity?, term }`. Khóa nguyên tử 1 chỗ tầng thấp → cao, tự gán giới tính nếu phòng trống, tạo hợp đồng `pending_payment` (giữ chỗ 7 ngày), cấp `TK = MK = MSSV` và phát hành **01 hóa đơn đầu kỳ gộp (`initial_payment`)**. Nếu MSSV đã tồn tại, bắt buộc khớp `citizenId`. |
| `GET` | `/api/public/applications/status` | Tra cứu tiến độ giữ chỗ & hợp đồng `?studentCode=&email=` |
| `POST` | `/api/public/applications/cancel` | Sinh viên tự hủy đơn giữ chỗ khi đang `pending` / `pending_payment` chưa đóng tiền `{ studentCode, email, citizenId, reason? }` → hủy hóa đơn nháp & nhả 1 chỗ phòng |

---

## 2. Xác Thực & Quản Lý Tài Khoản (`/api/auth`, `/api/users`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/auth/login` | Công khai | Đăng nhập bằng Email hoặc MSSV (`{ identifier, password, portal? }`), trả JWT mang `tv = user.tokenVersion` |
| `POST` | `/api/auth/logout` | Đã đăng nhập | Đăng xuất & **tăng `tokenVersion` (+1)** vô hiệu hóa ngay JWT hiện tại |
| `GET` | `/api/auth/me` | Đã đăng nhập | Thông tin tài khoản (kèm `student` & `unreadNotifications` nếu là SV) |
| `PATCH` | `/api/auth/change-password` | Đã đăng nhập | Đổi mật khẩu, tắt cờ `mustChangePassword`, **tăng `tokenVersion`** và cấp trả `token` mới xoay vòng |
| `GET` | `/api/users` | `admin` | Danh sách tài khoản (`?role=&isActive=&search=&page=&limit=`) kèm `summary` |
| `POST` | `/api/users` | `admin` | Tạo tài khoản `admin`, `manager` hoặc `staff` (sinh mật khẩu tạm & ghi Audit Log) |
| `PUT` | `/api/users/:id` | `admin` | Cập nhật email, họ tên, vai trò (`admin \| manager \| staff`); đồng bộ 2 chiều `User.email → Student.email` |
| `PATCH` | `/api/users/:id/status` | `admin` | Khóa / mở khóa tài khoản (chặn mở khóa nếu `Student.status === 'inactive'` → `422 STUDENT_INACTIVE`; khóa tài khoản tự tăng `tokenVersion` & ghi Audit Log) |
| `POST` | `/api/users/:id/revoke-sessions` | `admin` | **Thu hồi phiên đăng nhập bắt buộc** — tăng `tokenVersion` (+1) đá ngay toàn bộ JWT đang hoạt động của user đó & ghi Audit Log `USER_REVOKE_SESSIONS` |
| `POST` | `/api/users/:id/reset-password` | `admin`, `manager`, `staff` | Đặt lại mật khẩu tạm, bật `mustChangePassword`, tăng `tokenVersion` & ghi Audit Log (`manager`/`staff` chỉ được reset cho `student`) |

---

## 3. Quản Lý Hồ Sơ Sinh Viên (`/api/students`)
*Quyền: `manager`, `staff`.*

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/students` | Danh sách SV (`?search=&gender=&faculty=&priorityType=&enrollmentYear=&status=&hasAccount=`) |
| `GET` | `/api/students/:id` | Chi tiết SV kèm hợp đồng, công nợ, diện ưu tiên, tình trạng sức khỏe |
| `POST` | `/api/students` | Thêm 1 hồ sơ SV (tự trích `enrollmentYear` từ 4 chữ số đầu MSSV) |
| `POST` | `/api/students/import` | Nhập hàng loạt từ Excel `{ rows: [...] }` (tối đa 1.000 dòng) & ghi Audit Log |
| `PUT` | `/api/students/:id` | Cập nhật hồ sơ SV (đồng bộ `User.studentCode`, `fullName`, `email`) |
| `PATCH` | `/api/students/:id/deactivate` | Vô hiệu hóa hồ sơ (chặn nếu còn hợp đồng hiệu lực/chờ đóng phí, nợ hóa đơn hoặc cọc chưa hoàn); đồng thời khóa `User`, tăng `tokenVersion` & ghi Audit Log |
| `PATCH` | `/api/students/:id/activate` | **Kích hoạt lại hồ sơ SV** từ `inactive` → `active`, tự mở khóa `User` liên kết & ghi Audit Log |

---

## 4. Cơ Sở Vật Chất Cơ Sở 1 — Nhà A14 & A15 (`/api/buildings`, `/api/rooms`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/buildings` | `manager`, `staff` | Danh sách tòa nhà CS1 (`A14`, `A15`, `?campus=cs1&includeInactive=true`) kèm `stats` sức chứa & lấp đầy |
| `POST` | `/api/buildings` | `manager` | Tạo tòa nhà `{ campus: 'cs1', code, name, totalFloors?, description? }` & ghi Audit Log |
| `PUT` | `/api/buildings/:id` | `manager` | Cập nhật tòa nhà (chặn tắt khi còn người ở hoặc hợp đồng giữ chỗ) & ghi Audit Log |
| `GET` | `/api/rooms` | `manager`, `staff` | Danh sách phòng (`?campus=&buildingId=&floor=&gender=&roomTier=&capacity=&status=&availability=has_slot\|full&search=`) kèm `occupied`, `availableSlots` |
| `GET` | `/api/rooms/:id` | `manager`, `staff` | Chi tiết phòng kèm danh sách `occupants[]` (`active` & `pending_payment`) |
| `POST` | `/api/rooms` | `manager` | Tạo phòng `{ buildingId, roomNumber, floor, gender?, roomTier, capacity, hasAirConditioner?, hasWaterHeater?, amenities?, pricePerMonth, depositAmount }` & ghi Audit Log |
| `PUT` | `/api/rooms/:id` | `manager` | Cập nhật phòng — **khóa chỉnh sửa `roomTier`, `capacity`, `pricePerMonth`, `depositAmount` và `gender` khi phòng đang có người ở/giữ chỗ** (`422 ROOM_CONFIG_LOCKED_WHILE_OCCUPIED`) & ghi Audit Log |

---

## 5. Quản Lý Đợt Đăng Ký (`/api/periods`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/periods` | `manager`, `staff` | Danh sách đợt đăng ký (`?campus=&status=&academicYearStart=`) kèm thống kê số lượng hợp đồng |
| `GET` | `/api/periods/:id` | `manager`, `staff` | Chi tiết 1 đợt đăng ký |
| `POST` | `/api/periods` | `manager` | Tạo đợt đăng ký `{ code, name, academicYearStart, campus: 'cs1', targetCohort, allowedFaculties?, excludedFaculties?, allowedTerms, startDate, endDate, paymentDeadlineDays?, status?, description? }`. Chặn trùng khoa giữa `allowedFaculties` & `excludedFaculties` (`400`) và chặn trùng lịch đợt đang mở cùng nhóm đối tượng (`409 PERIOD_OVERLAP`). |
| `PUT` | `/api/periods/:id` | `manager` | Cập nhật cấu hình đợt (áp dụng đủ kiểm tra trùng khoa & trùng đợt mở) & ghi Audit Log |
| `PATCH` | `/api/periods/:id/status` | `manager` | Đóng/mở nhanh đợt `{ status: 'upcoming' \| 'open' \| 'closed' }` (kiểm tra `409 PERIOD_OVERLAP` khi mở) & ghi Audit Log |

---

## 6. Hợp Đồng, Giữ Chỗ Quá Hạn, QR Check-in, Thanh Lý & Hoàn Cọc (`/api/contracts`)
*Quyền: `manager`, `staff` (trừ `POST /api/contracts/register-online` công khai).*

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/contracts` | Danh sách hợp đồng (`?status=&periodId=&campus=&buildingId=&roomId=&term=&isDepositRefunded=&overduePayment=true&search=`) kèm `summary` |
| `GET` | `/api/contracts/:id` | Chi tiết hợp đồng kèm hồ sơ SV, hóa đơn, công nợ điện nước phòng (từ tháng Check-in), mã QR Check-in, thông tin hoàn cọc & `history[]` |
| `PATCH` | `/api/contracts/:id/cancel` | Hủy 1 hợp đồng `pending_payment` chưa đóng phí `{ reason? }` → chuyển hóa đơn nháp sang `cancelled`, nhả 1 chỗ phòng (reset phòng về Trống nếu về `0`) & ghi Audit Log |
| `POST` | `/api/contracts/cancel-overdue` | Hủy hàng loạt toàn bộ hợp đồng `pending_payment` đã quá `paymentDeadline` chưa đóng phí → thu hồi chỗ phòng |
| `POST` | `/api/contracts/checkin-qr` | **Quét mã QR Check-in nhận phòng** `{ checkinCode }` → xác thực hợp đồng `active`, ghi nhận `checkedInAt` (mốc bắt đầu tính trách nhiệm điện nước & mở quyền gửi phiếu báo hỏng/chuyển phòng) & ghi Audit Log |
| `PATCH` | `/api/contracts/:id/terminate` | Thanh lý hợp đồng `active`/`expired` khi sạch nợ 100% (cá nhân + điện nước phòng từ tháng Check-in) → nhả 1 chỗ phòng, tự động đóng phiếu `checkout` sang `completed`, hủy phiếu `repair`/`transfer` đang mở & ghi Audit Log |
| `PATCH` | `/api/contracts/:id/deposit-refund` | Quyết toán hoàn cọc `{ deductionAmount?: number, reason?: string, method?: 'cash' \| 'vietqr' }` → tính `refundAmount = depositAmount - deductionAmount`, tạo phiếu chi `REF-...` (nếu `refundAmount > 0`) & ghi Audit Log |

---

## 7. Điện Nước Theo Mốc Check-in, Hóa Đơn & Webhook VietQR (`/api/utility-readings`, `/api/invoices`, `/api/payments`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/utility-readings/sheet` | `manager`, `staff` | Bảng lưới điện nước theo tòa & tháng `?buildingId=&monthYear=` (tách rõ số SV đã Check-in và SV chưa Check-in) |
| `POST` | `/api/utility-readings/bulk` | `manager`, `staff` | Lưu hàng loạt chỉ số nháp (kiểm tra `oldIndex === previous.newIndex` trừ khi `allowMeterReset: true`) |
| `POST` | `/api/utility-readings/publish` | `manager`, `staff` | Chốt & phát hành 01 hóa đơn phòng (`scope: 'room'`) **chỉ cho phòng đã có ít nhất 1 SV Check-in** (`checkedInAt != null`, bỏ qua phòng chưa Check-in vào `skipped[]`) + bắn Thông báo In-app & Email đồng loạt |
| `GET` | `/api/utility-readings/history` | `manager`, `staff` | Lịch sử điện nước 1 phòng `?roomId=&limit=12` |
| `GET` | `/api/invoices` | `manager`, `staff` | Danh sách hóa đơn (`?status=&type=&scope=&campus=&buildingId=&search=`) kèm `summary` |
| `GET` | `/api/invoices/:id` | `manager`, `staff` | Chi tiết hóa đơn kèm bóc tách `roomFeeAmount`/`depositAmount`, phiếu thu, chỉ số điện nước & thành viên phòng |
| `GET` | `/api/payments` | `manager`, `staff` | Danh sách phiếu thu (`PAY-...`) & phiếu chi hoàn cọc (`REF-...`) (`?paymentType=&method=&type=&from=&to=&search=`) kèm `summary` |
| `POST` | `/api/payments/cash` | `manager`, `staff` | Thu tiền mặt tại quầy `{ invoiceId, payerStudentId?, note? }` *(tự kích hoạt `pending_payment -> active` & sinh QR Check-in nếu là hóa đơn đầu kỳ)* |
| `POST` | `/api/payments/vietqr/confirm` | `manager`, `staff` | Đối soát chuyển khoản VietQR thủ công dự phòng `{ invoiceId, payerStudentId?, transactionCode?, note? }` |
| `POST` | `/api/payments/webhook/vietqr` | **Webhook Secret** | **Tự động gạch nợ VietQR chuẩn SePay/Casso** `{ content, transferAmount, referenceCode, payerStudentId? }` (header `x-webhook-secret`) — idempotent theo `transactionCode`, tự kích hoạt hợp đồng & sinh QR Check-in |
| `POST` | `/api/payments/webhook/simulate` | `manager`, `staff` | Giả lập ngân hàng gọi Webhook báo có `{ invoiceId, payerStudentId? }` phục vụ demo/kiểm thử |

---

## 8. Phiếu Yêu Cầu SV (`/api/requests`) & Bảng Tin (`/api/notifications`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/requests` | `manager`, `staff` | Danh sách phiếu yêu cầu (`?type=repair\|transfer\|checkout&status=&campus=&search=`) kèm `summary` |
| `PATCH` | `/api/requests/:id/status` | `manager`, `staff` | Cập nhật trạng thái phiếu `{ status: 'in_progress' \| 'completed' \| 'rejected', handlerNote?, targetRoomId? }`. *Chuyển phòng (`transfer → completed`) chỉ `manager`, bắt buộc cùng hạng/sức chứa/đơn giá, sạch nợ, đã Check-in và hoán đổi phòng nguyên tử; phiếu `checkout` không cho đóng suông (`409 USE_CONTRACT_TERMINATE`) mà tự đóng khi Thanh lý hợp đồng.* |
| `GET` | `/api/notifications/announcements` | `manager`, `staff` | Danh sách bảng tin KTX đã đăng |
| `POST` | `/api/notifications/announcements` | `manager`, `staff` | Đăng bảng tin mới `{ title, content, priority?: 'urgent'\|'important'\|'normal', campus?: 'cs1'\|'all' }` |
| `DELETE` | `/api/notifications/announcements/:id` | `manager` | Xóa bảng tin |

---

## 9. Cổng Dịch Vụ Sinh Viên (`/api/portal`, Quyền: `student`)

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/portal/profile` | Hồ sơ cá nhân SV |
| `GET` | `/api/portal/my-residence` | Chỗ ở hiện tại (`pending_payment` hoặc `active`), bạn cùng phòng, công nợ (tính từ tháng Check-in) & `unreadNotifications` |
| `GET` | `/api/portal/my-contracts` | Lịch sử hợp đồng của tôi |
| `POST` | `/api/portal/applications` | **Đăng ký / Gia hạn KTX nội bộ** (tự nạp hồ sơ sẵn có, tự động xếp phòng & phát hành 01 hóa đơn gộp `initial_payment`) |
| `GET` | `/api/portal/my-contracts/:id/checkin-qr` | Lấy **Mã QR Check-in** nhận phòng (khi hợp đồng đã `active`) |
| `GET` | `/api/portal/my-invoices` | Hóa đơn cá nhân + hóa đơn điện nước phòng từ tháng Check-in |
| `GET` | `/api/portal/my-invoices/:id` | Chi tiết hóa đơn |
| `GET` | `/api/portal/my-invoices/:id/vietqr` | Sinh mã VietQR động chuẩn NAPAS `{ bankBin, accountNumber, accountName, amount, transferContent, qrImageUrl }` |
| `POST` | `/api/portal/my-invoices/:id/simulate-vietqr` | Giả lập thanh toán VietQR Sandbox trực tiếp trên Cổng SV (gọi cùng pipeline Webhook gạch nợ & tự kích hoạt hợp đồng) |
| `GET` | `/api/portal/my-payments` | Lịch sử phiếu thu & phiếu chi hoàn cọc của tôi |
| `GET` | `/api/portal/my-room/utility-history` | Lịch sử điện nước các tháng đã chốt của phòng |
| `GET` | `/api/portal/requests` | Danh sách phiếu Báo hỏng / Chuyển phòng / Trả phòng đã gửi |
| `POST` | `/api/portal/requests` | Gửi phiếu mới `{ type: 'repair'\|'transfer'\|'checkout', title, description, repairCategory?, targetRoomId?, attachmentUrl? }` *(Báo hỏng & Chuyển phòng yêu cầu đã QR Check-in; Chuyển phòng yêu cầu sạch nợ & cùng hạng phòng)* |
| `PATCH` | `/api/portal/requests/:id/cancel` | SV tự hủy phiếu khi đang `pending` |
| `GET` | `/api/portal/notifications` | Chuông thông báo cá nhân + Bảng tin KTX (kèm `unreadCount`, ưu tiên tin khẩn/quan trọng) |
| `PATCH` | `/api/portal/notifications/:id/read` | Đánh dấu 1 thông báo đã đọc |
| `PATCH` | `/api/portal/notifications/read-all` | Đánh dấu tất cả thông báo cá nhân đã đọc |

---

## 10. Dashboard & Báo Cáo CS1 (`/api/dashboard`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/dashboard/summary` | `manager`, `staff` | KPI tổng quan CS1: tỷ lệ lấp đầy, SV đang ở, hợp đồng chờ đóng phí, phiếu yêu cầu chờ xử lý, công nợ |
| `GET` | `/api/dashboard/occupancy` | `manager`, `staff` | Tỷ lệ lấp đầy chi tiết theo tòa `A14`, `A15` |
| `GET` | `/api/dashboard/revenue` | **`manager`** *(chỉ Manager!)* | Doanh thu thực thu theo tháng (`?year=2026&campus=cs1`), bóc tách `roomFeeAmount` từ hóa đơn gộp `initial_payment` & tiền điện nước, **tự động loại trừ tiền cọc và phiếu chi hoàn cọc** |

---

## 11. Nhật Ký Kiểm Toán Hệ Thống (`/api/audit-logs`, Quyền: chỉ `admin`)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/audit-logs` | **`admin`** *(chỉ Admin!)* | Tra cứu nhật ký kiểm toán append-only toàn hệ thống (`?module=&actorRole=&severity=&from=&to=&search=&page=&limit=`), trả kèm `summary: { total, todayCount, securityCount, financeCount, criticalCount }` phục vụ giám sát bảo mật & đối soát nội bộ |
