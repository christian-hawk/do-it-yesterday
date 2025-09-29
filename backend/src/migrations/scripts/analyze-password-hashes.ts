import { DataSource, Not, IsNull } from 'typeorm';
import { UserEntity } from '../../modules/users/entities/user.entity';

/**
 * Password hash analysis script for gradual migration strategy.
 *
 * This script analyzes existing password hashes in the database to understand
 * the current state of password migration from bcrypt to Argon2id.
 *
 * The actual migration is handled transparently by:
 * - UserService.migratePasswordToArgon2id() - called during login
 * - AuthService.validateUser() - triggers migration when bcrypt passwords are detected
 *
 * Strategy:
 * 1. Keep existing bcrypt passwords working
 * 2. When users log in with bcrypt passwords, automatically migrate them to Argon2id
 * 3. New passwords are always hashed with Argon2id
 * 4. No forced password resets required
 */

export async function analyzePasswordHashes(dataSource: DataSource): Promise<void> {
    console.log('Starting password hash analysis...');

    const userRepository = dataSource.getRepository(UserEntity);

    // Get all users with passwords
    const users = await userRepository.find({
        where: { password: Not(IsNull()) },
        select: ['id', 'email', 'password'],
    });

    console.log(`Found ${users.length} users to analyze`);

    let argon2idCount = 0;
    let bcryptCount = 0;
    let unknownCount = 0;

    for (const user of users) {
        if (user.password?.startsWith('$argon2id$')) {
            argon2idCount++;
        } else if (
            user.password?.startsWith('$2a$') ||
            user.password?.startsWith('$2b$') ||
            user.password?.startsWith('$2y$')
        ) {
            bcryptCount++;
        } else {
            unknownCount++;
            console.log(`Unknown password format for user ${user.email}: ${user.password?.substring(0, 20)}...`);
        }
    }

    console.log('\nPassword Hash Analysis Results:');
    console.log(`- Argon2id passwords: ${argon2idCount}`);
    console.log(`- bcrypt passwords: ${bcryptCount}`);
    console.log(`- Unknown format: ${unknownCount}`);
    console.log('\n✅ Analysis complete - gradual migration is handled automatically during login');
    console.log('Users with bcrypt passwords will be migrated to Argon2id on their next login.');
}

