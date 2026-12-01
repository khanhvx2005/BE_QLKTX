# ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS) — CHUẨN NGHIỆP VỤ HaUI 2026 (v3.0 · CS1 Cầu Diễn)
### HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ ĐẠI HỌC CÔNG NGHIỆP HÀ NỘI (HaUI - DMS)

- **Đơn vị áp dụng:** Trung tâm Hỗ trợ sinh viên / Trung tâm Ký túc xá Trường Đại học Công nghiệp Hà Nội — **Ký túc xá Cơ sở 1 (Cầu Diễn)** (`ssc.haui.edu.vn`)
- **Địa chỉ hành chính 2026:** Ngõ 296 / Số 298 Đường Cầu Diễn, Phường Tây Tựu, TP. Hà Nội (Văn phòng trực tại Tầng 1 nhà `A14`; 2 tòa nội trú `A14` & `A15`, 40 phòng >30m² khép kín: 16 phòng Chất lượng cao + 24 phòng Tiêu chuẩn).
- **Kiến trúc:** Modular Monolith (Node.js 22 + Express 5 + MongoDB/Mongoose 9 · React 19 + Vite 8 + Ant Design 6) — **12 Modules · 12 Collections · 4 Vai trò RBAC**.

---

## 1. Tác nhân Hệ thống (4 Vai trò RBAC + Khách công khai)

| Mã | Tác nhân | Mã Role | Quyền hạn & Trách nhiệm cốt lõi | Phương thức cấp tài khoản |
|---|---|---|---|---|
| **AC-1** | **Quản trị Hệ thống** | `admin` | Quản trị kỹ thuật & giám sát bảo mật: quản lý tài khoản người dùng, phân quyền, khóa/mở tài khoản, đặt lại mật khẩu, **thu hồi phiên đăng nhập bắt buộc (`tokenVersion`)** và tra cứu **Nhật ký kiểm toán toàn hệ thống (`audit_logs`)**. **Tách biệt khỏi vận hành KTX và doanh thu.** | Khởi tạo qua `seed.js` |
| **AC-2** | **Trưởng ban QLKTX** | `manager` | Lãnh đạo KTX Cơ sở 1: mở/đóng **Đợt đăng ký**, quản lý cấu hình Tòa nhà `A14`/`A15` & Phòng (khóa sửa giá/hạng khi phòng có người ở), phê duyệt **chuyển phòng cùng hạng nguyên tử**, **độc quyền xem Báo cáo Doanh thu thực thu (tách cọc)** và toàn bộ quyền vận hành của `staff`. | Do `admin` tạo |
| **AC-3** | **Cán bộ Quản sinh** | `staff` | Vận hành hằng ngày: quản lý hồ sơ SV & Import Excel, kích hoạt/vô hiệu hóa hồ sơ SV, hủy hợp đồng giữ chỗ quá hạn, **quét QR Check-in**, chốt công tơ điện nước theo mốc Check-in, thu tiền mặt/VietQR, xử lý báo hỏng, nghiệm thu thanh lý & quyết toán hoàn cọc có khấu trừ, đăng bảng tin KTX. | Do `admin` tạo |
| **AC-4** | **Sinh viên nội trú** | `student` | Đổi mật khẩu lần đầu, xem phòng ở & bạn cùng phòng, in **Hợp đồng A4**, lấy **Mã QR Check-in**, thanh toán **01 hóa đơn gộp đầu kỳ** & hóa đơn điện nước qua **VietQR động**, gửi **Phiếu yêu cầu (báo hỏng / chuyển phòng cùng hạng / trả phòng)**, nhận **Chuông thông báo ưu tiên**, đăng ký/gia hạn nội bộ. | Tự động tạo khi nộp đơn KTX (`TK = MK = MSSV`, `mustChangePassword = true`) |
| **AC-5** | **Khách / SV chưa có TK** | *(Guest)* | Xem Trang chủ KTX CS1 công khai (Bảng giá 2026–2027, Bảng tin, Đợt đang mở), đăng ký KTX trực tuyến & tự động xếp phòng 100%, tra cứu và tự hủy giữ chỗ khi chưa đóng phí. | Không yêu cầu đăng nhập |

