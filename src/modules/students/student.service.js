/**
 * Hồ sơ sinh viên — API.md §3. Hồ sơ nhập trước từ Phòng Đào tạo KHÔNG tự tạo tài khoản (tài khoản cấp khi SV đăng ký KTX).
 */

const Student = require('./student.model');
const User = require('../auth/user.model');
const Contract = require('../contracts/contract.model');
const Invoice = require('../fees/invoice.model');
const { logAudit } = require('../audit/audit.service');
const { pickStudent, studentErrors } = require('./student.rules');
const { fail, fieldErrors, paginate, matches } = require('../../core/utils/http');
const { loadCtx, contractView, invoiceView, debtsOf, idOf } = require('../../shared/views');

const dupCode = () =>
  fail(409, 'DUPLICATE_ENTRY', 'Mã số sinh viên đã tồn tại', {
    errors: [{ field: 'studentCode', message: 'Mã số sinh viên đã tồn tại' }],
  });

async function listItems(students) {
  const ids = students.map((s) => s._id);
  const [users, holding, debts] = await Promise.all([
    User.find({ studentId: { $in: ids } }).select('studentId').lean(),
    Contract.find({ studentId: { $in: ids }, status: { $in: ['pending_payment', 'active'] } }).lean(),
    debtsOf(ids),
  ]);
  const ctx = await loadCtx({ roomIds: holding.map((c) => c.roomId) });
  const userOf = new Map(users.map((u) => [String(u.studentId), String(u._id)]));
  const contractOf = new Map(holding.map((c) => [String(c.studentId), c]));
  return students.map((s) => {
    const c = contractOf.get(String(s._id));
    const room = c && ctx.rooms.get(String(c.roomId));
    const b = room && ctx.buildings.get(String(room.buildingId));
    return {
      ...Student.hydrate(s).toJSON(),
      userId: userOf.get(String(s._id)) ?? null,
      hasAccount: userOf.has(String(s._id)),
      totalDebt: debts.get(String(s._id)) ?? 0,
      residence: room
        ? { campus: b?.campus ?? null, buildingCode: b?.code ?? null, roomNumber: room.roomNumber, contractStatus: c.status }
        : null,
    };
  });
}
const listItem = async (s) => (await listItems([s]))[0];

async function findStudent(id) {
  const s = await Student.findById(id).lean();
  if (!s) fail(404, 'NOT_FOUND', 'Không tìm thấy sinh viên');
  return s;
}

async function list(q = {}) {
  const filter = { status: q.status || 'active' };
  if (q.gender) filter.gender = q.gender;
  if (q.faculty) filter.faculty = q.faculty;
  if (q.priorityType) filter.priorityType = q.priorityType;
  if (q.enrollmentYear) filter.enrollmentYear = Number(q.enrollmentYear);
  const rows = (await Student.find(filter).sort({ studentCode: 1 }).lean()).filter((s) =>
    matches(q.search, [s.fullName, s.studentCode, s.phone, s.citizenId])
  );
  let items = await listItems(rows);
  if (q.hasAccount !== undefined && q.hasAccount !== '') {
    items = items.filter((s) => String(s.hasAccount) === String(q.hasAccount));
  }
  return { data: paginate(items, q) };
}

async function getById(id) {
  const s = await findStudent(id);
  const contracts = await Contract.find({ studentId: s._id }).sort({ createdAt: -1 }).lean();
  const unpaid = await Invoice.find({ studentId: s._id, status: 'unpaid', scope: 'personal' }).sort({ createdAt: -1 }).lean();
  const ctx = await loadCtx({
    roomIds: [...contracts.map((c) => c.roomId), ...unpaid.map((i) => i.roomId)],
    studentIds: [s._id],
  });
  const debts = await debtsOf([s._id]);
  const current = contracts.find((c) => ['active', 'pending_payment'].includes(c.status));
  return {
    data: {
      ...(await listItem(s)),
      currentContract: current ? contractView(current, ctx, debts) : null,
      contracts: contracts.map((c) => contractView(c, ctx, debts)),
      unpaidInvoices: unpaid.map((i) => invoiceView(i, ctx)),
    },
  };
}

async function create(body = {}) {
  const data = pickStudent(body);
  const errors = studentErrors(data);
  if (errors.length) fieldErrors(errors);
  if (await Student.exists({ studentCode: data.studentCode })) dupCode();
  const s = await Student.create({ ...data, status: 'active' });
  return { data: await listItem(s.toObject()), message: 'Thêm sinh viên thành công', status: 201 };
}

async function update(id, body = {}) {
  const s = await findStudent(id);
  const patch = pickStudent(body);
  const next = { ...s, ...patch };
  const errors = studentErrors(next);
  if (errors.length) fieldErrors(errors);
  if (next.studentCode !== s.studentCode && (await Student.exists({ studentCode: next.studentCode, _id: { $ne: s._id } }))) dupCode();
  if (
    next.gender !== s.gender &&
    (await Contract.exists({ studentId: s._id, status: { $in: ['pending', 'pending_payment', 'active'] } }))
  ) {
    fail(422, 'GENDER_CHANGE_NOT_ALLOWED', 'Sinh viên đang có hợp đồng giữ chỗ hoặc đang ở KTX, không đổi được giới tính', {
      errors: [{ field: 'gender', message: 'Không đổi được giới tính khi còn hợp đồng giữ chỗ hoặc đang hiệu lực' }],
    });
  }
  if (
    next.email !== s.email &&
    (await User.exists({ email: next.email, studentId: { $ne: s._id } }))
  ) {
    fail(409, 'EMAIL_ALREADY_USED', `Email ${next.email} đã được sử dụng cho tài khoản khác`, {
      errors: [{ field: 'email', message: 'Email đã được sử dụng cho tài khoản khác' }],
    });
  }
  await Student.updateOne({ _id: s._id }, { $set: patch });
  await User.updateOne({ studentId: s._id }, { $set: { studentCode: next.studentCode, fullName: next.fullName, email: next.email } });
  return { data: await listItem(await Student.findById(s._id).lean()), message: 'Cập nhật thành công' };
}

