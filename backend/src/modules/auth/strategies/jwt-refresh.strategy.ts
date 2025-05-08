import { Injectable, ForbiddenException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { UsersService } from '@qc/modules/users';
import { JwtPayload } from '../interfaces';
import * as bcrypt from 'bcrypt';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
    constructor(
        private readonly configService: ConfigService,
        private readonly usersService: UsersService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: configService.getOrThrow<string>('SECRET'),
            passReqToCallback: true,
        });
    }

    async validate(req: Request, payload: JwtPayload): Promise<any> {
        const refreshToken = req?.get('authorization')?.replace('Bearer', '').trim();

        if (!refreshToken) {
            throw new ForbiddenException('Refresh token malformed');
        }

        const user = await this.usersService.findForTokenRefresh(payload.sub);

        if (!user || !user.hashedRefreshToken) {
            throw new ForbiddenException('Access Denied - User or token not found');
        }

        const tokensMatch = await bcrypt.compare(refreshToken, user.hashedRefreshToken);

        if (!tokensMatch) {
            throw new ForbiddenException('Access Denied - Token mismatch');
        }

        return {
            sub: user.id,
            email: user.email,
            role: user.role,
            refreshToken,
        };
    }
}
