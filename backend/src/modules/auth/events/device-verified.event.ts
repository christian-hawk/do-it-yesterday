import { Request } from 'express';
import { AuthChallengeTokenPayload, ChallengeOutput } from '../interfaces';

export class DeviceVerifiedEvent {
    constructor(
        public readonly userId: string,
        public readonly incomingPayload: AuthChallengeTokenPayload,
        public readonly req: Request,
        public readonly resolve: (output: ChallengeOutput) => void,
        public readonly reject: (error: any) => void,
    ) {}
}
