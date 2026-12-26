import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { User } from '../models/User';
import { PlatformSetting } from '../models/PlatformSetting';

export async function ensureSeedAdmin() {
  const existingAdmin = await User.findOne({ email: env.seedAdminEmail.toLowerCase() });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.seedAdminPassword, 12);
    await User.create({
      fullName: 'SafeHer Administrator',
      email: env.seedAdminEmail.toLowerCase(),
      phone: '+91-0000000000',
      passwordHash,
      role: 'admin',
      isVerified: true,
      isActive: true,
    });
    console.log(`[Seed] Created admin account: ${env.seedAdminEmail}`);
  }

  const setting = await PlatformSetting.findOne({ key: 'global' });
  if (!setting) {
    await PlatformSetting.create({ key: 'global' });
  }
}

if (require.main === module) {
  (async () => {
    await connectDatabase();
    await ensureSeedAdmin();
    await disconnectDatabase();
    console.log('[Seed] Completed.');
  })().catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}
