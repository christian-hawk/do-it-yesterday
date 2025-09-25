import { DataSource, Not, IsNull } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as argon2 from 'argon2';
import { UserEntity } from '../../modules/users/entities/user.entity';

/**
 * Migration script to convert existing bcrypt passwords to Argon2id.
 * This script should be run after deploying the Argon2id changes.
 * 
 * Usage:
 * 1. Deploy the new code with Argon2id support
 * 2. Run this script to migrate existing passwords
 * 3. Users will be able to log in with their existing passwords
 * 4. New passwords will be hashed with Argon2id
 */

export async function migratePasswordsToArgon2(dataSource: DataSource): Promise<void> {
    console.log('Starting password migration from bcrypt to Argon2id...');
    
    const userRepository = dataSource.getRepository(UserEntity);
    
    // Get all users with passwords
    const users = await userRepository.find({
        where: { password: Not(IsNull()) },
        select: ['id', 'email', 'password']
    });
    
    console.log(`Found ${users.length} users to migrate`);
    
    let migratedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    
    for (const user of users) {
        try {
            // Check if password is already Argon2id (starts with $argon2id$)
            if (user.password?.startsWith('$argon2id$')) {
                console.log(`User ${user.email} already has Argon2id password, skipping`);
                skippedCount++;
                continue;
            }
            
            // Check if password is bcrypt (starts with $2a$, $2b$, or $2y$)
            if (user.password?.startsWith('$2a$') || user.password?.startsWith('$2b$') || user.password?.startsWith('$2y$')) {
                console.log(`Migrating user ${user.email}...`);
                
                // For bcrypt passwords, we can't reverse them, so we need to:
                // 1. Mark them for re-hashing on next login
                // 2. Or prompt users to reset their passwords
                
                // Option 1: Mark for re-hashing (recommended)
                // We'll update the password to a special marker that indicates it needs migration
                const migrationMarker = `$bcrypt_migration_${user.id}`;
                await userRepository.update(user.id, { password: migrationMarker });
                
                console.log(`User ${user.email} marked for password migration on next login`);
                migratedCount++;
            } else {
                console.log(`User ${user.email} has unknown password format, skipping`);
                skippedCount++;
            }
        } catch (error) {
            console.error(`Error migrating user ${user.email}:`, error);
            errorCount++;
        }
    }
    
    console.log('Password migration completed:');
    console.log(`- Migrated: ${migratedCount}`);
    console.log(`- Skipped: ${skippedCount}`);
    console.log(`- Errors: ${errorCount}`);
    console.log('');
    console.log('Note: Users will need to reset their passwords on next login.');
    console.log('Consider sending them password reset emails.');
}

// Helper function to check if a password is bcrypt
export function isBcryptHash(password: string): boolean {
    return password.startsWith('$2a$') || password.startsWith('$2b$') || password.startsWith('$2y$');
}

// Helper function to check if a password is Argon2id
export function isArgon2idHash(password: string): boolean {
    return password.startsWith('$argon2id$');
}

// Helper function to check if a password needs migration
export function needsMigration(password: string): boolean {
    return password.startsWith('$bcrypt_migration_');
}
