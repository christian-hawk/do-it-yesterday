import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { UserService } from '@qc/modules/users';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { ConfigKey } from '@qc/core/enums';
import { AuthChallengeTokenPayload } from '../interfaces';

@Injectable()
export class AuthChallengeTokenStrategy extends PassportStrategy(Strategy, 'auth-challenge') {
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

    async validate(req: Request, payload: any): Promise<AuthChallengeTokenPayload> {
        const user = await this.usersService.findForJwtValidation(payload.sub);
        if (!user) {
            throw new UnauthorizedException('User not found or invalid token');
        }

        if (!payload.sub || payload.mfa_required === undefined) {
            throw new UnauthorizedException('Invalid authentication challenge token');
        }

        req['isAuthChallengeToken'] = true;

        return payload as AuthChallengeTokenPayload;
    }
}
