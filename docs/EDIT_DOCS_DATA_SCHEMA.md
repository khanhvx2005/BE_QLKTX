# THIẾT KẾ CƠ SỞ DỮ LIỆU (DATA SCHEMA) — CHUẨN NGHIỆP VỤ HaUI 2026 (v3.0 · CS1)
### HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ ĐẠI HỌC CÔNG NGHIỆP HÀ NỘI (HaUI - DMS)

- **Hệ quản trị CSDL:** MongoDB + Mongoose 9 ODM (Node.js 22)
- **Tài liệu tham chiếu:** [EDIT_DOCS_DAC_TA_YEU_CAU.md](EDIT_DOCS_DAC_TA_YEU_CAU.md) · [API.md](API.md)
- **Đặc trưng kiến trúc v3.0 (12 Collections cốt lõi — CS1 Cầu Diễn, Quản lý cấp Phòng):**
  - Phạm vi **KTX Cơ sở 1 (`cs1`)**: 2 tòa `A14`, `A15` (40 phòng >30m² khép kín: 16 CLC + 24 Tiêu chuẩn), 2 hạng phòng (`high_quality | standard`), 2 kỳ hạn (`6_months | 12_months`), giới tính phòng động (`gender = null | male | female`) và khóa chỗ nguyên tử `occupiedCount < capacity`.
  - Hợp nhất Đơn giữ chỗ (`pending_payment`) + Hợp đồng (`active`) + QR Check-in + Quyết toán hoàn cọc có khấu trừ trên collection `contracts`, kết hợp **01 hóa đơn đầu kỳ gộp (`initial_payment`)** bóc tách `roomFeeAmount` & `depositAmount` trên `invoices`.
  - Hỗ trợ thu hồi phiên JWT tức thì bằng `User.tokenVersion` và bổ sung collection thứ 12 **`audit_logs`** (append-only, chỉ `admin` đọc) để truy vết bảo mật & nghiệp vụ.

---

## 1. Sơ đồ Quan hệ Thực thể (Entity Relationship Diagram — ERD — 12 Collections)

