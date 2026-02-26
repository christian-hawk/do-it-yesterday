import { BadRequestException, forwardRef, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordChangePayload, PasswordRemindPayload } from '@qc/modules/auth/interfaces';
import { JWTService } from '@qc/modules/common';
import { LoopsService } from '@qc/modules/notifications';
import { UserService } from '@qc/modules/users';
import { UserStatus } from '@qc/shared/enums';
import { ConfigKey } from 'src/core/enums';
import { PasswordHistoryService } from './password-history.service';
import { PasswordHashingService } from './password-hashing.service';
import * as crypto from 'crypto';

@Injectable()
export class PasswordService {
    private readonly minPasswordLength: number;

    constructor(
        private readonly jwtService: JWTService,
        @Inject(forwardRef(() => UserService))
        private readonly userService: UserService,
        private readonly passwordHistoryService: PasswordHistoryService,
        private readonly passwordHashingService: PasswordHashingService,
        private readonly configService: ConfigService,
        private readonly loopsService: LoopsService,
    ) {
        this.minPasswordLength = this.configService.get<number>(ConfigKey.PASSWORD_MIN_LENGTH)!;
    }

    /**
     * Sends a password reset link to the user's email address.
     * Generates a secure token and sends it via email service.
     *
     * @param payload - Password reset request details
     * @param payload.email - The user's email address
     * @returns Promise that resolves when the reset email is sent
     * @throws {BadRequestException} When user account is not active
     */
    public async remindPassword({ email }: PasswordRemindPayload): Promise<void> {
        const user = await this.userService.findForEmailCheck(email);
        if (!user) return;

        if (user.status !== UserStatus.ACTIVE) {
            throw new BadRequestException('Account is not active. Please contact support.');
        }

        const expiration = this.configService.get<string>(ConfigKey.VERIFICATION_TOKEN_EXPIRATION);
        const passwordResetToken = await this.jwtService.signAsync(
            { sub: user.id, email, purpose: 'password-reset' },
            `${expiration}`,
        );

        await this.userService.savePasswordResetToken(user.id, passwordResetToken);

        const passwordResetLink = `${this.configService.get<string>(ConfigKey.FRONTEND_URL)}/auth/reset-password/${passwordResetToken}`;
        const templateId = this.configService.get<string>(ConfigKey.LOOPS_PASSWORD_RESET_TEMPLATE_ID) || '';
        await this.loopsService.sendTransactionalEmail(templateId, email, {
            verificationLink: passwordResetLink,
        });
    }

    /**
     * Changes a user's password after validating the current password.
     * Verifies the current password before allowing the change.
     *
     * @param payload - Password change request details
     * @param payload.userId - The user's unique identifier
     * @param payload.currentPassword - The user's current password
     * @param payload.newPassword - The new password to set
     * @param payload.confirmPassword - Confirmation of the new password
     * @returns Promise that resolves when the password is changed
     * @throws {BadRequestException} When new password is same as current
     * @throws {UnauthorizedException} When current password is incorrect
     */
    public async changePassword({
        userId,
        currentPassword,
        newPassword,
        confirmPassword,
    }: PasswordChangePayload): Promise<void> {
        if (currentPassword === newPassword) {
            throw new BadRequestException('New password must be different from current password');
        }
        const user = await this.userService.findForAuthentication({ id: userId });
        if (!user || (currentPassword && !(await user.comparePassword(currentPassword)))) {
            throw new UnauthorizedException('Current password is incorrect');
        }
        await this.setPassword({ userId, newPassword, confirmPassword });
    }

    /**
     * Sets a new password for a user without requiring current password verification.
     * Used during password reset or forced password changes.
     * Also invalidates all active sessions by updating passwordChangedAt and clearing refresh token.
     *
     * @param payload - Password setting details
     * @param payload.userId - The user's unique identifier
     * @param payload.newPassword - The new password to set
     * @param payload.confirmPassword - Confirmation of the new password
     * @returns Promise that resolves when the password is set
     * @throws {BadRequestException} When passwords don't match or validation fails
     */
    public async setPassword({
        userId,
        newPassword,
        confirmPassword,
    }: Pick<PasswordChangePayload, 'userId' | 'newPassword' | 'confirmPassword'>): Promise<void> {
        if (newPassword !== confirmPassword) {
            throw new BadRequestException('Confirm password does not match');
        }
        this.validatePasswordStrength(newPassword);
        await this.passwordHistoryService.checkPasswordHistory(userId, newPassword);

        // Hash the password using Argon2id
        const hashedPassword = await this.passwordHashingService.hashPassword(newPassword);

        // Update password and set passwordChangedAt to invalidate existing sessions
        const userEntity = await this.userService.updateUser(userId, {
            password: hashedPassword,
            passwordChangedAt: new Date(),
            hashedRefreshToken: null, // Clear refresh token to prevent token refresh
        });
        if (userEntity) {
            await this.passwordHistoryService.addToPasswordHistory(userId, hashedPassword);
        }
    }

    /**
     * Generates a cryptographically secure temporary password.
     * Used for admin-created user accounts that require initial password setup.
     *
     * @param length - The length of the password to generate (default: 16)
     * @returns A secure temporary password string
     */
    public generateTemporaryPassword(length: number = 16): string {
        // Character set for password generation (excluding ambiguous characters)
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';

        // Generate cryptographically secure random bytes
        const randomBytes = crypto.randomBytes(length);
        let password = '';

        // Convert random bytes to password characters
        for (let i = 0; i < length; i++) {
            password += chars[randomBytes[i] % chars.length];
        }

        return password;
    }

    /**
     * Validates password strength requirements.
     * Ensures password meets minimum security standards.
     *
     * @param password - The password to validate
     * @throws {BadRequestException} When password doesn't meet requirements
     */
    private validatePasswordStrength(password: string): void {
        if (password.length < this.minPasswordLength) {
            throw new BadRequestException(`Password must be at least ${this.minPasswordLength} characters long`);
        }
        if (!/[A-Z]/.test(password)) {
            throw new BadRequestException('Password must contain at least one uppercase letter');
        }
        if (!/\d/.test(password)) {
            throw new BadRequestException('Password must contain at least one digit');
        }
        if (!/[^A-Za-z0-9]/.test(password)) {
            throw new BadRequestException('Password must contain at least one special character');
        }
    }
}
