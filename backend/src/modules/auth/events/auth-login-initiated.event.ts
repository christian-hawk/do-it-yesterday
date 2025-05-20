import { Request } from 'express';
import { UserBasicInfo } from '@qc/modules/users';
import { LoginOutput } from '../interfaces';

export class AuthLoginInitiatedEvent {
    constructor(
        public readonly user: UserBasicInfo,
        public readonly req: Request,
        public readonly rememberMe: boolean,
        public readonly resolve: (output: LoginOutput) => void,
        public readonly reject: (error: any) => void,
    ) {}
}
