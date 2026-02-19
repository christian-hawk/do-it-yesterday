import {
    BadRequestException,
    ConflictException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigKey } from '@qc/core/enums';
import { PasswordHistoryService, PasswordHashingService } from '@qc/modules/auth/services';
import { LoopsService } from '@qc/modules/notifications';
import { DataSource } from 'typeorm';
import { Request } from 'express';

import { JWTService } from '@qc/modules/common';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { v4 as uuid } from 'uuid';
import { UserEntity } from '../entities';
import {
    RegisterPayload,
    User,
    UserBasicInfo,
    UserWithAuthFields,
    UserWithRefreshTokenFields,
    UserWithResetTokenFields,
} from '../interfaces';
import { UserRepository } from '../repositories';
import { UserCreatedEvent, UserActivatedEvent } from '../../audit/events';
import { AuditLogService } from '../../audit/services';
import { AuditAction, AuditOutcome } from '../../audit/enums';

@Injectable()
export class UserService {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly passwordHistoryService: PasswordHistoryService,
        private readonly passwordHashingService: PasswordHashingService,
        private readonly dataSource: DataSource,
        private readonly loopsService: LoopsService,
        private readonly eventEmitter: EventEmitter2,
        private readonly auditLogService: AuditLogService,
    ) {}

    /**
     * Creates a new user entity with password history tracking.
     * Executes within a database transaction to ensure data consistency.
     *
     * @param user - User data to create the new user entity
     * @returns Promise containing the created user entity
     */
    async create(user: User): Promise<UserEntity> {
        return this.dataSource.transaction(async (transactionalEntityManager) => {
            // Hash password before creating user
            const hashedPassword = user.password
                ? await this.passwordHashingService.hashPassword(user.password)
                : undefined;

            const newUser = this.userRepository.create({
                ...user,
                password: hashedPassword,
            });
            const userEntity = await transactionalEntityManager.save(newUser);

            if (hashedPassword) {
                await this.passwordHistoryService.addToPasswordHistory(
                    userEntity.id,
                    hashedPassword,
                    transactionalEntityManager,
                );
            }
            return userEntity;
        });
    }

    /**
     * Registers a new user with email verification.
     * Creates user account in PENDING status and generates verification token.
     *
     * @param data - Registration data including email, password, and other user details
     * @param req - Express request object for audit context (IP address, user agent)
     * @returns Promise containing the created user entity
     * @throws {ConflictException} When email is already registered
     * @throws {InternalServerErrorException} When user creation fails
     */
    async register(data: RegisterPayload, req?: Request): Promise<UserEntity> {
        const existingUser = await this.findForEmailCheck(data.email);
        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        try {
            const userId = uuid();
            const expiration = this.configService.get<string>(ConfigKey.VERIFICATION_TOKEN_EXPIRATION);
            const verificationToken = await this.jwtService.signAsync(
                { sub: userId, email: data.email, purpose: 'verification' },
                `${expiration}`,
            );

            const user = await this.create({
                ...data,
                id: userId,
                verificationToken,
                role: UserRole.AUDITOR,
                status: UserStatus.PENDING,
            });

            const verificationLink = `${this.configService.get<string>(ConfigKey.FRONTEND_URL)}/auth/verify-email/${verificationToken}`;
            const templateId = this.configService.get<string>(ConfigKey.LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID) || '';
            await this.loopsService.sendTransactionalEmail(templateId, data.email, {
                verificationLink,
            });

            // Emit audit event for user creation
            this.eventEmitter.emit(
                'user.created',
                new UserCreatedEvent(
                    user.id,
                    user.email,
                    undefined, // organizationId not available in this context
                    undefined, // createdBy (self-registration)
                    req?.ip || undefined, // IP address from request
                    req?.headers['user-agent'] || 'Unknown', // User agent from request
                ),
            );

            return user;
        } catch (error) {
            console.error('Could not register user', error);
            throw new InternalServerErrorException('Could not register user');
        }
    }

    /**
     * Registers a new user for admin-created accounts.
     * Creates user account in ACTIVE status (no email verification required).
     *
     * @param data - Registration data including email and password
     * @param req - Express request object for audit context (IP address, user agent)
     * @param createdBy - ID of the admin user who created this account
     * @returns Promise containing the created user entity
     * @throws {ConflictException} When email is already registered
     * @throws {InternalServerErrorException} When user creation fails
     */
    async registerAdminUser(data: RegisterPayload, req?: Request, createdBy?: string): Promise<UserEntity> {
        const existingUser = await this.findForEmailCheck(data.email);
        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        try {
            const userId = uuid();

            const user = await this.create({
                ...data,
                id: userId,
                verificationToken: null, // No verification needed for admin-created users
                role: UserRole.AUDITOR,
                status: UserStatus.ACTIVE, // Activate immediately
            });

            // Emit audit events for admin-created user
            this.eventEmitter.emit(
                'user.created',
                new UserCreatedEvent(
                    user.id,
                    user.email,
                    undefined, // organizationId not available in this context
                    createdBy, // ID of the admin user who created this account
                    req?.ip || undefined, // IP address from request
                    req?.headers['user-agent'] || 'Unknown', // User agent from request
                ),
            );

            // Admin-created users are immediately activated
            this.eventEmitter.emit(
                'user.activated',
                new UserActivatedEvent(
                    user.id,
                    'admin',
                    createdBy, // ID of the admin user who activated this account
                    req?.ip || undefined, // IP address from request
                    req?.headers['user-agent'] || 'Unknown', // User agent from request
                ),
            );

            return user;
        } catch (error) {
            console.error('Could not register admin user', error);
            throw new InternalServerErrorException('Could not register admin user');
        }
    }

    /**
     * Updates a user's password with proper hashing.
     *
     * @param userId - The user's unique identifier
     * @param password - The new plain text password
     * @returns Promise containing the updated user entity
     */
    async updateUserPassword(userId: string, password: string): Promise<UserEntity> {
        const hashedPassword = await this.passwordHashingService.hashPassword(password);
        await this.userRepository.update(userId, { password: hashedPassword });
        return this.userRepository.findOne({ where: { id: userId } }) as Promise<UserEntity>;
    }

    /**
     * Migrates a user's password from bcrypt to Argon2id during login.
     * This enables gradual migration without breaking existing logins.
     *
     * @param userId - The user's unique identifier
     * @param plainPassword - The plain text password (verified to be correct)
     * @returns Promise that resolves when migration is complete
     */
    async migratePasswordToArgon2id(userId: string, plainPassword: string): Promise<void> {
        const hashedPassword = await this.passwordHashingService.hashPassword(plainPassword);
        await this.userRepository.update(userId, { password: hashedPassword });

        // Add to password history
        await this.passwordHistoryService.addToPasswordHistory(userId, hashedPassword);
    }

    /**
     * Verifies a user's email address using the verification token.
     * Activates the user account and clears the verification token.
     * Ensures single-use verification links.
     *
     * @param token - The email verification token
     * @returns Promise that resolves when verification is complete
     * @throws {BadRequestException} When verification token is invalid, expired, or already used
     */
    async verify(token: string): Promise<void> {
        try {
            // First validate JWT token expiration and structure
            const decodedToken = await this.jwtService.verifyAsync<{ sub: string; email: string; purpose: string }>(
                token,
            );

            // Verify the token purpose is for verification
            if (decodedToken.purpose !== 'verification') {
                throw new BadRequestException('Invalid token purpose');
            }

            // Find user by ID first to check current status
            const user = await this.userRepository.findOneExtended({
                where: { id: decodedToken.sub },
                include: ['verificationToken'],
            });

            if (!user) {
                throw new BadRequestException('User not found');
            }

            // Check if user is already verified (single-use protection)
            if (user.status === UserStatus.ACTIVE) {
                throw new BadRequestException('Email address has already been verified');
            }

            // Verify the token matches and user is in PENDING status
            if (user.status !== UserStatus.PENDING || user.verificationToken !== token) {
                throw new BadRequestException('Invalid or expired verification token');
            }

            // Verify the token belongs to the user
            if (decodedToken.sub !== user.id) {
                throw new BadRequestException('Token does not match user');
            }

            // Use a transaction to ensure atomicity and prevent race conditions
            await this.dataSource.transaction(async (manager) => {
                // Double-check the user status within the transaction
                const currentUser = await manager.findOne(UserEntity, {
                    where: { id: user.id },
                    select: ['id', 'status', 'verificationToken'],
                });

                if (
                    !currentUser ||
                    currentUser.status !== UserStatus.PENDING ||
                    currentUser.verificationToken !== token
                ) {
                    throw new BadRequestException('Verification token has already been used or is invalid');
                }

                // Update user status and clear verification token atomically
                await manager.update(UserEntity, user.id, {
                    status: UserStatus.ACTIVE,
                    verificationToken: null,
                });
            });
        } catch (error) {
            console.error('Email verification error:', error);
            if (error instanceof BadRequestException) {
                throw error;
            }
            throw new BadRequestException('Invalid or expired verification token');
        }
    }

    /**
     * Finds a user by ID for JWT token validation.
     * Returns basic user information including passwordChangedAt for session invalidation.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing user info with passwordChangedAt or null if not found
     */
    async findForJwtValidation(userId: string): Promise<(UserBasicInfo & { passwordChangedAt?: Date | null }) | null> {
        return await this.userRepository.findOneExtended({
            where: { id: userId },
            include: ['passwordChangedAt'],
        });
    }

    /**
     * Finds a user for authentication purposes.
     * Includes password field for authentication validation.
     *
     * @param where - Query conditions to find the user
     * @returns Promise containing user with auth fields or null if not found
     */
    async findForAuthentication(where: { [key: string]: string }): Promise<UserWithAuthFields | null> {
        return this.userRepository.findOneExtended({
            where,
            include: ['password'],
        });
    }

    /**
     * Finds a user by email for email validation checks.
     * Returns basic user information for email existence verification.
     *
     * @param email - The email address to search for
     * @returns Promise containing basic user info or null if not found
     */
    async findForEmailCheck(email: string): Promise<UserBasicInfo | null> {
        return this.userRepository.findOneExtended({
            where: { email },
        });
    }

    /**
     * Finds a user for token refresh operations.
     * Includes hashed refresh token field for token validation.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing user with refresh token fields or null if not found
     */
    async findForTokenRefresh(userId: string): Promise<UserWithRefreshTokenFields | null> {
        return this.userRepository.findOneExtended({
            where: { id: userId },
            include: ['hashedRefreshToken'],
        });
    }

    /**
     * Finds a user for password reset operations.
     * Includes password reset token field for validation.
     *
     * @param token - The password reset token to search for
     * @returns Promise containing user with reset token fields or null if not found
     */
    async findForPasswordReset(token: string): Promise<UserWithResetTokenFields | null> {
        return this.userRepository.findOneExtended({
            where: { passwordResetToken: token },
            include: ['passwordResetToken'],
        });
    }

    /**
     * Updates user data for a specific user.
     * Merges provided data with existing user record.
     *
     * @param userId - The user's unique identifier
     * @param data - Partial user data to update
     * @returns Promise that resolves when update is complete
     */
    async updateUser(userId: string, data: Partial<User>): Promise<UserEntity | void> {
        const user = await this.userRepository.findOneBy({
            id: userId,
        });
        if (user) {
            Object.assign(user, data);
            return await this.userRepository.save(user);
        }
    }

    /**
     * Retrieves all users with pagination support.
     * Returns users ordered by creation date (newest first).
     *
     * @param skip - Number of records to skip for pagination
     * @param limit - Maximum number of records to return
     * @returns Promise containing array of users and total count
     */
    async findAllWithPagination(skip: number, limit: number): Promise<[UserBasicInfo[], number]> {
        const [users, total] = await this.userRepository.findAndCount({
            skip,
            take: limit,
            order: {
                createdAt: 'DESC',
            },
        });

        return [users, total];
    }

    /**
     * Saves or clears a refresh token for a user.
     *
     * @param userId - The user's unique identifier
     * @param hashedRefreshToken - The hashed refresh token to save, or null to clear
     * @returns Promise that resolves when operation is complete
     */
    async saveRefreshToken(userId: string, hashedRefreshToken: string | null): Promise<void> {
        await this.userRepository.update(userId, { hashedRefreshToken });
    }

    /**
     * Saves or clears a password reset token for a user.
     *
     * @param userId - The user's unique identifier
     * @param passwordResetToken - The password reset token to save, or null to clear
     * @returns Promise that resolves when operation is complete
     */
    async savePasswordResetToken(userId: string, passwordResetToken: string | null): Promise<void> {
        await this.userRepository.update(userId, { passwordResetToken });
    }

    /**
     * Finds a user by their unique identifier.
     * Returns basic user information including firstName and lastName.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing basic user info or null if not found
     */
    async findById(userId: string): Promise<UserBasicInfo | null> {
        return this.userRepository.findOne({
            where: { id: userId },
            select: ['id', 'email', 'firstName', 'lastName', 'role', 'status', 'createdAt', 'updatedAt'],
        });
    }

    /**
     * Updates a user's profile (firstName, lastName) and returns the updated entity.
     * Logs name changes to the audit log.
     *
     * @param userId - The user's unique identifier
     * @param data - Profile data to update
     * @param req - Optional Express request for audit context (IP, user agent)
     * @returns Promise containing the updated user entity
     * @throws {NotFoundException} When user with specified ID is not found
     */
    async updateUserProfile(
        userId: string,
        data: { firstName?: string; lastName?: string },
        req?: Request,
    ): Promise<UserEntity> {
        const user = await this.userRepository.findOneBy({ id: userId });
        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        // Track changes for audit log
        const changes: { field: string; oldValue: string | null; newValue: string | null }[] = [];

        if (data.firstName !== undefined && data.firstName !== user.firstName) {
            changes.push({
                field: 'firstName',
                oldValue: user.firstName,
                newValue: data.firstName || null,
            });
            user.firstName = data.firstName || null;
        }
        if (data.lastName !== undefined && data.lastName !== user.lastName) {
            changes.push({
                field: 'lastName',
                oldValue: user.lastName,
                newValue: data.lastName || null,
            });
            user.lastName = data.lastName || null;
        }

        const updatedUser = await this.userRepository.save(user);

        // Log profile changes to audit log if any changes were made
        if (changes.length > 0) {
            await this.auditLogService.logUserAction(
                userId,
                'user',
                userId,
                AuditAction.USER_PROFILE_UPDATED,
                AuditOutcome.SUCCESS,
                { changes },
                req,
            );
        }

        return updatedUser;
    }

    /**
     * Permanently deletes a user from the database.
     *
     * @param userId - The user's unique identifier
     * @returns Promise that resolves when deletion is complete
     * @throws {NotFoundException} When user with specified ID is not found
     */
    async deleteUser(userId: string): Promise<void> {
        const result = await this.userRepository.softDelete(userId);

        if (result.affected === 0) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }
    }

    /**
     * Increments the failed login attempts counter for a user.
     * Tracks security-related failed authentication attempts.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing the new failed attempts count
     * @throws {NotFoundException} When user with specified ID is not found
     */
    async incrementFailedLoginAttempts(userId: string): Promise<number> {
        const user = await this.userRepository.findOneExtended({
            where: { id: userId },
            include: ['failedLoginAttempts'],
        });

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        const newCount = (user.failedLoginAttempts || 0) + 1;
        await this.userRepository.update(userId, { failedLoginAttempts: newCount });
        return newCount;
    }

    /**
     * Resets the failed login attempts counter to zero for a user.
     * Called after successful authentication to clear the failure count.
     *
     * @param userId - The user's unique identifier
     * @returns Promise that resolves when reset is complete
     */
    async resetFailedLoginAttempts(userId: string): Promise<void> {
        await this.userRepository.update(userId, { failedLoginAttempts: 0 });
    }

    /**
     * Blocks a user account due to security violations.
     * Sets user status to BLOCKED and resets failed login attempts.
     *
     * @param userId - The user's unique identifier
     * @returns Promise that resolves when account is blocked
     */
    async blockUserAccount(userId: string): Promise<void> {
        await this.userRepository.update(userId, {
            status: UserStatus.BLOCKED,
            failedLoginAttempts: 0,
        });
    }

    async findActiveByClientAccess(clientId: string): Promise<Array<{ id: string; email: string; role: string }>> {
        const rows = await this.userRepository.manager.query(
            `SELECT DISTINCT u.id, u.email, u.role
             FROM users u
             WHERE u.deleted_at IS NULL
               AND u.status = 'Active'
               AND (
                   u.role = $2
                   OR u.id IN (
                       SELECT uca.user_id FROM user_client_access uca
                       WHERE uca.client_information_record_id = $1
                   )
               )
             ORDER BY u.email ASC`,
            [clientId, UserRole.SYSTEM_ADMIN],
        );
        return rows || [];
    }

    async findAllActive(): Promise<UserBasicInfo[]> {
        const users = await this.userRepository.find({
            where: { status: UserStatus.ACTIVE } as any,
            order: { createdAt: 'DESC' },
        });
        return users as unknown as UserBasicInfo[];
    }

    async findByRole(role: UserRole): Promise<UserBasicInfo[]> {
        const users = await this.userRepository.find({
            where: { role, status: UserStatus.ACTIVE } as any,
        });
        return users as unknown as UserBasicInfo[];
    }
}
