import { Request } from 'express';

export interface RequestWithIsAuthChallengeFlag extends Request {
    isAuthChallengeToken?: boolean;
}
