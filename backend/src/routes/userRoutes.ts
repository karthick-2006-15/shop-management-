import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { USER_ROLES } from '../constants/domain';
import { authenticate, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { User } from '../models/User';
import { recordAuditLog } from '../services/auditService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

router.use(authenticate, requireRole('owner'));

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(50)
    .regex(/^[a-z0-9_.-]+$/, 'Username may contain letters, numbers, _, ., -'),
  phone: z.string().trim().max(20).optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(USER_ROLES).default('staff'),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).max(128).optional(),
});

router.post(
  '/',
  validateBody(createUserSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createUserSchema>;

    const existing = await User.findOne({ username: body.username });
    if (existing) {
      throw new AppError('Username already exists.', 409, 'DUPLICATE_USERNAME');
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const created = await User.create({
      name: body.name,
      username: body.username,
      phone: body.phone,
      passwordHash,
      role: body.role,
      isActive: true,
    });

    await recordAuditLog({
      action: 'USER_CREATE',
      entityType: 'User',
      entityId: String(created._id),
      actor: req.user!,
      after: {
        name: created.name,
        username: created.username,
        role: created.role,
        isActive: created.isActive,
      },
      details: `Created ${created.role} account ${created.username}`,
    });

    res.status(201).json({
      success: true,
      data: { user: created.toJSON() },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ role: 1, createdAt: -1 });
    res.json({
      success: true,
      data: { users },
    });
  })
);

router.put(
  '/:id',
  validateBody(updateUserSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateUserSchema>;
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    if (String(user._id) === req.user!.id && body.isActive === false) {
      throw new AppError(
        'You cannot disable your own active owner account.',
        400,
        'CANNOT_DISABLE_SELF'
      );
    }

    if (String(user._id) === req.user!.id && body.role && body.role !== 'owner') {
      throw new AppError(
        'You cannot demote your own owner account.',
        400,
        'CANNOT_DEMOTE_SELF'
      );
    }

    const before = {
      name: user.name,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
    };

    if (body.name !== undefined) user.name = body.name;
    if (body.phone !== undefined) user.phone = body.phone;
    if (body.role !== undefined) user.role = body.role;
    if (body.isActive !== undefined) user.isActive = body.isActive;
    if (body.password !== undefined) {
      user.passwordHash = await bcrypt.hash(body.password, 10);
    }

    await user.save();

    await recordAuditLog({
      action: body.isActive === false ? 'USER_DISABLE' : 'USER_UPDATE',
      entityType: 'User',
      entityId: String(user._id),
      actor: req.user!,
      before,
      after: {
        name: user.name,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
      },
      details: `Updated user ${user.username}`,
    });

    res.json({
      success: true,
      data: { user: user.toJSON() },
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    if (String(user._id) === req.user!.id) {
      throw new AppError(
        'You cannot disable your own account.',
        400,
        'CANNOT_DISABLE_SELF'
      );
    }

    const before = { isActive: user.isActive, role: user.role };
    user.isActive = false;
    await user.save();

    await recordAuditLog({
      action: 'USER_DISABLE',
      entityType: 'User',
      entityId: String(user._id),
      actor: req.user!,
      before,
      after: { isActive: false, role: user.role },
      details: `Disabled user account ${user.username}`,
    });

    res.json({
      success: true,
      data: { user: user.toJSON(), message: 'User account disabled.' },
    });
  })
);

export default router;
