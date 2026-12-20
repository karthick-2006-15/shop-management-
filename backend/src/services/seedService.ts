import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { User } from '../models/User';

/**
 * Ensures an initial owner account exists when the Users collection is empty.
 * In production, requires SEED_OWNER_USERNAME and SEED_OWNER_PASSWORD to be
 * explicitly configured in environment variables (never uses hardcoded fallback passwords).
 */
export async function ensureInitialOwnerSeeded(allowDevFallback = false): Promise<boolean> {
  const existingCount = await User.countDocuments();
  if (existingCount > 0) {
    return false;
  }

  const username = (process.env.SEED_OWNER_USERNAME || (allowDevFallback ? env.seedOwnerUsername : ''))
    .trim()
    .toLowerCase();
  const password = process.env.SEED_OWNER_PASSWORD || (allowDevFallback ? env.seedOwnerPassword : '');
  const name = (process.env.SEED_OWNER_NAME || env.seedOwnerName).trim();

  if (!username || !password) {
    return false;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name: name || 'Owner',
    username,
    passwordHash,
    role: 'owner',
    isActive: true,
  });

  console.log(`Seeded initial owner account "${username}".`);
  return true;
}