```mermaid
erDiagram
    STUDENTS ||--o| USERS : "liên kết tài khoản (User.studentId)"
    USERS ||--o{ AUDIT_LOGS : "ghi vết thao tác (actorId)"
    BUILDINGS ||--o{ ROOMS : "chứa phòng (CS1: A14, A15)"
    REGISTRATION_PERIODS ||--o{ CONTRACTS : "tiếp nhận đơn trong đợt"
    STUDENTS ||--o{ CONTRACTS : "đăng ký / lưu trú"
    ROOMS ||--o{ CONTRACTS : "phân bổ phòng ở"
    ROOMS ||--o{ UTILITY_READINGS : "chốt công tơ hàng tháng"
    ROOMS ||--o{ INVOICES : "gắn phòng (personal / room)"
    STUDENTS ||--o{ INVOICES : "chủ HĐ cá nhân / người đại diện nộp"
    CONTRACTS ||--o{ INVOICES : "sinh 01 HĐ đầu kỳ gộp initial_payment"
    UTILITY_READINGS ||--o| INVOICES : "sinh 01 HĐ điện nước phòng"
    INVOICES ||--o{ PAYMENTS : "thu tiền (VietQR Webhook / Cash)"
    CONTRACTS ||--o{ PAYMENTS : "phiếu chi hoàn cọc (REF)"
    STUDENTS ||--o{ REQUESTS : "gửi báo hỏng / chuyển / trả phòng"
    CONTRACTS ||--o{ REQUESTS : "gắn hợp đồng đang ở"
    USERS ||--o{ NOTIFICATIONS : "nhận chuông thông báo cá nhân"

    USERS {
        ObjectId _id PK
        string email UK
        string passwordHash
        string fullName
        string role "admin | manager | staff | student"
        ObjectId studentId FK "nullable -> students._id"
        string studentCode UK "partial unique"
        boolean isActive
        boolean mustChangePassword
        number tokenVersion "JWT tv revocation"
        date lastLoginAt
    }

    AUDIT_LOGS {
        ObjectId _id PK
        ObjectId actorId FK "nullable -> users._id"
        string actorName
        string actorEmail
        string actorRole "admin | manager | staff | student | system"
        string module "auth | user | student | room | period | contract | payment | request"
        string action "USER_REVOKE_SESSIONS | PAYMENT_VIETQR_WEBHOOK | ..."
        string severity "info | warning | critical"
        string targetType
        string targetId
        string targetLabel
        string summary
        object metadata
        date createdAt
    }

    STUDENTS {
        ObjectId _id PK
        string studentCode UK "10 chữ số YYYY60xxxx"
        string fullName
        string gender "male | female"
        string dob "YYYY-MM-DD"
        string phone "0xxxxxxxxx"
        string email
        string citizenId "CCCD 12 chữ số"
        string address
        string faculty "Khoa/Viện HaUI"
        string className
        number enrollmentYear "4 chữ số đầu MSSV"
        string priorityType "policy_family | poor_household | remote_area | normal"
        boolean hasHealthCondition
        string healthNote
        object emergencyContact "{name, phone, relationship}"
        string status "active | inactive"
    }

    BUILDINGS {
        ObjectId _id PK
        string campus "cs1"
        string code UK "A14 | A15"
        string name
        number totalFloors "default: 5"
        string description
        boolean isActive
    }

    ROOMS {
        ObjectId _id PK
        ObjectId buildingId FK
        string roomNumber
        number floor
        string gender "male | female | null (động)"
        string roomTier "high_quality | standard"
        number capacity "2 | 3 | 4 | 6"
        boolean hasAirConditioner
        boolean hasWaterHeater
        array amenities "string[]"
        number pricePerMonth "VNĐ bảng giá CS1 2026-2027"
        number depositAmount "default: 500000"
        string status "active | maintenance"
        number occupiedCount "0..capacity (khóa nguyên tử)"
    }

    REGISTRATION_PERIODS {
        ObjectId _id PK
        string code UK
        string name
        number academicYearStart "2026"
        string campus "cs1 | all"
        string targetCohort "freshman | returning | all"
        array allowedFaculties "string[]"
        array excludedFaculties "string[]"
        array allowedTerms "6_months | 12_months"
        string startDate "YYYY-MM-DD"
        string endDate "YYYY-MM-DD"
        number paymentDeadlineDays "default: 7"
        string status "upcoming | open | closed"
        string description
    }

    CONTRACTS {
        ObjectId _id PK
        string contractCode UK "HD-2026-NNNN"
        ObjectId periodId FK
        ObjectId studentId FK
        ObjectId roomId FK
        string campus "cs1 | all | null"
        string preferredRoomTier "high_quality | standard | null"
        number preferredCapacity
        string term "6_months | 12_months"
        string status "pending | pending_payment | active | terminated | rejected | cancelled"
        number pricePerMonth "VNĐ"
        number totalRoomFee "VNĐ"
        number depositAmount "VNĐ"
        string paymentDeadline "YYYY-MM-DD"
        string startDate "YYYY-MM-DD"
        string endDate "YYYY-MM-DD"
        string checkinCode UK "partial unique (QR Check-in)"
        date checkedInAt
        ObjectId checkedInBy FK
        string checkedInByName
        date reviewedAt
        ObjectId reviewedBy FK
        string reviewedByName
        string rejectionReason
        string cancelReason
        string terminatedAt "YYYY-MM-DD"
        boolean isDepositRefunded
        number depositDeductionAmount "VNĐ"
        number depositRefundAmount "VNĐ"
        string depositRefundReason
        date depositRefundedAt
        ObjectId depositRefundedBy FK
        string depositRefundedByName
    }

    UTILITY_READINGS {
        ObjectId _id PK
        ObjectId roomId FK
        string monthYear "YYYY-MM"
        object electricity "{oldIndex, newIndex, usage, unitPrice, amount}"
        object water "{oldIndex, newIndex, usage, unitPrice, amount}"
        number totalAmount "VNĐ"
        number occupantsCount "SV đã Check-in"
        number perStudentAmount "VNĐ"
        boolean isBilled
        ObjectId recordedBy FK
        string recordedByName
        date recordedAt
    }

    INVOICES {
        ObjectId _id PK
        string invoiceCode UK "INV-2026-NNNN | INV-UTIL-..."
        string type "initial_payment | room_semester | deposit | utility"
        string scope "personal | room"
        number amount "VNĐ"
        number roomFeeAmount "bóc tách tiền phòng từ initial_payment"
        number depositAmount "bóc tách tiền cọc từ initial_payment"
        string description
        ObjectId studentId FK
        ObjectId roomId FK
        ObjectId contractId FK
        ObjectId utilityReadingId FK
        string monthYear "YYYY-MM"
        string dueDate "YYYY-MM-DD"
        string status "unpaid | paid | cancelled"
        date paidAt
        ObjectId payerStudentId FK
    }

    PAYMENTS {
        ObjectId _id PK
        string paymentCode UK "PAY-2026-NNNN | REF-2026-NNNN"
        string paymentType "payment | refund"
        ObjectId invoiceId FK "nullable nếu là phiếu chi refund"
        ObjectId contractId FK "gắn hợp đồng khi refund"
        number amount "VNĐ"
        string method "cash | vietqr"
        string transactionCode UK "partial unique (Idempotency Webhook)"
        string note
        date paidAt
        ObjectId payerStudentId FK
        ObjectId collectedBy FK
        string collectedByName
    }

    REQUESTS {
        ObjectId _id PK
        string requestCode UK "REQ-2026-NNNN"
        ObjectId studentId FK
        ObjectId contractId FK
        ObjectId roomId FK
        string type "repair | transfer | checkout"
        string title
        string description
        string repairCategory "electric | water | ac | furniture | other"
        ObjectId targetRoomId FK "transfer"
        string attachmentUrl
        string status "pending | in_progress | approved | completed | rejected | cancelled"
        string handlerNote
        ObjectId handledBy FK
        string handledByName
        date handledAt
    }

    NOTIFICATIONS {
        ObjectId _id PK
        ObjectId recipientId FK "null nếu là broadcast"
        string scope "personal | broadcast"
        string campus "cs1 | all"
        string type "application | payment | utility | request | announcement"
        string priority "urgent | important | normal"
        string title
        string content
        string refType
        ObjectId refId
        boolean isRead
        date readAt
        ObjectId createdBy FK
        string createdByName
    }
```

