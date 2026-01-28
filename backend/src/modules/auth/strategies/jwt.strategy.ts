import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigKey } from '@qc/core/enums';
import { User, UserService } from '@qc/modules/users';
import { UserStatus } from '@qc/shared/enums';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../interfaces';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
    constructor(
        private readonly configService: ConfigService,
        private readonly usersService: UserService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: configService.getOrThrow<string>(ConfigKey.SECRET),
        });
    }

    async validate(payload: JwtPayload): Promise<Partial<User>> {
        const user = await this.usersService.findForJwtValidation(payload.sub);
        if (!user) {
            throw new UnauthorizedException('User not found or invalid token');
        }

        if (user.status !== UserStatus.ACTIVE) {
            switch (user.status) {
                case UserStatus.PENDING:
                    throw new UnauthorizedException('Account not activated');
                case UserStatus.BLOCKED:
                    throw new UnauthorizedException('Account is blocked');
                default:
                    throw new UnauthorizedException('Account not in valid state');
            }
        }

        // Check if password was changed after the token was issued
        if (user.passwordChangedAt && payload.iat) {
            const passwordChangedTimestamp = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000);
            if (passwordChangedTimestamp > payload.iat) {
                throw new UnauthorizedException('Password has been changed. Please log in again.');
            }
        }

        return user;
    }
}
