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
     * Validate a password against the password policy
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
