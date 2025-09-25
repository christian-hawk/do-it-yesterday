import {
    BadRequestException,
    ConflictException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfigKey } from '@qc/core/enums';
import { PasswordHistoryService } from '@qc/modules/auth/services/password-history.service';
import { LoopsService } from '@qc/modules/notifications';
import { DataSource } from 'typeorm';

import { JWTService } from '@qc/modules/common';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { v4 as uuid } from 'uuid';
import { UserEntity } from '../entities';
import {
    RegisterPayload,
    ResendVerificationPayload,
    User,
    UserBasicInfo,
    UserWithAuthFields,
    UserWithRefreshTokenFields,
    UserWithResetTokenFields,
} from '../interfaces';
import { UserRepository } from '../repositories';

@Injectable()
export class UserService {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
        private readonly passwordHistoryService: PasswordHistoryService,
        private readonly dataSource: DataSource,
        private readonly loopsService: LoopsService,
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
            const newUser = this.userRepository.create({
                ...user,
            });
            const userEntity = await transactionalEntityManager.save(newUser);
            await this.passwordHistoryService.addToPasswordHistory(
                userEntity.id,
                userEntity.password,
                transactionalEntityManager,
            );
            return userEntity;
        });
    }

    /**
     * Registers a new user with email verification.
     * Creates user account in PENDING status and generates verification token.
     *
     * @param data - Registration data including email, password, and other user details
     * @returns Promise containing the created user entity
     * @throws {ConflictException} When email is already registered
     * @throws {InternalServerErrorException} When user creation fails
     */
    async register(data: RegisterPayload): Promise<UserEntity> {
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
     * @returns Promise containing the created user entity
     * @throws {ConflictException} When email is already registered
     * @throws {InternalServerErrorException} When user creation fails
     */
    async registerAdminUser(data: RegisterPayload): Promise<UserEntity> {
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

            return user;
        } catch (error) {
            console.error('Could not register admin user', error);
            throw new InternalServerErrorException('Could not register admin user');
        }
    }

    /**
     * Verifies a user's email address using the verification token.
     * Activates the user account and clears the verification token.
     *
     * @param token - The email verification token
     * @returns Promise that resolves when verification is complete
     * @throws {BadRequestException} When verification token is invalid or expired
     */
    async verify(token: string): Promise<void> {
        try {
            const user = await this.userRepository.findOneExtended({
                where: { verificationToken: token },
                include: ['verificationToken'],
            });

            if (!user || user.verificationToken !== token) {
                throw new BadRequestException('Invalid verification token');
            }

            await this.userRepository.update(user.id, {
                status: UserStatus.ACTIVE,
                verificationToken: null,
            });
        } catch (error) {
            console.error('Invalid or expired verification token', error);
            throw new BadRequestException('Invalid or expired verification token');
        }
    }

    /**
     * Resends email verification token to a user.
     * Only works for users with PENDING status.
     *
     * @param payload - Contains the email address to resend verification to
     * @param payload.email - The email address of the user
     * @returns Promise that resolves when verification email is sent
     * @throws {BadRequestException} When account is already active or has invalid status
     */
    async resendVerification({ email }: ResendVerificationPayload): Promise<void> {
        const user = await this.findForEmailCheck(email);
        if (!user) return;

        if (user.status !== UserStatus.PENDING) {
            throw new BadRequestException(
                user.status === UserStatus.ACTIVE
                    ? 'Account is already active'
                    : `Cannot activate account with status: ${user.status}`,
            );
        }

        const expiration = this.configService.get<string>(ConfigKey.VERIFICATION_TOKEN_EXPIRATION);
        const verificationToken = await this.jwtService.signAsync(
            { sub: user.id, email, purpose: 'verification' },
            `${expiration}`,
        );

        await this.userRepository.update(user.id, {
            verificationToken,
        });

        const verificationLink = `${this.configService.get<string>(ConfigKey.FRONTEND_URL)}/auth/verify-email/${verificationToken}`;
        const templateId = this.configService.get<string>(ConfigKey.LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID) || '';
        await this.loopsService.sendTransactionalEmail(templateId, email, {
            verificationLink,
        });
    }

    /**
     * Finds a user by ID for JWT token validation.
     * Returns basic user information without sensitive fields.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing basic user info or null if not found
     */
    async findForJwtValidation(userId: string): Promise<UserBasicInfo | null> {
        return await this.userRepository.findOneExtended({
            where: { id: userId },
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
     * Returns basic user information.
     *
     * @param userId - The user's unique identifier
     * @returns Promise containing basic user info or null if not found
     */
    async findById(userId: string): Promise<UserBasicInfo | null> {
        return this.userRepository.findOneBy({ id: userId });
    }

    /**
     * Permanently deletes a user from the database.
     *
     * @param userId - The user's unique identifier
     * @returns Promise that resolves when deletion is complete
     * @throws {NotFoundException} When user with specified ID is not found
     */
    async deleteUser(userId: string): Promise<void> {
        const result = await this.userRepository.delete(userId);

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
}
