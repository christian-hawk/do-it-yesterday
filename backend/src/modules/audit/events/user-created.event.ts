export class UserCreatedEvent {
    constructor(
        public readonly userId: string,
        public readonly email: string,
        public readonly organizationId?: string,
        public readonly createdBy?: string,
        public readonly ipAddress?: string,
        public readonly userAgent?: string,
    ) {}
}
