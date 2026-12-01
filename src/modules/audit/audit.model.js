/**
 * Nhật ký kiểm toán hệ thống (Audit Log — append-only, chỉ Quản trị viên hệ thống được đọc).
 * Lưu truy vết các thao tác nhạy cảm về bảo mật, tài khoản, hợp đồng, tài chính và cấu hình.
 */

const mongoose = require('mongoose');
const toJSON = require('../../shared/to-json');

const AUDIT_MODULES = ['auth', 'user', 'student', 'room', 'period', 'contract', 'payment', 'request'];
const AUDIT_SEVERITIES = ['info', 'warning', 'critical'];
const AUDIT_ACTOR_ROLES = ['admin', 'manager', 'staff', 'student', 'system'];

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, required: true, trim: true, default: 'Hệ thống' },
    actorEmail: { type: String, default: null, trim: true },
    actorRole: { type: String, enum: AUDIT_ACTOR_ROLES, required: true, default: 'system' },
    module: { type: String, enum: AUDIT_MODULES, required: true },
    action: { type: String, required: true, trim: true, maxLength: 80 },
    severity: { type: String, enum: AUDIT_SEVERITIES, default: 'info' },
    targetType: { type: String, default: null, trim: true, maxLength: 60 },
    targetId: { type: String, default: null, trim: true },
    targetLabel: { type: String, default: null, trim: true, maxLength: 160 },
    summary: { type: String, required: true, trim: true, maxLength: 400 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  {
    collection: 'audit_logs',
    timestamps: { createdAt: true, updatedAt: false },
    toJSON,
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ module: 1, createdAt: -1 });
auditLogSchema.index({ actorRole: 1, createdAt: -1 });
auditLogSchema.index({ severity: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
module.exports.AUDIT_MODULES = AUDIT_MODULES;
module.exports.AUDIT_SEVERITIES = AUDIT_SEVERITIES;
module.exports.AUDIT_ACTOR_ROLES = AUDIT_ACTOR_ROLES;