---

## 2. Quy ước Kỹ thuật CSDL (Database Conventions)

1. **Khóa chính & JSON:** `_id` (`ObjectId`) chuẩn hóa thành `id` (`String`) khi trả JSON (`src/shared/to-json.js`); ẩn `_id`, `__v`, `passwordHash`.
2. **Tiền tệ:** Toàn bộ trường tiền lưu **số nguyên Integer (VNĐ)** (`>= 0`).
3. **Ngày tháng (`UTC+7`):** Ngày nghiệp vụ không kèm giờ (`dob`, `startDate`, `endDate`, `paymentDeadline`, `dueDate`, `terminatedAt`) lưu chuỗi `'YYYY-MM-DD'`; tháng chốt điện nước lưu `'YYYY-MM'`.
4. **Giá trị Enum:** Viết thường `lowercase` tập trung tại `src/shared/constants/enums.js` (riêng enum kiểm toán tại `src/modules/audit/audit.model.js`).
5. **Timestamps:** 11 collections nghiệp vụ bật `{ timestamps: true }`; riêng `audit_logs` là append-only chỉ lưu `{ createdAt: true, updatedAt: false }`.

---

## 3. Chi tiết 12 Collections Cốt lõi

### 3.1. Collection `users` — `src/modules/auth/user.model.js`
| Tên trường | Kiểu | Ràng buộc | Diễn giải |
|---|---|---|---|
| `email` | String | required, unique, lowercase, trim | Email đăng nhập |
| `passwordHash` | String | required, select: false | Băm `bcryptjs` (10 rounds) |
| `fullName` | String | required, trim | Họ và tên hiển thị |
| `role` | String | required, enum: `['admin', 'manager', 'staff', 'student']` | 4 vai trò chuẩn HaUI |
| `studentId` | ObjectId | ref `'Student'`, default `null` | Liên kết 1-1 tới hồ sơ sinh viên |
| `studentCode` | String | partial unique (khi là chuỗi), default `null` | MSSV dùng đăng nhập trực tiếp |
| `isActive` | Boolean | default `true` | Cờ khóa / mở tài khoản |
| `mustChangePassword` | Boolean | default `false` | Bắt buộc đổi mật khẩu lần đầu |
| `tokenVersion` | Number | default `0` | Phiên bản JWT — tăng +1 khi logout / đổi MK / reset MK / khóa TK / thu hồi phiên để vô hiệu hóa JWT cũ tức thì |
| `lastLoginAt` | Date | default `null` | Lần đăng nhập cuối |

