import { SetMetadata } from '@nestjs/common';

export const ACCEPTS_AUTH_CHALLENGE_TOKEN_KEY = 'acceptsAuthChallengeToken';
export const AcceptsAuthChallengeToken = () => SetMetadata(ACCEPTS_AUTH_CHALLENGE_TOKEN_KEY, true);