---

## 2. Sơ đồ Use Case Tổng quát (HaUI - DMS v3.0)

```mermaid
flowchart LR
    Admin(("Quản trị Hệ thống (Admin)"))
    Manager(("Trưởng ban KTX (Manager)"))
    Staff(("Cán bộ KTX (Staff)"))
    Student(("Sinh viên nội trú (Student)"))
    Guest(("SV mới / Khách (Guest)"))

    subgraph SYS["HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ HaUI - DMS v3.0 (CS1)"]
        UC1["Quản lý tài khoản, Thu hồi phiên & Tra cứu Nhật ký kiểm toán"]
        UC2["Quản lý Đợt đăng ký & Cấu hình Tòa nhà A14-A15 / Phòng"]
        UC3["Xem Báo cáo Doanh thu (tách cọc) & Thống kê lấp đầy CS1"]
        UC4["Quản lý hồ sơ Sinh viên, Kích hoạt/Vô hiệu hóa & Import Excel"]
        UC5["Quản lý Hợp đồng giữ chỗ, Hủy quá hạn & Quét mã QR Check-in"]
        UC6["Ghi điện nước theo mốc Check-in, Chốt HĐ Phòng & Bắn thông báo"]
        UC7["Thu tiền mặt & Tự động gạch nợ Webhook VietQR"]
        UC8["Thanh lý hợp đồng sạch nợ & Quyết toán hoàn cọc có khấu trừ"]
        UC9["Xử lý Phiếu yêu cầu (Báo hỏng / Chuyển phòng cùng hạng / Trả phòng) & Bảng tin"]
        UC10["Xem Trang chủ CS1, Nộp đơn tự động xếp phòng, Tra cứu & Tự hủy giữ chỗ"]
        UC11["Đăng nhập tách cổng, Đổi MK lần đầu, Xem Phòng, In HĐ A4 & QR Check-in"]
        UC12["Thanh toán VietQR, Gửi yêu cầu trực tuyến, Gia hạn & Nhận thông báo"]
    end

    Admin --> UC1
    Manager --> UC2
    Manager --> UC3
    Manager --> UC4
    Manager --> UC5
    Manager --> UC6
    Manager --> UC7
    Manager --> UC8
    Manager --> UC9
    Staff --> UC4
    Staff --> UC5
    Staff --> UC6
    Staff --> UC7
    Staff --> UC8
    Staff --> UC9
    Guest --> UC10
    Student --> UC11
    Student --> UC12
```

---

## 3. Yêu cầu Chức năng Chi tiết (12 Phân hệ Nghiệp vụ)

### M1 – Xác thực & Quản lý Tài khoản (`/api/auth`, `/api/users`)
- **FR-01 (Đăng nhập tách cổng & JWT `tokenVersion`):** Đăng nhập bằng Email hoặc MSSV + mật khẩu; cấp JWT hạn 7 ngày mang claim `tv = user.tokenVersion`. Kiểm tra mật khẩu trước khi báo khóa tài khoản (`403 ACCOUNT_LOCKED`). Mọi thay đổi phiên (đăng xuất, đổi mật khẩu, reset mật khẩu, khóa tài khoản, thu hồi phiên) đều tăng `tokenVersion` để thu hồi JWT cũ tức thì (`401 TOKEN_REVOKED`).
- **FR-02 (Cưỡng bức đổi mật khẩu lần đầu):** Khi `mustChangePassword === true`, chặn toàn bộ API nghiệp vụ (`403 MUST_CHANGE_PASSWORD`) trừ `/auth/me`, `/auth/logout`, `/auth/change-password`. Đổi mật khẩu thành công tự xoay vòng cấp trả JWT mới.
- **FR-03 (Quản trị tài khoản & Thu hồi phiên — Chỉ `admin`):** Xem/lọc danh sách, tạo tài khoản `admin`/`manager`/`staff`, sửa (đồng bộ 2 chiều `User.email → Student.email`), khóa/mở khóa (chặn mở khóa khi `Student.status === 'inactive'` → `422 STUDENT_INACTIVE`, chặn tự khóa mình và chặn khóa `admin` cuối cùng), **thu hồi phiên đăng nhập bắt buộc (`POST /api/users/:id/revoke-sessions`)**. `manager` và `staff` chỉ được reset mật khẩu tạm cho `student`.

