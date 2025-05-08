import {
    BadRequestException,
    ConflictException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuid } from 'uuid';

import { JWTService } from '@qc/modules/common';
import { UserEntity } from './entities/user.entity';
import { UserRole, UserStatus } from './enums';
import { UsersRepository } from './users.repository';
import {
    UserWithAuthFields,
    UserBasicInfo,
    UserWithRefreshTokenFields,
    UserWithResetTokenFields,
    User,
    RegisterPayload,
    ResendVerificationPayload,
} from './interfaces';

@Injectable()
export class UsersService {
    constructor(
        private readonly userRepository: UsersRepository,
        private readonly jwtService: JWTService,
        private readonly configService: ConfigService,
    ) {}

    async create(user: User): Promise<UserEntity> {
        const newUser = this.userRepository.create({
            ...user,
        });
        return this.userRepository.save(newUser);
    }

    async register(data: RegisterPayload): Promise<UserEntity> {
        const existingUser = await this.findForEmailCheck(data.email);
        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        try {
            const userId = uuid();
            const expirationHours = this.configService.get<number>('VERIFICATION_TOKEN_EXPIRATION_HOURS', 24);
            const verificationToken = await this.jwtService.signAsync(
                { sub: userId, email: data.email, purpose: 'verification' },
                `${expirationHours}h`,
            );

            const user = await this.create({
                ...data,
                id: userId,
                verificationToken,
                role: UserRole.USER,
                status: UserStatus.PENDING,
            });

            console.log(`Verification code: ${verificationToken}`);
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

        const expirationHours = this.configService.get<number>('VERIFICATION_TOKEN_EXPIRATION_HOURS', 24);
        const verificationToken = await this.jwtService.signAsync(
            { sub: user.id, email, purpose: 'verification' },
            `${expirationHours}h`,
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

    async findForAuthentication(email: string): Promise<UserWithAuthFields | null> {
        return this.userRepository.findOneExtended({
            where: { email },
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
}
