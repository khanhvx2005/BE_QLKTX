# Product Requirements Document (PRD) — HaUI - DMS (v3.0 · CS1 Cầu Diễn)

- **Tên hệ thống:** Hệ thống Quản lý Ký túc xá Đại học Công nghiệp Hà Nội (`HaUI - DMS`)
- **Đơn vị áp dụng:** Trung tâm Hỗ trợ sinh viên / Trung tâm Ký túc xá HaUI — **Ký túc xá Cơ sở 1 (Cầu Diễn)** (`ssc.haui.edu.vn`)
- **Phiên bản:** v3.0 — Chuẩn hóa nghiệp vụ KTX Cơ sở 1 năm học 2026–2027 (**2 tòa A14 & A15 · 40 phòng · 4 Vai trò RBAC · 12 Modules · 12 Collections**)

---

## 1. Phạm Vi Ký Túc Xá Cơ Sở 1 (Địa Giới Hành Chính 2026)

- **Địa chỉ:** Ngõ 296 / Số 298 Đường Cầu Diễn, Phường Tây Tựu, TP. Hà Nội (Văn phòng tiếp đón tại Tầng 1 nhà `A14`).
- **Quy mô quản lý:** **2 tòa nhà `A14` và `A15`**, tổng **40 phòng** (>30m² khép kín, 5 tầng × 4 phòng/tầng), phân bổ **16 phòng Chất lượng cao (40%)** và **24 phòng Tiêu chuẩn (60%)**.
- **Quản lý chỗ ở cấp Phòng & Giới tính phòng động:** Theo dõi bằng `capacity` và `occupiedCount` nguyên tử (không theo dõi giường lẻ); phòng trống (`gender = null`) tự nhận giới tính của sinh viên đầu tiên và tự mở lại thành phòng Trống khi `occupiedCount` về `0`.

**Bảng giá KTX Cơ sở 1 năm học 2026–2027 (VNĐ/SV/tháng):**
- **Phòng Chất lượng cao (`high_quality` — Điều hòa, nóng lạnh, wifi, đệm, tủ):** 3 người giường gỗ `930.000`, 4 người `700.000`, 6 người `470.000`.
- **Phòng Tiêu chuẩn (`standard` — Nóng lạnh, quạt trần, wifi, tủ):** 4 người `550.000`, 6 người `380.000`.
- **Tiền đặt cọc tài sản:** `500.000 đ/hợp đồng` (hoàn trả có khấu trừ khi thanh lý).
- **2 gói kỳ hạn lưu trú:** Nửa năm (`6_months`) và 1 năm (`12_months`).
- **Điện nước:** Tính riêng hàng tháng theo chỉ số công tơ thực tế từng phòng và chỉ chia cho các sinh viên đã hoàn tất QR Check-in nhận phòng.

---

## 2. Mục Tiêu Số Hóa Cốt Lõi

1. **Đăng ký theo Đợt & Xếp phòng tự động 100%:** Chỉ mở nộp đơn khi có `RegistrationPeriod` đang `open`; tự phân luồng Tân SV vs Năm 2+ theo 4 chữ số đầu MSSV (`YYYY60xxxx`) và Khoa; tự động khóa nguyên tử 1 chỗ từ tầng thấp lên cao đúng hạng phòng & giới tính, tạo hợp đồng `pending_payment` giữ chỗ 7 ngày, cấp `TK = MK = MSSV` và phát hành **01 hóa đơn đầu kỳ gộp (`initial_payment`)**.
2. **Thanh toán VietQR tự động & QR Check-in bàn giao phòng:** Quét 1 mã VietQR động → Webhook báo có idempotent (kèm Sandbox Simulator) gạch nợ tự động → nâng hợp đồng lên `active` & sinh mã **QR Check-in** (`QRC-HD-...`). Quá hạn giữ chỗ chưa nộp tiền được thu hồi hàng loạt để tránh kẹt chỗ bỏ cọc.
3. **Vận hành nội trú & Tài chính minh bạch:** Điện nước bảng lưới nối tiếp chỉ số chỉ phát hành cho phòng đã có SV Check-in; chuyển phòng giữa kỳ yêu cầu cùng hạng/sức chứa/đơn giá, sạch nợ, đã Check-in và chỉ Trưởng ban KTX phê duyệt nguyên tử; thanh lý hợp đồng sạch nợ 100% tự đóng phiếu trả phòng và quyết toán hoàn cọc có danh mục khấu trừ hư hại tài sản.
4. **Phân quyền 4 vai trò tách bạch nhiệm vụ & Giám sát bảo mật:**
   - `admin`: Quản trị tài khoản người dùng, **Thu hồi phiên đăng nhập bắt buộc (`tokenVersion`)** và tra cứu **Nhật ký kiểm toán toàn hệ thống (`audit_logs`)** — tách biệt hoàn toàn khỏi nghiệp vụ KTX & doanh thu.
   - `manager`: Mở/đóng đợt đăng ký, cấu hình tòa nhà/phòng (khóa sửa giá/hạng khi phòng có người ở), phê duyệt chuyển phòng cùng hạng, **độc quyền xem Báo cáo Doanh thu thực thu (tách cọc)** và toàn bộ nghiệp vụ vận hành.
   - `staff`: Vận hành hằng ngày (hồ sơ SV, QR Check-in, hủy quá hạn, điện nước, thu tiền, báo hỏng, thanh lý & hoàn cọc, bảng tin).
   - `student`: Cổng tự phục vụ (xem phòng, QR Check-in, in hợp đồng A4, thanh toán VietQR, gửi phiếu yêu cầu, nhận chuông thông báo, gia hạn nội bộ).

---

## 3. Ranh Giới Ngoài Hệ Thống (Out-of-Scope)

1. Không dùng hàng đợi phân tán Redis / BullMQ (dùng MongoDB Atomic Update `$expr` + `$inc` & Partial Unique Index).
2. Không theo dõi vị trí từng giường lẻ (quản lý gọn đến cấp Phòng `capacity / occupiedCount`, sinh viên tự sắp xếp giường trong phòng).
3. Không xây dựng khung chat realtime kiểu Messenger (Socket.io) — thay bằng Phiếu Yêu cầu 2 chiều (`requests`) + Chuông Thông báo ưu tiên (`notifications`).
4. Không tích hợp phần cứng cổng từ / camera nhận diện khuôn mặt / công tơ IoT tự đọc.
5. Không mở đăng ký tài khoản tự do và không làm module bán nhu yếu phẩm.
