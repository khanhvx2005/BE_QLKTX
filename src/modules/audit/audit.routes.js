/**
 * /api/audit-logs — Nhật ký kiểm toán hệ thống (chỉ Quản trị viên hệ thống `admin` được xem).
 */

const express = require('express');
const { authenticate, authorize } = require('../../core/middlewares/auth');
const { respond } = require('../../core/utils/http');
const service = require('./audit.service');

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/', respond((req) => service.list(req.query)));

module.exports = router;
