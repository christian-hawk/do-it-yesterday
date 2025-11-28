import { Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';

@Injectable()
export class WebSocketManagerService {
    private readonly logger = new Logger(WebSocketManagerService.name);
    private readonly connections: Map<string, Socket[]> = new Map();

    /**
     * Registers a new WebSocket connection for a user.
     * Supports multiple connections per user (multiple tabs/devices).
     *
     * @param userId - User UUID
     * @param socket - Socket.IO client instance
     */
    registerConnection(userId: string, socket: Socket): void {
        const userSockets = this.connections.get(userId) || [];
        userSockets.push(socket);
        this.connections.set(userId, userSockets);

        this.logger.log(`User ${userId} connected. Total connections: ${userSockets.length}`);
    }

    /**
     * Removes a WebSocket connection for a user.
     *
     * @param userId - User UUID
     * @param socket - Socket.IO client instance to remove
     */
    removeConnection(userId: string, socket: Socket): void {
        const userSockets = this.connections.get(userId) || [];
        const filteredSockets = userSockets.filter((s) => s.id !== socket.id);

        if (filteredSockets.length === 0) {
            this.connections.delete(userId);
            this.logger.log(`User ${userId} disconnected. No more connections.`);
        } else {
            this.connections.set(userId, filteredSockets);
            this.logger.log(`User ${userId} connection removed. Remaining: ${filteredSockets.length}`);
        }
    }

    /**
     * Sends a message to a specific user via WebSocket.
     * Emits to all active connections/tabs for that user.
     *
     * @param userId - User UUID
     * @param event - Event name
     * @param data - Data payload to send
     */
    sendToUser(userId: string, event: string, data: any): void {
        const userSockets = this.connections.get(userId) || [];

        if (userSockets.length === 0) {
            this.logger.debug(`User ${userId} not connected, message not sent`);
            return;
        }

        userSockets.forEach((socket) => {
            socket.emit(event, data);
        });

        this.logger.debug(`Sent ${event} to user ${userId} (${userSockets.length} connections)`);
    }

    /**
     * Broadcasts a message to multiple users.
     *
     * @param userIds - Array of user UUIDs
     * @param event - Event name
     * @param data - Data payload to send
     */
    broadcastToUsers(userIds: string[], event: string, data: any): void {
        userIds.forEach((userId) => {
            this.sendToUser(userId, event, data);
        });
    }

    /**
     * Checks if a user is currently connected.
     *
     * @param userId - User UUID
     * @returns boolean indicating if user has active connections
     */
    isUserOnline(userId: string): boolean {
        const sockets = this.connections.get(userId);
        return sockets !== undefined && sockets.length > 0;
    }

    /**
     * Gets connection statistics for monitoring.
     *
     * @returns Object containing total users and connections
     */
    getConnectionStats(): { totalUsers: number; totalConnections: number } {
        let totalConnections = 0;
        this.connections.forEach((sockets) => {
            totalConnections += sockets.length;
        });

        return {
            totalUsers: this.connections.size,
            totalConnections,
        };
    }
}

