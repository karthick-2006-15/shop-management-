import { connectDatabase, disconnectDatabase } from '../config/db';
import { ensureInitialOwnerSeeded } from '../services/seedService';

async function seedOwner() {
  await connectDatabase();
  try {
    const created = await ensureInitialOwnerSeeded(true);
    if (!created) {
      console.log('Users collection already has accounts (or seed env vars missing); skipped seeding.');
    }
  } finally {
    await disconnectDatabase();
  }
}

seedOwner().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
