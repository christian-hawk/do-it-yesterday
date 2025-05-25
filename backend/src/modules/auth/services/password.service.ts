import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordChangePayload, PasswordRemindPayload } from '@qc/modules/auth/interfaces';
import { JWTService } from '@qc/modules/common';
import { EventsService } from '@qc/modules/events/events.service';
import { UserService } from '@qc/modules/users';
import { UserStatus } from '@qc/shared/enums';
import { ConfigKey } from 'src/core/enums';
import { PasswordHistoryService } from './password-history.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class PasswordService {
    private readonly minPasswordLength: number;

    constructor(
        private readonly jwtService: JWTService,
        private readonly userService: UserService,
        private readonly passwordHistoryService: PasswordHistoryService,
        private readonly configService: ConfigService,
        private readonly eventsService: EventsService,
    ) {
        this.minPasswordLength = this.configService.get<number>(ConfigKey.PASSWORD_MIN_LENGTH)!;
    }

    /**
     * Initiates the password reset process by sending a reset token.
     * Generates a JWT token and sends it via email for password reset.
     *
     * @param payload - Password reminder request details
     * @param payload.email - The email address to send the reset token to
     * @returns Promise that resolves when the reset email is sent
     */
    public async remindPassword({ email }: PasswordRemindPayload): Promise<void> {
        const user = await this.userService.findForEmailCheck(email);
        if (!user || user.status !== UserStatus.ACTIVE) return;

        const expirationMinutes = this.configService.get<number>(ConfigKey.PASSWORD_RESET_EXPIRATION_MINUTES, 60);
        const resetToken = await this.jwtService.signAsync(
            { sub: user.id, email, purpose: 'password-reset' },
            `${expirationMinutes}m`,
        );

        await this.userService.savePasswordResetToken(user.id, resetToken);
        this.eventsService.sendEvent({
            data: `Password Reset url for ${email}: http://localhost:4200/auth/reset-password/${resetToken}`,
        });
        console.log(`Password Reset url for ${email}: http://localhost:4200/auth/reset-password/${resetToken}`);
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
        await this.userService.updateUser(userId, {
            password: newPassword,
        });
        const saltRounds = this.configService.get<number>(ConfigKey.SALT_ROUNDS, 10);
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
        await this.passwordHistoryService.addToPasswordHistory(userId, hashedPassword);
    }

    /**
     * Validates a password against the configured password policy.
     * Checks minimum length, uppercase letters, digits, and special characters.
     *
     * @param password - The password to validate
     * @returns True if password meets all requirements
     * @throws {BadRequestException} When password doesn't meet policy requirements
     */
    validatePasswordStrength(password: string): boolean {
        if (!password || password.length < this.minPasswordLength) {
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
        return true;
    }
}
