import {
    BadRequestException,
    ConflictException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfigKey } from '@qc/core/enums';
import { PasswordPolicyService } from '@qc/modules/auth/services/password-policy.service';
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
        private readonly passwordPolicyService: PasswordPolicyService,
        private readonly dataSource: DataSource,
    ) {}

    async create(user: User): Promise<UserEntity> {
        return this.dataSource.transaction(async (transactionalEntityManager) => {
            const newUser = this.userRepository.create({
                ...user,
            });
            const userEntity = await transactionalEntityManager.save(newUser);
            await this.passwordPolicyService.addToPasswordHistory(
                userEntity.id,
                userEntity.password,
                transactionalEntityManager,
            );
            return userEntity;
        });
    }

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
                role: UserRole.USER,
                status: UserStatus.PENDING,
            });

            console.log(`http://localhost:4200/auth/verify-email/${verificationToken}`);
            return user;
        } catch (error) {
            console.error('Could not register user', error);
            throw new InternalServerErrorException('Could not register user');
        }
    }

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
        console.log(`Verification token: ${verificationToken}`);
    }

    async findForJwtValidation(userId: string): Promise<UserBasicInfo | null> {
        return await this.userRepository.findOneExtended({
            where: { id: userId },
        });
    }

    async findForAuthentication(where: { [key: string]: string }): Promise<UserWithAuthFields | null> {
        return this.userRepository.findOneExtended({
            where,
            include: ['password'],
        });
    }

    async findForEmailCheck(email: string): Promise<UserBasicInfo | null> {
        return this.userRepository.findOneExtended({
            where: { email },
        });
    }

    async findForTokenRefresh(userId: string): Promise<UserWithRefreshTokenFields | null> {
        return this.userRepository.findOneExtended({
            where: { id: userId },
            include: ['hashedRefreshToken'],
        });
    }

    async findForPasswordReset(token: string): Promise<UserWithResetTokenFields | null> {
        return this.userRepository.findOneExtended({
            where: { passwordResetToken: token },
            include: ['passwordResetToken'],
        });
    }

    async updateUser(userId: string, data: Partial<User>): Promise<void> {
        const user = await this.userRepository.findOneBy({
            id: userId,
        });
        if (user) {
            Object.assign(user, data);
            await this.userRepository.save(user);
        }
    }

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

    async saveRefreshToken(userId: string, hashedRefreshToken: string | null): Promise<void> {
        await this.userRepository.update(userId, { hashedRefreshToken });
    }

    async savePasswordResetToken(userId: string, passwordResetToken: string | null): Promise<void> {
        await this.userRepository.update(userId, { passwordResetToken });
    }

    async findById(userId: string): Promise<UserBasicInfo | null> {
        return this.userRepository.findOneBy({ id: userId });
    }

    async deleteUser(userId: string): Promise<void> {
        const result = await this.userRepository.delete(userId);

        if (result.affected === 0) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }
    }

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

    async resetFailedLoginAttempts(userId: string): Promise<void> {
        await this.userRepository.update(userId, { failedLoginAttempts: 0 });
    }

    async blockUserAccount(userId: string): Promise<void> {
        await this.userRepository.update(userId, { 
            status: UserStatus.BLOCKED,
            failedLoginAttempts: 0
        });
    }
}
