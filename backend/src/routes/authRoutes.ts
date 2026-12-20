import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { authenticate, signAuthToken } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { User } from '../models/User';
import { recordAuditLog } from '../services/auditService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many login attempts. Please try again in 15 minutes.',
    },
  },
});

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(50),
  password: z.string().min(1, 'Password is required').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters')
    .max(128),
});

router.post(
  '/login',
  loginRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { username, password } = req.body as z.infer<typeof loginSchema>;
    const normalizedUsername = username.toLowerCase();

    const user = await User.findOne({ username: normalizedUsername }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid username or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError(
        'Your account has been disabled. Please contact the shop owner.',
        403,
        'ACCOUNT_DISABLED'
      );
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError('Invalid username or password.', 401, 'INVALID_CREDENTIALS');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(String(user._id), user.role);

    await recordAuditLog({
      action: 'LOGIN',
      entityType: 'Auth',
      entityId: String(user._id),
      actor: {
        id: String(user._id),
        name: user.name,
        role: user.role,
      },
      details: `User ${user.username} logged in`,
    });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: String(user._id),
          name: user.name,
          username: user.username,
          phone: user.phone || '',
          role: user.role,
          isActive: user.isActive,
        },
      },
    });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      data: { message: 'Logged out successfully.' },
    });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }
    res.json({
      success: true,
      data: {
        user: {
          id: String(user._id),
          name: user.name,
          username: user.username,
          phone: user.phone || '',
          role: user.role,
          isActive: user.isActive,
          lastLoginAt: user.lastLoginAt,
          createdAt: user.createdAt,
        },
      },
    });
  })
);

router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body as z.infer<
      typeof changePasswordSchema
    >;

    const user = await User.findById(req.user!.id).select('+passwordHash');
    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({
      success: true,
      data: { message: 'Password updated successfully.' },
    });
  })
);

export default router;