### M2 – Nhật ký Kiểm toán Hệ thống (`/api/audit-logs`, Chỉ `admin`)
- **FR-05 (Truy vết bất biến `audit_logs`):** Tự động ghi nhận append-only (không cho sửa/xóa) các sự kiện nhạy cảm trên 8 miền (`auth`, `user`, `student`, `room`, `period`, `contract`, `payment`, `request`) với 3 mức nghiêm trọng (`info`, `warning`, `critical`), kèm thông tin tác nhân, đối tượng và `metadata` JSON. Chỉ `admin` được tra cứu, lọc theo phân hệ/vai trò/mức độ/khoảng ngày/từ khóa và xem KPI tổng hợp.

### M3 – Hồ sơ Sinh viên HaUI (`/api/students`)
- **FR-10 (Quản lý, Kích hoạt lại & Import Excel):** Phân trang, tìm kiếm, xem chi tiết hồ sơ kèm hợp đồng và công nợ; tự trích `enrollmentYear` từ 4 chữ số đầu MSSV; hỗ trợ Import Excel tối đa 1.000 dòng/lần; chặn vô hiệu hóa khi còn hợp đồng hoạt động/chờ đóng phí, nợ hóa đơn hoặc cọc chưa hoàn; hỗ trợ kích hoạt lại hồ sơ (`PATCH /api/students/:id/activate`) tự mở khóa `User` liên kết.

### M4 – Cơ sở Vật chất CS1 — Nhà A14 & A15 (`/api/buildings`, `/api/rooms`)
- **FR-20 (Quản lý Tòa nhà CS1):** Quản lý tòa `A14`, `A15` (`campus: 'cs1'`, chỉ `manager`); chặn tắt tòa nhà khi còn người ở hoặc hợp đồng giữ chỗ.
- **FR-21 (Quản lý Phòng cấp Phòng & Khóa cấu hình khi có người ở):** Cấu hình 2 hạng `high_quality` (3/4/6 người: `930k / 700k / 470k`) và `standard` (4/6 người: `550k / 380k`), cọc `500.000đ`, giới tính phòng động (`gender = null | male | female`), bộ đếm nguyên tử `occupiedCount`. **Chặn thay đổi `roomTier`, `capacity`, `pricePerMonth`, `depositAmount` và `gender` khi phòng đang có người ở/giữ chỗ** (`422 ROOM_CONFIG_LOCKED_WHILE_OCCUPIED`).

### M5 – Đợt Đăng Ký KTX & Phân Luồng Tự Động (`/api/periods`, `/api/public`)
- **FR-25 (Quản lý Đợt đăng ký — `manager`):** Cấu hình `academicYearStart`, `campus: 'cs1'`, `targetCohort` (`freshman | returning | all`), `allowedFaculties`/`excludedFaculties` (chặn trùng khoa `400`), `allowedTerms` (`6_months`, `12_months`), `startDate..endDate`, `paymentDeadlineDays` (mặc định 7 ngày). Chặn mở chồng lấn nhiều đợt `open` cho cùng nhóm đối tượng (`409 PERIOD_OVERLAP`).
- **FR-26 (Cổng công khai CS1):** Công khai bảng giá 2026–2027, bảng tin ưu tiên, các đợt đang mở và số chỗ trống theo loại phòng (khóa loại phòng hết chỗ).

