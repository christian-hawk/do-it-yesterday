export class UserActivatedEvent {
    constructor(
        public readonly userId: string,
        public readonly activationType: 'email' | 'device' | 'admin',
        public readonly activatedBy?: string,
        public readonly ipAddress?: string,
        public readonly userAgent?: string,
    ) {}
}
