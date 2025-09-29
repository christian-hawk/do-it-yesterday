export interface PasswordMigrationFailureEvent {
    userId: string;
    userEmail: string;
    error: {
        message: string;
        name: string;
        stack?: string;
    };
    migrationContext: {
        timestamp: string;
        userAgent?: string;
        ipAddress?: string;
    };
}

export interface PasswordMigrationSuccessEvent {
    userId: string;
    userEmail: string;
    migrationContext: {
        timestamp: string;
        userAgent?: string;
        ipAddress?: string;
    };
}
