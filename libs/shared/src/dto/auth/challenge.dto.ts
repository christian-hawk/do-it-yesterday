import { ChallengeDelivery, ChallengeReason, ChallengeType } from '../../enums/auth';
import { Expose } from 'class-transformer';
import { IsOptional } from 'class-validator';

export class ChallengeDto {
    @Expose()
    @IsOptional()
    type?: ChallengeType;

    @Expose()
    @IsOptional()
    reason?: ChallengeReason;

    @Expose()
    @IsOptional()
    delivery?: ChallengeDelivery | null;
}
