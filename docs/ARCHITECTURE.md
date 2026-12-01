# System Architecture — HaUI - DMS Backend (v3.0 · CS1 Cầu Diễn)

- **Kiến trúc tổng thể:** Client–Server tách rời (SPA React 19 + Vite 8 + Ant Design 6 ↔ RESTful JSON API Node.js 22 + Express 5)
- **Kiến trúc Backend:** **Modular Monolith** (**12 phân hệ nghiệp vụ độc lập · 12 Collections MongoDB/Mongoose · 4 vai trò RBAC**), không phụ thuộc Redis, BullMQ hay Socket.io.

---

## 1. Sơ Đồ Kiến Trúc 3 Tầng (v3.0)

```mermaid
flowchart TD
    subgraph CLIENT["TẦNG TRÌNH DIỄN (Frontend - React 19 + Vite 8 + Ant Design 6)"]
        LAND["Cổng Công Khai (Trang chủ CS1 A14-A15, Bảng giá 2026-2027, Đăng ký tự động, Tra cứu)"]
        PORTAL["Cổng Nội Bộ Sinh Viên (Phòng ở, QR Check-in, In HĐ A4, VietQR, Yêu cầu, Chuông TB)"]
        OPS["Khu Vực Quản Trị (Admin: Tài khoản & Audit Log · Manager: Vận hành & Doanh thu · Staff: Vận hành)"]
    end

    subgraph SERVER["TẦNG XỬ LÝ NGHIỆP VỤ (Backend - Express 5 Modular Monolith)"]
        CORE["Hạ tầng Core (CORS, Request Logger, JWT + tokenVersion Revocation, RBAC 4 Roles, MustChangePassword, Error Handler)"]
        subgraph MODS["12 Phân Hệ Nghiệp Vụ (Routes -> Services -> Models)"]
            M1["auth (Auth, JWT tokenVersion & Users + Revoke Sessions)"]
            M2["audit (Append-only Audit Logs - Admin Only)"]
            M3["students (Students, Activate/Deactivate & Excel Import)"]
            M4["rooms (CS1 Buildings A14/A15 & Room-Level Dynamic Gender)"]
            M5["periods (Registration Periods, MSSV Routing & Overlap Guard)"]
            M6["contracts (100% Auto-Approve, 7d Hold, QR Check-in, Terminate & Refund)"]
            M7["fees (Check-in Scoped Utility Matrix & Single initial_payment Invoice)"]
            M8["payments (Cash, VietQR Webhook IPN + Sandbox, Refund Vouchers)"]
            M9["requests (Repair, Same-Tier Atomic Transfer, Checkout Link)"]
            M10["notifications (3-Level Priority Announcements & In-App Bell)"]
            M11["portal (Student Self-Service Anti-IDOR)"]
            M12["dashboard (CS1 Occupancy & Deposit-Excluded Revenue)"]
        end
        SHARED["Tầng Chuẩn Hóa DTO (shared/views.js, enums.js, to-json.js)"]
    end

    subgraph DATA["TẦNG DỮ LIỆU & DỊCH VỤ NGOÀI"]
        DB[("MongoDB (12 Collections)")]
        SMTP["SMTP Mailer (Nodemailer)"]
        BANK["Ngân hàng / SePay Webhook (VietQR NAPAS 247)"]
    end

    CLIENT <-->|"HTTPS / JSON / Bearer JWT (tv)"| CORE
    CORE --> MODS
    MODS --> SHARED
    MODS <--> DB
    M6 --> SMTP
    M7 --> SMTP
    BANK -->|"Webhook IPN (Idempotent)"| M8
```

---

## 2. Cấu Trúc 12 Phân Hệ (`src/modules/`)