### 3.2. Collection `students` — `src/modules/students/student.model.js`
| Tên trường | Kiểu | Ràng buộc | Diễn giải |
|---|---|---|---|
| `studentCode` | String | required, unique, `/^\d{10}$/` | MSSV HaUI 10 chữ số (`YYYY60xxxx`) |
| `fullName` | String | required, trim | Họ và tên |
| `gender` | String | required, enum `['male', 'female']` | Giới tính |
| `dob` | String | `'YYYY-MM-DD'`, default `null` | Ngày sinh |
| `phone` | String | required, `/^0\d{9}$/` | Số điện thoại 10 số |
| `email` | String | lowercase, trim, default `null` | Email đồng bộ 2 chiều với `User.email` |
| `citizenId` | String | `/^\d{12}$/`, default `null` | CCCD 12 chữ số (xác thực chống ghi đè hồ sơ) |
| `address` | String | trim, default `null` | Địa chỉ thường trú |
| `faculty`, `className` | String | trim, default `''` | Khoa / Viện đào tạo & Lớp sinh hoạt |
| `enrollmentYear` | Number | tự trích từ 4 số đầu `studentCode` | Năm nhập học (phân luồng Tân SV vs Năm 2+) |
| `priorityType` | String | enum `['policy_family', 'poor_household', 'remote_area', 'normal']`, default `'normal'` | Diện ưu tiên chính sách |
| `hasHealthCondition`, `healthNote` | Boolean / String | default `false` / `''` | Tình trạng sức khỏe / ưu tiên tầng thấp |
| `emergencyContact` | Object | `{ name, phone, relationship }` | Liên hệ người thân |
| `status` | String | enum `['active', 'inactive']`, default `'active'` | Trạng thái hồ sơ (đồng bộ khóa/mở `User`) |

### 3.3. Collection `buildings` — `src/modules/rooms/building.model.js`
| Tên trường | Kiểu | Ràng buộc | Diễn giải |
|---|---|---|---|
| `campus` | String | required, enum `['cs1']` | Cơ sở 1 — Cầu Diễn (298 Cầu Diễn, Tây Tựu, Hà Nội) |
| `code` | String | required, unique, uppercase | Mã tòa: `A14`, `A15` |
| `name` | String | required, trim | Tên tòa nhà |
| `totalFloors` | Number | default `5`, min `1` | Tổng số tầng |
| `description` | String | default `''` | Mô tả khu vực, văn phòng trực tầng 1 |
| `isActive` | Boolean | default `true` | Chặn tắt khi còn người ở hoặc hợp đồng giữ chỗ |

### 3.4. Collection `rooms` — `src/modules/rooms/room.model.js`
| Tên trường | Kiểu | Ràng buộc | Diễn giải |
|---|---|---|---|
| `buildingId` | ObjectId | required, ref `'Building'` | Tòa nhà trực thuộc |
| `roomNumber` | String | required, trim | Số phòng (`101`..`504`) |
| `floor` | Number | required, min `1` | Tầng |
| `gender` | String | enum `['male', 'female', null]`, default `null` | Giới tính phòng động: `null` khi trống (`occupiedCount = 0`), tự gán khi SV đầu tiên vào và tự mở lại `null` khi về `0` |
| `roomTier` | String | required, enum `['high_quality', 'standard']`, default `'standard'` | 2 hạng phòng CS1 2026–2027 (bị khóa sửa khi `occupiedCount > 0`) |
| `capacity` | Number | required, enum `[2, 3, 4, 6]` | Sức chứa cấp Phòng (bị khóa sửa khi `occupiedCount > 0`) |
| `hasAirConditioner`, `hasWaterHeater` | Boolean | default `false` / `true` | Thiết bị chính |
| `amenities` | String[] | default `[]` | Danh sách tiện ích |
| `pricePerMonth`, `depositAmount` | Number | required, min `0` (`depositAmount` default `500000`) | Đơn giá tháng & Tiền cọc (bị khóa sửa khi `occupiedCount > 0`) |
| `status` | String | enum `['active', 'maintenance']`, default `'active'` | Trạng thái hoạt động |
| `occupiedCount` | Number | default `0`, min `0` | Bộ đếm người giữ chỗ + đang ở (`0 <= occupiedCount <= capacity`) |

