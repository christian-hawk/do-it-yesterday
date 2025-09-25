import { DataSource, Not, IsNull } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as argon2 from 'argon2';
import { UserEntity } from '../../modules/users/entities/user.entity';

/**
 * Gradual password migration strategy that doesn't break existing logins.
 * 
 * Strategy:
 * 1. Keep existing bcrypt passwords working
 * 2. When users log in with bcrypt passwords, automatically migrate them to Argon2id
 * 3. New passwords are always hashed with Argon2id
 * 4. No forced password resets required
 */

export async function migratePasswordsGradually(dataSource: DataSource): Promise<void> {
    console.log('Starting gradual password migration analysis...');
    
    const userRepository = dataSource.getRepository(UserEntity);
    
    // Get all users with passwords
    const users = await userRepository.find({
        where: { password: Not(IsNull()) },
        select: ['id', 'email', 'password']
    });
    
    console.log(`Found ${users.length} users to analyze`);
    
    let argon2idCount = 0;
    let bcryptCount = 0;
    let unknownCount = 0;
    
    for (const user of users) {
        if (user.password?.startsWith('$argon2id$')) {
            argon2idCount++;
        } else if (user.password?.startsWith('$2a$') || user.password?.startsWith('$2b$') || user.password?.startsWith('$2y$')) {
            bcryptCount++;
        } else {
            unknownCount++;
            console.log(`Unknown password format for user ${user.email}: ${user.password?.substring(0, 20)}...`);
        }
    }
    
    console.log('\nPassword Analysis:');
    console.log(`- Argon2id passwords: ${argon2idCount}`);
    console.log(`- bcrypt passwords: ${bcryptCount}`);
    console.log(`- Unknown format: ${unknownCount}`);
    console.log('\n✅ No migration needed - gradual migration will handle this automatically');
    console.log('Users will be migrated to Argon2id when they next log in.');
}

// Helper function to migrate a single user's password on login
export async function migrateUserPasswordOnLogin(
    dataSource: DataSource, 
    userId: string, 
    plainPassword: string
): Promise<boolean> {
    const userRepository = dataSource.getRepository(UserEntity);
    
    try {
        const user = await userRepository.findOne({ 
            where: { id: userId },
            select: ['id', 'password']
        });
        
        if (!user || !user.password) {
            return false;
        }
        
        // Check if it's a bcrypt password that needs migration
        if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$') || user.password.startsWith('$2y$')) {
            // Verify the password with bcrypt first
            const isValid = await bcrypt.compare(plainPassword, user.password);
            if (isValid) {
                // Migrate to Argon2id
                const argon2idHash = await argon2.hash(plainPassword, {
                    type: argon2.argon2id,
                    memoryCost: 65536, // 64 MB
                    timeCost: 3, // 3 iterations
                    parallelism: 1, // 1 thread
                    hashLength: 32, // 32 bytes output
                });
                
                // Update the password in the database
                await userRepository.update(userId, { password: argon2idHash });
                console.log(`✅ Migrated user ${userId} to Argon2id`);
                return true;
            }
        }
        
        return false;
    } catch (error) {
        console.error(`Error migrating user ${userId}:`, error);
        return false;
    }
}
