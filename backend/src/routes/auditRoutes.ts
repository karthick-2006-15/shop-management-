import { Router } from 'express';
import { FilterQuery } from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth';
import { AuditLog, IAuditLog } from '../models/AuditLog';
import { asyncHandler } from '../utils/errors';

const router = Router();
router.use(authenticate, requireRole('owner'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      entityType,
      action,
      page = '1',
      limit = '50',
    } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IAuditLog> = {};
    if (entityType) filter.entityType = entityType;
    if (action) filter.action = action;

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  })
);

export default router;
