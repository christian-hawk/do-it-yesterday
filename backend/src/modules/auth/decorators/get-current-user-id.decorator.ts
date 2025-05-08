import { createParamDecorator, ExecutionContext, InternalServerErrorException } from '@nestjs/common';
import { Request } from 'express';

function hasSubProperty(payload: unknown): payload is { sub: string } {
    return (
        typeof payload === 'object' &&
        payload !== null &&
        'sub' in payload &&
        typeof (payload as { sub: unknown }).sub === 'string'
    );
}

interface RequestWithPotentialUser extends Request {
    user?: { sub: string; [key: string]: any };
}

export const GetCurrentUserId = createParamDecorator((_: undefined, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<RequestWithPotentialUser>();
    const user = request.user;

    if (!hasSubProperty(user)) {
        console.error('GetCurrentUserId decorator used without a valid user context containing "sub".');
        throw new InternalServerErrorException('Could not retrieve user ID from request');
    }

    return user.sub;
});
