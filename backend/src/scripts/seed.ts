import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { User } from '../models/User';

async function seedOwner() {
  await connectDatabase();
  try {
    const existingOwner = await User.findOne({ username: env.seedOwnerUsername.toLowerCase() });
    if (existingOwner) {
      console.log(`Owner account "${existingOwner.username}" already exists.`);
      return;
    }

    const passwordHash = await bcrypt.hash(env.seedOwnerPassword, 10);
    const owner = await User.create({
      name: env.seedOwnerName,
      username: env.seedOwnerUsername.toLowerCase(),
      passwordHash,
      role: 'owner',
      isActive: true,
    });
    console.log(`Created owner account "${owner.username}" (${owner.name}).`);
  } finally {
    await disconnectDatabase();
  }
}

seedOwner().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
