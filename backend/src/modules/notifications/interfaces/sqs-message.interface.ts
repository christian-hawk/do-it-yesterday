export interface SqsNotificationMessage {
    notificationId: string;
    userId: string;
    type: string;
    category: string;
    priority: string;
    timestamp: string;
}

export interface SqsMessageAttributes {
    priority: string;
    category: string;
    userId: string;
}