### M6 – Đăng Ký Tự Động 100%, Chờ Đóng Phí, QR Check-in, Thanh Lý & Hoàn Cọc (`/api/contracts`)
- **FR-30 (Đăng ký trực tuyến & Tự động xếp phòng 100%):** Cả Cổng công khai (`POST /api/contracts/register-online`, xác thực khớp `citizenId` nếu MSSV đã tồn tại) lẫn Gia hạn nội bộ (`POST /api/portal/applications`) đều tự động kiểm tra điều kiện đợt theo 4 số đầu MSSV và Khoa, khóa nguyên tử 1 chỗ từ tầng thấp lên cao (tự gán giới tính nếu mở phòng trống), tạo hợp đồng `pending_payment` giữ chỗ 7 ngày, cấp `TK = MK = MSSV` và phát hành **01 hóa đơn đầu kỳ gộp (`initial_payment` = Tiền phòng cả kỳ + Tiền cọc tài sản)**.
- **FR-31 (Hủy giữ chỗ quá hạn):** Hỗ trợ SV tự hủy khi chưa đóng tiền và `manager`/`staff` hủy đơn lẻ hoặc hủy hàng loạt quá hạn (`POST /api/contracts/cancel-overdue`) → hủy hóa đơn nháp sang `cancelled`, giải phóng chỗ phòng và reset phòng về Trống nếu `occupiedCount` về `0`.
- **FR-32 (Quét Mã QR Check-in):** Khi đóng đủ hóa đơn đầu kỳ, hợp đồng tự nâng sang `active` và sinh `checkinCode`. Cán bộ quét mã (`POST /api/contracts/checkin-qr`) ghi nhận `checkedInAt` — mở mốc chia tiền điện nước tháng và mở quyền gửi phiếu báo hỏng/chuyển phòng.
- **FR-33 (Thanh lý & Hoàn cọc có khấu trừ):** Kiểm tra sạch 100% công nợ (cá nhân + điện nước phòng từ tháng Check-in) → `terminate` nhả chỗ phòng và **tự động đóng phiếu `checkout` sang `completed`** (một nguồn sự thật). Bước `PATCH /api/contracts/:id/deposit-refund` tính `refundAmount = depositAmount - deductionAmount` và tạo phiếu chi `REF-...` nếu `refundAmount > 0`.

### M7 & M8 – Điện Nước Theo Mốc Check-in, Hóa Đơn & Webhook VietQR (`/api/utility-readings`, `/api/invoices`, `/api/payments`)
- **FR-40 (Bảng lưới Điện Nước nối tiếp chỉ số):** Nhập hàng loạt chỉ số theo tòa/tháng; kiểm tra `newIndex >= oldIndex` và khớp `oldIndex === previous.newIndex` (trừ khi bật `allowMeterReset: true`).
- **FR-41 (Phát hành 01 Hóa đơn Phòng theo mốc Check-in):** Chỉ phát hành hóa đơn `scope: 'room'` cho phòng đã có ít nhất 1 SV hoàn tất QR Check-in (`checkedInAt != null`; phòng chưa có ai Check-in được bỏ qua vào `skipped[]`), đồng thời bắn Chuông thông báo & Email tới các SV đã Check-in.
- **FR-50 (Webhook VietQR tự động & Sandbox):** `POST /api/payments/webhook/vietqr` xác thực `x-webhook-secret`, bóc mã hóa đơn từ nội dung CK, kiểm tra đủ tiền và chống trùng `transactionCode` (idempotent), gạch nợ nguyên tử `unpaid -> paid` và **tự kích hoạt hợp đồng `pending_payment -> active` + sinh mã QR Check-in**. Hỗ trợ Simulator cho cả Ops (`/api/payments/webhook/simulate`) và Portal SV (`/api/portal/my-invoices/:id/simulate-vietqr`).

