import {
    BadRequestException,
    createParamDecorator,
    ExecutionContext,
    InternalServerErrorException,
} from '@nestjs/common';
import { UserBasicInfo } from '@qc/modules/users';
import { Request } from 'express';
import { JwtPayload } from '../interfaces';

type SpecialAuthInfoField = 'token' | 'isChallenge' | 'user' | 'userId';
type AuthInfoDataType = keyof UserBasicInfo | SpecialAuthInfoField | undefined;

type AuthInfoReturnType<K extends AuthInfoDataType> =
    | (K extends 'token'
          ? string | undefined
          : K extends 'isChallenge'
            ? boolean
            : K extends 'user'
              ? UserBasicInfo | JwtPayload
              : K extends keyof UserBasicInfo
                ? UserBasicInfo[K] | undefined
                : never)
    | undefined;

interface RequestWithAuth extends Request {
    user?: UserBasicInfo | { sub: string; [key: string]: any };
    isAuthChallengeToken?: boolean;
}

/**
 * Universal decorator for retrieving authentication-related information
 *
 * Usage examples:
 * @AuthInfo('user') - returns the complete user object (might be UserBasicInfo or JwtPayload)
 * @AuthInfo('userId') - returns the user ID (searches for id or sub property)
 * @AuthInfo('email') - returns the user's email
 * @AuthInfo('token') - returns the token from the Authorization header
 * @AuthInfo('isChallenge') - returns whether the token is an authentication challenge token
 */
export const AuthInfo = createParamDecorator(
    <K extends AuthInfoDataType>(data: K, context: ExecutionContext): AuthInfoReturnType<K> => {
        const request = context.switchToHttp().getRequest<RequestWithAuth>();

        if (data === 'token') {
            const [type, token] = request.headers.authorization?.split(' ') ?? [];
            return (type === 'Bearer' ? token : undefined) as AuthInfoReturnType<K>;
        }

        if (data === 'isChallenge') {
            return !!request.isAuthChallengeToken as AuthInfoReturnType<K>;
        }

        const user = request.user;

        if (!user) {
            console.error('AuthInfo decorator used without a valid user context.');
            throw new InternalServerErrorException('Could not retrieve user from request');
        }

        if (data === 'user') {
            if (request.isAuthChallengeToken) {
                return;
            }
            return user as AuthInfoReturnType<K>;
        }

        if (data === 'userId') {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            const idValue = 'id' in user ? user.id : 'sub' in user ? user.sub : undefined;
            return idValue as AuthInfoReturnType<K>;
        }

        if (typeof data === 'string' && data in user) {
            return (user as any)[data] as AuthInfoReturnType<K>;
        } else {
            console.error(`Invalid key "${String(data)}" passed to AuthInfo decorator.`);
            throw new BadRequestException(`Invalid user field requested: ${String(data)}`);
        }
    },
);