*Indexes:* `{ buildingId: 1, roomNumber: 1 }` (unique), `{ gender: 1, status: 1, occupiedCount: 1 }`, `{ floor: 1, roomNumber: 1 }`.

### 3.5. Collection `registration_periods` — `src/modules/periods/registration-period.model.js`
Lưu đợt đăng ký (`code`, `name`, `academicYearStart`, `campus: 'cs1' | 'all'`, `targetCohort: 'freshman' | 'returning' | 'all'`, `allowedFaculties`, `excludedFaculties`, `allowedTerms: ['6_months', '12_months']`, `startDate`, `endDate`, `paymentDeadlineDays` default `7`, `status: 'upcoming' | 'open' | 'closed'`, `description`). Indexes: `{ status: 1, startDate: 1, endDate: 1 }`, `{ campus: 1, status: 1 }`.

### 3.6. Collection `contracts` — `src/modules/contracts/contract.model.js`
Hợp nhất giữ chỗ, hợp đồng, QR Check-in và hoàn cọc (`contractCode`, `periodId`, `studentId`, `roomId`, `campus`, `preferredRoomTier`, `preferredCapacity`, `term: '6_months' | '12_months'`, `status: 'pending' | 'pending_payment' | 'active' | 'terminated' | 'rejected' | 'cancelled'`, `pricePerMonth`, `totalRoomFee`, `depositAmount`, `paymentDeadline`, `startDate`, `endDate`, `checkinCode` partial unique, `checkedInAt`, `checkedInBy`, `checkedInByName`, `reviewedAt`, `reviewedBy`, `reviewedByName`, `rejectionReason`, `cancelReason`, `terminatedAt`, `isDepositRefunded`, `depositDeductionAmount`, `depositRefundAmount`, `depositRefundReason`, `depositRefundedAt`, `depositRefundedBy`, `depositRefundedByName`).

### 3.7. Collection `utility_readings` — `src/modules/fees/utility-reading.model.js`
Lưu chỉ số điện nước theo phòng và tháng (`roomId`, `monthYear`, `electricity`, `water`, `totalAmount`, `occupantsCount` — số SV đã Check-in, `perStudentAmount`, `isBilled`, `recordedBy`, `recordedByName`, `recordedAt`), unique index `{ roomId: 1, monthYear: 1 }`.

### 3.8. Collection `invoices` — `src/modules/fees/invoice.model.js`
Lưu hóa đơn (`invoiceCode`, `type: 'initial_payment' | 'room_semester' | 'deposit' | 'utility'`, `scope: 'personal' | 'room'`, `amount`, **`roomFeeAmount`, `depositAmount`** để bóc tách doanh thu/cọc trên hóa đơn đầu kỳ gộp `initial_payment`, `description`, `studentId`, `roomId`, `contractId`, `utilityReadingId`, `monthYear`, `dueDate`, `status: 'unpaid' | 'paid' | 'cancelled'`, `paidAt`, `payerStudentId`).

### 3.9. Collection `payments` — `src/modules/payments/payment.model.js`
Lưu phiếu thu & phiếu chi hoàn cọc (`paymentCode` dạng `PAY-...` hoặc `REF-...`, `paymentType: 'payment' | 'refund'`, `invoiceId`, `contractId`, `amount`, `method: 'cash' | 'vietqr'`, `transactionCode` partial unique bảo đảm idempotency Webhook VietQR, `note`, `paidAt`, `payerStudentId`, `collectedBy`, `collectedByName`).

### 3.10. Collection `requests` — `src/modules/requests/request.model.js`
Lưu phiếu yêu cầu (`requestCode`, `studentId`, `contractId`, `roomId`, `type: 'repair' | 'transfer' | 'checkout'`, `title`, `description`, `repairCategory`, `targetRoomId`, `attachmentUrl`, `status`, `handlerNote`, `handledBy`, `handledByName`, `handledAt`).