### M9 – Phiếu Yêu Cầu Trực Tuyến của Sinh Viên (`/api/requests`, `/api/portal/requests`)
- **FR-55 (Báo hỏng `repair`):** Yêu cầu hợp đồng `active` và đã QR Check-in; `staff`/`manager` xử lý `pending -> in_progress -> completed | rejected`.
- **FR-56 (Chuyển phòng cùng hạng `transfer`):** Yêu cầu hợp đồng `active`, đã Check-in, sạch nợ cá nhân + điện nước phòng hiện tại, phòng đích cùng hạng/sức chứa/đơn giá/giới tính. Chỉ `manager` phê duyệt 1 bước (`completed`) → hoán đổi khóa chỗ phòng mới & nhả chỗ phòng cũ nguyên tử.
- **FR-57 (Trả phòng `checkout`):** Chặn đóng suông ở màn Yêu cầu (`409 USE_CONTRACT_TERMINATE`); phiếu tự động hoàn tất khi cán bộ thực hiện Thanh lý hợp đồng.

### M10 – Chuông Thông Báo Ưu Tiên & Bảng Tin KTX (`/api/notifications`, `/api/portal/notifications`)
- **FR-60:** Đăng bảng tin 3 mức ưu tiên (`urgent`, `important`, `normal`) hiển thị cả Trang chủ công khai lẫn Portal SV (tin khẩn/quan trọng tự ghim đầu); quản lý chuông thông báo cá nhân & đếm chưa đọc.

### M11 & M12 – Cổng Tự Phục Vụ SV (`/api/portal`) & Dashboard CS1 (`/api/dashboard`)
- **FR-70:** `manager`/`staff` xem KPI tổng quan & tỷ lệ lấp đầy nhà `A14`, `A15`.
- **FR-71 (Báo cáo Doanh thu — Chỉ `manager`):** Doanh thu thực thu theo tháng/năm bóc tách `roomFeeAmount` từ hóa đơn gộp `initial_payment` cộng điện nước `utility`, **loại trừ hoàn toàn tiền đặt cọc và phiếu chi hoàn cọc `refund`**.

---

## 4. Quy tắc Nghiệp vụ Cốt lõi (BR-01 đến BR-12)

1. **BR-01 (Giới tính phòng động):** Phòng trống (`gender = null`) tự nhận giới tính của SV đầu tiên, chỉ nhận SV cùng giới tính khi `occupiedCount > 0`, và tự mở lại `gender = null` khi về `0`.
2. **BR-02 (Đăng ký theo Đợt & Phân luồng MSSV):** Chỉ tiếp nhận trong Đợt `open`; tự phân loại Tân SV vs Năm 2+ theo 4 số đầu MSSV và lọc theo Khoa; chặn mở 2 đợt trùng nhóm đối tượng.
3. **BR-03 (Điện nước 01 hóa đơn/Phòng theo mốc Check-in):** Chỉ tính đầu người và phát hành hóa đơn phòng cho SV đã hoàn tất QR Check-in; SV không bị truy thu hóa đơn điện nước các tháng trước khi Check-in.
4. **BR-04 (Sạch nợ 100% mới thanh lý & Hoàn cọc khấu trừ):** Chỉ `terminate` khi sạch cả nợ cá nhân lẫn điện nước phòng từ tháng Check-in; hoàn cọc trừ khấu hao hợp lệ (`0..depositAmount`).
5. **BR-05 (Khóa chỗ nguyên tử cấp Phòng):** Dùng `Room.findOneAndUpdate` với `$expr: { $lt: ['$occupiedCount', '$capacity'] }` + `$inc: { occupiedCount: 1 }` cho cả đăng ký lẫn chuyển phòng.
6. **BR-06 (Cấp tài khoản tự động & Buộc đổi mật khẩu):** Cấp `TK = MK = MSSV` với `mustChangePassword = true` ngay khi nộp đơn; thu hồi JWT cũ bằng `tokenVersion`.
7. **BR-07 (01 Hóa đơn đầu kỳ gộp & Chống bỏ cọc):** Phát hành đúng 01 hóa đơn `initial_payment` hạn 7 ngày; đóng đủ tự kích hoạt `active` + sinh QR Check-in; quá hạn được thu hồi chỗ.
8. **BR-08 (Tách tiền cọc khỏi Doanh thu):** Doanh thu thực thu chỉ tính `roomFeeAmount` (từ `initial_payment` / `room_semester`) và `utility`, tuyệt đối không tính `depositAmount` và phiếu chi `refund`.
9. **BR-09 (Chuyển phòng cùng hạng nguyên tử):** Trong cùng kỳ hợp đồng chỉ chuyển sang phòng cùng hạng, sức chứa, đơn giá và giới tính; duy nhất `manager` phê duyệt.
10. **BR-10 (Idempotency Webhook VietQR):** Partial unique index trên `transactionCode` kết hợp cập nhật hóa đơn có điều kiện `status: 'unpaid'`.
11. **BR-11 (Khóa cấu hình phòng khi có người ở):** Cấm sửa hạng phòng, sức chứa, đơn giá, tiền cọc hoặc giới tính khi phòng đang có người ở/giữ chỗ.
12. **BR-12 (Nhật ký kiểm toán bất biến & Tách bạch `admin`):** Mọi thao tác nhạy cảm ghi vào `audit_logs` append-only; duy nhất `admin` quản trị user, thu hồi phiên và đọc nhật ký kiểm toán.

