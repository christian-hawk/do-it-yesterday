import {
    BadRequestException,
    createParamDecorator,
    ExecutionContext,
    InternalServerErrorException,
} from '@nestjs/common';
import { UserBasicInfo } from '@qc/modules/users';
import { Request } from 'express';

interface RequestWithUser extends Request {
    user: UserBasicInfo;
}

type CurrentUserReturnType<K extends keyof UserBasicInfo | undefined> = K extends keyof UserBasicInfo
    ? UserBasicInfo[K]
    : UserBasicInfo;

export const GetCurrentUser = createParamDecorator(
    <K extends keyof UserBasicInfo | undefined>(data: K, context: ExecutionContext): CurrentUserReturnType<K> => {
        const request = context.switchToHttp().getRequest<RequestWithUser>();
        const user = request.user;

        if (!user) {
            console.error('GetCurrentUser decorator used without a valid user context.');
            throw new InternalServerErrorException('Could not retrieve user from request');
        }

        if (data) {
            if (typeof data === 'string' && data in user) {
                return user[data] as CurrentUserReturnType<K>;
            } else {
                console.error(`Invalid key "${String(data)}" passed to GetCurrentUser decorator.`);
                throw new BadRequestException(`Invalid user field requested: ${String(data)}`);
            }
        } else {
            return user as CurrentUserReturnType<K>;
        }
    },
);
