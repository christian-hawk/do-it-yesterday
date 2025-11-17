import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
    ConnectedSocket,
    MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { WsJwtGuard } from './guards/ws-jwt.guard';
import { WsCurrentUser } from './decorators/ws-current-user.decorator';
import { WebSocketManagerService } from './services/websocket-manager.service';
import { NotificationService } from './services';
import { ConfigKey } from '@qc/core/enums';

@WebSocketGateway({
    cors: {
        origin: (origin, callback) => {
            callback(null, true); // Allow all origins for now, will be configured via env
        },
        credentials: true,
    },
    path: '/notifications/socket',
    namespace: '/',
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server: Server;

    private readonly logger = new Logger(NotificationsGateway.name);

    constructor(
        private readonly websocketManager: WebSocketManagerService,
        private readonly notificationService: NotificationService,
        private readonly configService: ConfigService,
        private readonly jwtService: JwtService,
    ) {}

    /**
     * Handles new WebSocket connection.
     * Authenticates user via JWT and registers connection.
     *
     * @param client - Socket.IO client
     */
    async handleConnection(@ConnectedSocket() client: Socket) {
        try {
            // Extract and validate token
            const token = this.extractToken(client);
            if (!token) {
                this.logger.warn('Connection attempt without token');
                client.disconnect();
                return;
            }

            // Verify JWT token
            const secret = this.configService.get<string>(ConfigKey.SECRET);
            const payload = await this.jwtService.verifyAsync(token, { secret });

            // Attach user data to socket
            const userId = payload.sub;
            client.data.user = {
                id: userId,
                email: payload.email,
                role: payload.role,
            };

            // Register connection
            this.websocketManager.registerConnection(userId, client);

            // Join user to their personal room
            client.join(`user:${userId}`);

            // Send initial state
            const unreadCount = await this.notificationService.getUnreadCount(userId);
            client.emit('unread_count', { count: unreadCount });

            this.logger.log(`WebSocket connected: User ${userId}, Socket ${client.id}`);
        } catch (error) {
            this.logger.error(`Connection error: ${error.message}`);
            client.disconnect();
        }
    }

    /**
     * Handles WebSocket disconnection.
     * Removes connection from manager.
     *
     * @param client - Socket.IO client
     */
    async handleDisconnect(@ConnectedSocket() client: Socket) {
        const userId = client.data.user?.id;

        if (userId) {
            this.websocketManager.removeConnection(userId, client);
            this.logger.log(`WebSocket disconnected: User ${userId}, Socket ${client.id}`);
        }
    }

    /**
     * Handles client request to mark notification as read.
     *
     * @param data - Notification ID to mark as read
     * @param user - Current authenticated user
     */
    @SubscribeMessage('mark_read')
    @UseGuards(WsJwtGuard)
    async handleMarkAsRead(
        @MessageBody() data: { notificationId: string },
        @WsCurrentUser() user: { id: string },
    ): Promise<void> {
        try {
            await this.notificationService.markAsRead(data.notificationId, user.id);

            const unreadCount = await this.notificationService.getUnreadCount(user.id);

            // Broadcast to all user's connections (all tabs)
            this.websocketManager.sendToUser(user.id, 'notification:read', {
                notificationId: data.notificationId,
                unreadCount,
            });
        } catch (error) {
            this.logger.error(`Error marking notification as read: ${error.message}`);
        }
    }

    /**
     * Handles client request to mark all notifications as read.
     *
     * @param user - Current authenticated user
     */
    @SubscribeMessage('mark_all_read')
    @UseGuards(WsJwtGuard)
    async handleMarkAllAsRead(@WsCurrentUser() user: { id: string }): Promise<void> {
        try {
            await this.notificationService.markAllAsRead(user.id);

            // Broadcast to all user's connections
            this.websocketManager.sendToUser(user.id, 'notifications:all_read', {
                unreadCount: 0,
            });
        } catch (error) {
            this.logger.error(`Error marking all as read: ${error.message}`);
        }
    }

    /**
     * Handles client request to delete a notification.
     *
     * @param data - Notification ID to delete
     * @param user - Current authenticated user
     */
    @SubscribeMessage('delete')
    @UseGuards(WsJwtGuard)
    async handleDelete(
        @MessageBody() data: { notificationId: string },
        @WsCurrentUser() user: { id: string },
    ): Promise<void> {
        try {
            await this.notificationService.remove(data.notificationId, user.id);

            const unreadCount = await this.notificationService.getUnreadCount(user.id);

            // Broadcast to all user's connections
            this.websocketManager.sendToUser(user.id, 'notification:deleted', {
                notificationId: data.notificationId,
                unreadCount,
            });
        } catch (error) {
            this.logger.error(`Error deleting notification: ${error.message}`);
        }
    }

    /**
     * Handles client request to get unread count.
     *
     * @param user - Current authenticated user
     * @param client - Socket.IO client
     */
    @SubscribeMessage('get_unread_count')
    @UseGuards(WsJwtGuard)
    async handleGetUnreadCount(@WsCurrentUser() user: { id: string }, @ConnectedSocket() client: Socket): Promise<void> {
        try {
            const unreadCount = await this.notificationService.getUnreadCount(user.id);
            client.emit('unread_count', { count: unreadCount });
        } catch (error) {
            this.logger.error(`Error getting unread count: ${error.message}`);
        }
    }

    /**
     * Extracts JWT token from client handshake.
     * Similar to REST API's extractTokenFromHeader, but adapted for WebSocket.
     *
     * @param client - Socket.IO client
     * @returns Token string or null
     */
    private extractToken(client: Socket): string | null {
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

