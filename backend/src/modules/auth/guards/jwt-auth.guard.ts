import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from '@nestjs/passport';
import { Observable, lastValueFrom } from 'rxjs';
import { IS_PUBLIC_KEY, ACCEPTS_AUTH_CHALLENGE_TOKEN_KEY } from '../decorators';
import { AuthChallengeTokenPayload, JwtPayload, RequestWithIsAuthChallengeFlag } from '../interfaces';

/**
 * Guard that authenticates users and properly distinguishes between
 * full authentication tokens and authentication challenge tokens
 */
@Injectable()
export class JWTAuthGuard extends AuthGuard('jwt') {
    constructor(
        private reflector: Reflector,
        private jwtService: JwtService,
    ) {
        super();
    }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        // Check if the endpoint is public
        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (isPublic) {
            return true;
        }

        const request: RequestWithIsAuthChallengeFlag = context.switchToHttp().getRequest();
        const token = this.extractTokenFromHeader(request);

        if (!token) {
            throw new UnauthorizedException('Authentication token required');
        }

        let tokenPayload: AuthChallengeTokenPayload & JwtPayload;
        try {
            tokenPayload = await this.jwtService.verifyAsync(token);
            console.log('tokenPayload', tokenPayload);
        } catch {
            throw new UnauthorizedException('Invalid token signature');
        }

        const isAuthChallengeToken = this.isAuthChallengeToken(tokenPayload);

        if (isAuthChallengeToken) {
            const acceptsAuthChallengeToken = this.reflector.getAllAndOverride<boolean>(
                ACCEPTS_AUTH_CHALLENGE_TOKEN_KEY,
                [context.getHandler(), context.getClass()],
            );

            if (!acceptsAuthChallengeToken) {
                throw new UnauthorizedException('This endpoint requires full authentication');
            }

            request.isAuthChallengeToken = true;
            request.user = tokenPayload;
            return true;
        }

        try {
            const result = super.canActivate(context);

            if (result instanceof Observable) {
                return await lastValueFrom(result);
            }

            return result;
        } catch {
            throw new UnauthorizedException('Invalid authentication token');
        }
    }

    /**
     * Determine if a token is an authentication challenge token by examining its structure
     */
    private isAuthChallengeToken(payload: AuthChallengeTokenPayload | JwtPayload): boolean {
        return payload && typeof payload === 'object' && 'sub' in payload && 'mfaRequired' in payload;
    }

    private extractTokenFromHeader(request: RequestWithIsAuthChallengeFlag): string | undefined {
        const [type, token] = request.headers.authorization?.split(' ') ?? [];
        return type === 'Bearer' ? token : undefined;
    }
}
