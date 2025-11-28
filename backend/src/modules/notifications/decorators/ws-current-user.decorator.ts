import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Socket } from 'socket.io';

export interface WsUser {
    id: string;
    email: string;
    role: string;
}

/**
 * Decorator to extract the current authenticated user from WebSocket context.
 * User data must be attached to socket.data.user by WsJwtGuard.
 *
 * @example
 * handleMessage(@WsCurrentUser() user: WsUser, @MessageBody() data: any)
 * handleMessage(@WsCurrentUser('id') userId: string, @MessageBody() data: any)
 */
export const WsCurrentUser = createParamDecorator((data: keyof WsUser | undefined, ctx: ExecutionContext) => {
    const client: Socket = ctx.switchToWs().getClient();
    const user = client.data.user as WsUser;

    return data ? user?.[data] : user;
});