1. `auth/` — `/api/auth`, `/api/users` (JWT 7 ngày gắn `tokenVersion` thu hồi phiên tức thì, 4 vai trò `admin | manager | staff | student`, đồng bộ 2 chiều email, thu hồi phiên bắt buộc `POST /api/users/:id/revoke-sessions`)
2. `audit/` — `/api/audit-logs` (Nhật ký kiểm toán append-only ghi vết mọi thao tác bảo mật, tài khoản, phòng/đợt, hợp đồng, thu chi & chuyển phòng — chỉ `admin` được xem)
3. `students/` — `/api/students` (Hồ sơ SV HaUI, trích `enrollmentYear` từ 4 số đầu MSSV, Import Excel tối đa 1.000 dòng, vô hiệu hóa & kích hoạt lại đồng bộ với `User`)
4. `rooms/` — `/api/buildings`, `/api/rooms` (KTX Cơ sở 1 Cầu Diễn: nhà `A14`, `A15`, 40 phòng 2 hạng CLC/Tiêu chuẩn, giới tính phòng động `gender = null | male | female`, khóa cấu hình khi phòng có người ở)
5. `periods/` — `/api/periods` (Đợt đăng ký theo khóa/khoa, chặn trùng khoa & chặn mở chồng lấn cùng nhóm đối tượng)
6. `contracts/` — `/api/public`, `/api/contracts` (Trang chủ công khai, đăng ký tự động xếp phòng 100%, giữ chỗ `pending_payment` 7 ngày, hủy quá hạn, QR Check-in, thanh lý sạch nợ 100% & hoàn cọc khấu trừ)
7. `fees/` — `/api/utility-readings`, `/api/invoices` (Bảng lưới điện nước nối tiếp chỉ số, chốt 01 hóa đơn/phòng chỉ cho phòng đã có SV Check-in, hóa đơn đầu kỳ gộp `initial_payment` bóc tách `roomFeeAmount` và `depositAmount`)
8. `payments/` — `/api/payments` (Thu tiền mặt, **Webhook VietQR tự động + Simulator**, tự kích hoạt `pending_payment -> active` + cấp mã QR Check-in, lưu riêng phiếu chi hoàn cọc `REF-...`)
9. `requests/` — `/api/requests` (Báo hỏng `repair`, Chuyển phòng cùng hạng nguyên tử `transfer` chỉ `manager`, Trả phòng `checkout` gắn một nguồn sự thật với Thanh lý hợp đồng)
10. `notifications/` — `/api/notifications` (Bảng tin công khai 3 mức ưu tiên `urgent | important | normal` & chuông thông báo cá nhân)
11. `portal/` — `/api/portal` (Cổng tự phục vụ SV: gia hạn nội bộ, QR Check-in, VietQR & Sandbox, phiếu yêu cầu, chuông thông báo)
12. `dashboard/` — `/api/dashboard` (KPI & tỷ lệ lấp đầy nhà `A14`, `A15`; Doanh thu thực thu tách tiền cọc dành riêng cho `manager`)

---

## 3. Quy Tắc Kỹ Thuật Bắt Buộc

- **Khóa chỗ nguyên tử & Giới tính phòng động:** Dùng `Room.findOneAndUpdate` với điều kiện `{ _id, status: 'active', $or: [{ gender }, { gender: null, occupiedCount: 0 }], $expr: { $lt: ['$occupiedCount', '$capacity'] } }` và tự reset `gender = null` khi `occupiedCount` về `0` — loại bỏ 100% race condition vượt sức chứa.
- **Một hóa đơn đầu kỳ gộp (`initial_payment`) & Tách doanh thu/cọc:** Phát hành đúng 01 hóa đơn gộp `roomFeeAmount + depositAmount` để triệt tiêu deadlock đóng dở 1 nửa; Dashboard doanh thu tự bóc lấy `roomFeeAmount` và loại trừ hoàn toàn `depositAmount` và `paymentType: 'refund'`.
- **Thu hồi phiên JWT tức thì (`tokenVersion`) & Tách bạch nhiệm vụ (`admin` vs `manager`):** Mọi JWT đều mang claim `tv`; middleware `authenticate` đối chiếu trực tiếp với `User.tokenVersion` trong DB để thu hồi tức thì khi đăng xuất, đổi/reset mật khẩu, khóa tài khoản hoặc `admin` bấm Thu hồi phiên.
- **Nhật ký kiểm toán bất biến (`audit_logs`):** Append-only, không cung cấp API sửa/xóa, chỉ `admin` được đọc; hàm `logAudit` bọc `try/catch` để lỗi ghi log phụ không làm gián đoạn giao dịch nghiệp vụ chính.
- **Chuẩn giờ Việt Nam (`UTC+7`) & Anti-IDOR:** Mọi ngày nghiệp vụ dùng `core/utils/dates.js`; mọi API `/api/portal/*` luôn lấy `req.user.studentId` từ phiên JWT đã xác thực.