async function importMany({ rows } = {}, actor = null) {
  if (!Array.isArray(rows) || !rows.length) fail(400, 'VALIDATION_ERROR', 'File không có dòng dữ liệu nào');
  if (rows.length > 1000) fail(400, 'VALIDATION_ERROR', 'Mỗi lần nhập tối đa 1000 dòng');
  const errors = [];
  let successCount = 0;
  const seen = new Set((await Student.find().select('studentCode').lean()).map((s) => s.studentCode));
  for (const r of rows) {
    const data = pickStudent(r);
    const err = (field, message) => errors.push({ row: r.row, studentCode: data.studentCode ?? null, field, message });
    const fieldErrs = studentErrors(data);
    if (fieldErrs.length) {
      err(fieldErrs[0].field, fieldErrs[0].message);
      continue;
    }
    if (seen.has(data.studentCode)) {
      err('studentCode', 'Mã số sinh viên đã tồn tại');
      continue;
    }
    await Student.create({ ...data, status: 'active' });
    seen.add(data.studentCode);
    successCount += 1;
  }
  errors.sort((a, b) => a.row - b.row);
  if (successCount > 0) {
    await logAudit({
      actor,
      module: 'student',
      action: 'STUDENT_IMPORT',
      severity: 'info',
      targetType: 'Student',
      targetLabel: `Excel (${successCount} SV)`,
      summary: `Nhập danh mục ${successCount} sinh viên từ Excel (${errors.length} dòng lỗi)`,
      metadata: { successCount, errorCount: errors.length },
    });
  }
  return {
    data: { successCount, errorCount: errors.length, errors },
    message: errors.length ? `Đã nhập ${successCount} sinh viên, ${errors.length} dòng lỗi` : `Đã nhập ${successCount} sinh viên`,
  };
}

async function deactivate(id, actor = null) {
  const s = await findStudent(id);
  if (await Contract.exists({ studentId: s._id, status: { $in: ['pending', 'pending_payment', 'active'] } })) {
    fail(422, 'STUDENT_HAS_ACTIVE_CONTRACT', 'Sinh viên đang có hợp đồng hiệu lực hoặc đang giữ chỗ, không thể vô hiệu hóa');
  }
  if (await Contract.exists({ studentId: s._id, status: 'terminated', isDepositRefunded: false, depositAmount: { $gt: 0 } })) {
    fail(422, 'STUDENT_HAS_UNREFUNDED_DEPOSIT', 'Sinh viên còn tiền đặt cọc chưa quyết toán hoàn trả, vui lòng hoàn cọc trước khi vô hiệu hóa');
  }
  if (((await debtsOf([s._id])).get(idOf(s)) ?? 0) > 0) fail(422, 'STUDENT_HAS_DEBT', 'Sinh viên còn công nợ chưa thanh toán');
  await Student.updateOne({ _id: s._id }, { $set: { status: 'inactive' } });
  await User.updateOne({ studentId: s._id }, { $set: { isActive: false }, $inc: { tokenVersion: 1 } });
  await logAudit({
    actor,
    module: 'student',
    action: 'STUDENT_DEACTIVATE',
    severity: 'warning',
    targetType: 'Student',
    targetId: s._id,
    targetLabel: `${s.studentCode} · ${s.fullName}`,
    summary: `Vô hiệu hóa hồ sơ và khóa tài khoản sinh viên ${s.fullName} (${s.studentCode})`,
    metadata: { studentCode: s.studentCode },
  });
  return { data: await listItem(await Student.findById(s._id).lean()), message: 'Đã vô hiệu hóa hồ sơ và khóa tài khoản đăng nhập của sinh viên' };
}

async function activate(id, actor = null) {
  const s = await findStudent(id);
  if (s.status === 'active') {
    fail(422, 'STUDENT_ALREADY_ACTIVE', 'Hồ sơ sinh viên này đang ở trạng thái hoạt động');
  }
  await Student.updateOne({ _id: s._id }, { $set: { status: 'active' } });
  await User.updateOne({ studentId: s._id }, { $set: { isActive: true } });
  await logAudit({
    actor,
    module: 'student',
    action: 'STUDENT_ACTIVATE',
    severity: 'info',
    targetType: 'Student',
    targetId: s._id,
    targetLabel: `${s.studentCode} · ${s.fullName}`,
    summary: `Kích hoạt lại hồ sơ và mở khóa tài khoản sinh viên ${s.fullName} (${s.studentCode})`,
    metadata: { studentCode: s.studentCode },
  });
  return { data: await listItem(await Student.findById(s._id).lean()), message: 'Đã kích hoạt lại hồ sơ và mở khóa tài khoản đăng nhập của sinh viên' };
}

module.exports = { list, getById, create, update, importMany, deactivate, activate };
