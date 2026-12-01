/**
 * Dịch vụ ghi và tra cứu Nhật ký kiểm toán hệ thống (chỉ Admin xem, append-only).
 */

const AuditLog = require('./audit.model');
const { paginate, matches } = require('../../core/utils/http');
const { today } = require('../../core/utils/dates');

const logView = (row) => ({
  id: String(row._id),
  actorId: row.actorId ? String(row.actorId) : null,
  actorName: row.actorName,
  actorEmail: row.actorEmail ?? null,
  actorRole: row.actorRole,
  module: row.module,
  action: row.action,
  severity: row.severity || 'info',
  targetType: row.targetType ?? null,
  targetId: row.targetId ?? null,
  targetLabel: row.targetLabel ?? null,
  summary: row.summary,
  metadata: row.metadata ?? null,
  createdAt: row.createdAt,
});

/** Ghi một bản ghi kiểm toán an toàn — không làm gián đoạn nghiệp vụ chính nếu gặp lỗi phụ */
async function logAudit({
  actor = null,
  module,
  action,
  severity = 'info',
  targetType = null,
  targetId = null,
  targetLabel = null,
  summary,
  metadata = null,
}) {
  try {
    await AuditLog.create({
      actorId: actor?.id || actor?._id || null,
      actorName: actor?.fullName || 'Hệ thống tự động',
      actorEmail: actor?.email || null,
      actorRole: actor?.role || 'system',
      module,
      action,
      severity,
      targetType,
      targetId: targetId ? String(targetId) : null,
      targetLabel: targetLabel ? String(targetLabel) : null,
      summary,
      metadata,
    });
  } catch (err) {
    console.warn(`[AUDIT_LOG] Ghi nhật ký thất bại (${action}):`, err.message);
  }
}

async function list(q = {}) {
  const filter = {};
  if (q.module) filter.module = q.module;
  if (q.actorRole) filter.actorRole = q.actorRole;
  if (q.severity) filter.severity = q.severity;
  if (q.from || q.to) {
    filter.createdAt = {};
    if (q.from) filter.createdAt.$gte = new Date(`${q.from}T00:00:00.000Z`);
    if (q.to) filter.createdAt.$lte = new Date(`${q.to}T23:59:59.999Z`);
  }

  const [allForSummary, rows] = await Promise.all([
    AuditLog.find().select('module severity createdAt').lean(),
    AuditLog.find(filter).sort({ createdAt: -1 }).limit(1000).lean(),
  ]);

  const todayPrefix = today();
  const summary = {
    total: allForSummary.length,
    todayCount: allForSummary.filter((r) => new Date(r.createdAt).toISOString().slice(0, 10) === todayPrefix).length,
    securityCount: allForSummary.filter((r) => ['auth', 'user'].includes(r.module)).length,
    financeCount: allForSummary.filter((r) => ['payment', 'contract'].includes(r.module)).length,
    criticalCount: allForSummary.filter((r) => r.severity === 'critical').length,
  };

  const filtered = rows
    .map(logView)
    .filter((r) => matches(q.search, [r.summary, r.targetLabel, r.action, r.actorName, r.actorEmail]));

  return { data: paginate(filtered, { page: 1, limit: 20, ...q }, { summary }) };
}

module.exports = { logAudit, list };
