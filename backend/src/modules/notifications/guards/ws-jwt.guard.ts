import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { ConfigKey } from '@qc/core/enums';

@Injectable()
export class WsJwtGuard implements CanActivate {
    private readonly logger = new Logger(WsJwtGuard.name);

    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        try {
            const client: Socket = context.switchToWs().getClient();
            const token = this.extractTokenFromClient(client);

            if (!token) {
                throw new WsException('Unauthorized: No token provided');
            }

            const secret = this.configService.get<string>(ConfigKey.SECRET);
            const payload = await this.jwtService.verifyAsync(token, { secret });

            // Attach user to socket for later use
            client.data.user = {
                id: payload.sub,
                email: payload.email,
                role: payload.role,
            };

            return true;
        } catch (error) {
            this.logger.error(`WebSocket authentication failed: ${error.message}`);
            throw new WsException('Unauthorized: Invalid token');
        }
    }

    /**
     * Extracts JWT token from client handshake.
     * Follows the same pattern as REST API's extractTokenFromHeader.
     *
     * @param client - Socket.IO client
     * @returns Token string or null
     */
    private extractTokenFromClient(client: Socket): string | null {
        // 1. Check Socket.IO auth object (preferred method for Socket.IO v4+)
        const authToken = (client.handshake.auth as any)?.token;
        if (authToken) {
            return authToken;
        }

        // 2. Check authorization header (same as REST API)
        const [type, token] = client.handshake.headers.authorization?.split(' ') ?? [];
        if (type === 'Bearer' && token) {
            return token;
        }

        // 3. Fallback: Check query parameter (for backward compatibility)
        const tokenFromQuery = client.handshake.query.token as string;
        if (tokenFromQuery) {
            return tokenFromQuery;
        }

        return null;
    }
}

