import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/index.js';
import { hashPassword } from '../utils/auth.js';

const INITIAL_ADMIN = {
  name: 'Admin',
  email: 'admin@civiic.local',
  password: 'admin@123',
  role: 'admin' as const,
  isActive: true,
  departmentId: null,
};

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

async function createInitialAdmin(): Promise<void> {
  try {
    await connectDatabase();

    const existingUser = await User.findOne({ email: INITIAL_ADMIN.email });

    if (existingUser) {
      if (existingUser.role !== 'admin') {
        console.error(
          `Cannot create initial admin: an existing ${existingUser.role} account already uses ${INITIAL_ADMIN.email}. Existing accounts will not be promoted.`,
        );
        process.exitCode = 1;
        return;
      }

      console.log(
        `Initial admin account (${INITIAL_ADMIN.email}) already exists. Skipping creation.`,
      );
      return;
    }

    const passwordHash = await hashPassword(INITIAL_ADMIN.password);

    const createdAdmin = await User.create({
      name: INITIAL_ADMIN.name,
      email: INITIAL_ADMIN.email,
      passwordHash,
      role: INITIAL_ADMIN.role,
      isActive: INITIAL_ADMIN.isActive,
      departmentId: INITIAL_ADMIN.departmentId,
    });

    console.log(
      `Initial admin account created successfully (id: ${String(createdAdmin._id)}, email: ${createdAdmin.email}, role: ${createdAdmin.role}).`,
    );
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      console.log(
        `Initial admin account (${INITIAL_ADMIN.email}) already exists (duplicate key). Skipping creation.`,
      );
      return;
    }

    console.error(
      'Failed to create initial admin account:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

void createInitialAdmin();
