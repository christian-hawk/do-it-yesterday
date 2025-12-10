export interface WebSocketClient {
    userId: string;
    socketId: string;
    connectedAt: Date;
}

export interface WebSocketMessage {
    event: string;
    data: any;
}