---

## 5. Ma trận Phân quyền RBAC (4 Vai trò chuẩn HaUI)

| Chức năng | Guest | `student` | `staff` | `manager` | `admin` |
|---|:---:|:---:|:---:|:---:|:---:|
| Xem Trang chủ CS1, Bảng giá 2026–2027, Đăng ký tự động, Tra cứu / Tự hủy giữ chỗ | ✅ | ✅ | ✅ | ✅ | — |
| Quản trị tài khoản User, Khóa/Mở TK, **Thu hồi phiên (`revoke-sessions`)** | ❌ | ❌ | ❌ | ❌ | ✅ |
| Tra cứu **Nhật ký kiểm toán hệ thống (`/api/audit-logs`)** | ❌ | ❌ | ❌ | ❌ | ✅ |
| Reset mật khẩu tạm cho tài khoản Sinh viên | ❌ | ❌ | ✅ | ✅ | ✅ |
| Quản lý Đợt đăng ký, Tòa nhà `A14`/`A15` & Cấu hình Phòng | ❌ | ❌ | 👁️ | ✅ | ❌ |
| Quản lý Hồ sơ Sinh viên, Kích hoạt/Vô hiệu hóa & Import Excel | ❌ | ❌ | ✅ | ✅ | ❌ |
| Hủy giữ chỗ quá hạn, Quét QR Check-in, Thanh lý & Hoàn cọc khấu trừ | ❌ | ❌ | ✅ | ✅ | ❌ |
| Ghi Điện Nước theo mốc Check-in, Chốt hóa đơn Phòng & Thu tiền / VietQR | ❌ | ❌ | ✅ | ✅ | ❌ |
| Xử lý Phiếu Báo hỏng (`repair`) / Phê duyệt Chuyển phòng cùng hạng (`transfer`) | ❌ | ❌ | ✅ *(Báo hỏng)* | ✅ *(Toàn bộ)* | ❌ |
| Đăng Bảng tin KTX ưu tiên (`announcement`) | ❌ | ❌ | ✅ | ✅ | ❌ |
| Xem Dashboard KPI & Tỷ lệ lấp đầy CS1 (`A14`, `A15`) | ❌ | ❌ | ✅ | ✅ | ❌ |
| Xem **Báo cáo Doanh thu tài chính tách cọc** (`/api/dashboard/revenue`) | ❌ | ❌ | ❌ | ✅ | ❌ |
| Portal SV (Phòng ở, In HĐ A4, QR Check-in, VietQR, Yêu cầu, Chuông TB, Gia hạn) | ❌ | ✅ | ❌ | ❌ | ❌ |