### 3.11. Collection `notifications` — `src/modules/notifications/notification.model.js`
Lưu thông báo cá nhân & bảng tin KTX (`recipientId`, `scope: 'personal' | 'broadcast'`, `campus: 'cs1' | 'all'`, `type: 'application' | 'payment' | 'utility' | 'request' | 'announcement'`, **`priority: 'urgent' | 'important' | 'normal'`** default `'normal'`, `title`, `content`, `refType`, `refId`, `isRead`, `readAt`, `createdBy`, `createdByName`).

### 3.12. Collection `audit_logs` — `src/modules/audit/audit.model.js`
| Tên trường | Kiểu | Ràng buộc | Diễn giải |
|---|---|---|---|
| `actorId` | ObjectId | ref `'User'`, default `null` | Tài khoản thực hiện (`null` nếu là Webhook / hệ thống tự động) |
| `actorName`, `actorEmail` | String | `actorName` required | Ảnh chụp tên và email người thực hiện tại thời điểm ghi |
| `actorRole` | String | required, enum `['admin', 'manager', 'staff', 'student', 'system']` | Vai trò người thực hiện |
| `module` | String | required, enum `['auth', 'user', 'student', 'room', 'period', 'contract', 'payment', 'request']` | Phân hệ phát sinh sự kiện |
| `action` | String | required, maxLength `80` | Mã hành động (VD `USER_REVOKE_SESSIONS`, `PAYMENT_VIETQR_WEBHOOK`, `CONTRACT_TERMINATE`, `REQUEST_TRANSFER_APPROVED`) |
| `severity` | String | enum `['info', 'warning', 'critical']`, default `'info'` | Mức độ nghiêm trọng |
| `targetType`, `targetId`, `targetLabel` | String | default `null` | Loại, ID và nhãn định danh đối tượng bị tác động |
| `summary` | String | required, maxLength `400` | Mô tả ngắn gọn tiếng Việt dễ đọc cho Quản trị viên |
| `metadata` | Mixed | default `null` | Chi tiết kỹ thuật bổ sung dạng JSON |
| `createdAt` | Date | auto (`timestamps: { createdAt: true, updatedAt: false }`) | Thời điểm ghi vết (append-only, không có `updatedAt`) |

*Indexes:* `{ createdAt: -1 }`, `{ module: 1, createdAt: -1 }`, `{ actorRole: 1, createdAt: -1 }`, `{ severity: 1, createdAt: -1 }`.

---

## 4. Các Truy vấn Nguyên tử Chuẩn (Atomic Query Patterns)

### 4.1. Khóa 1 chỗ nguyên tử & Gán giới tính phòng động (BR-01, BR-05)
```javascript
const room = await Room.findOneAndUpdate(
  {
    _id: roomId,
    status: 'active',
    $or: [{ gender }, { gender: null, occupiedCount: 0 }],
    $expr: { $lt: ['$occupiedCount', '$capacity'] },
  },
  { $inc: { occupiedCount: 1 }, $set: { gender } },
  { returnDocument: 'after' }
);
if (!room) throw new ApiError(409, 'ROOM_FULL', 'Phòng vừa hết chỗ hoặc đang bảo trì!');
```

### 4.2. Giải phóng 1 chỗ & Reset phòng về Trống khi về `0`
```javascript
const released = await Room.findOneAndUpdate(
  { _id: roomId, occupiedCount: { $gt: 0 } },
  { $inc: { occupiedCount: -1 } },
  { returnDocument: 'after' }
);
if (released && released.occupiedCount === 0) {
  await Room.updateOne({ _id: roomId, occupiedCount: 0 }, { $set: { gender: null } });
}
```

### 4.3. Gạch nợ nguyên tử (Webhook VietQR & Tiền mặt) và tự kích hoạt `pending_payment -> active`
```javascript
const updated = await Invoice.findOneAndUpdate(
  { _id: invoice._id, status: 'unpaid' },
  { $set: { status: 'paid', paidAt: new Date(), payerStudentId } },
  { returnDocument: 'after' }
);
if (!updated) throw new ApiError(409, 'INVOICE_ALREADY_PAID', 'Hóa đơn đã được thanh toán');
// Nếu hóa đơn đầu kỳ gộp (initial_payment) đã paid → tự nâng Contract sang active & sinh checkinCode QR!
```
