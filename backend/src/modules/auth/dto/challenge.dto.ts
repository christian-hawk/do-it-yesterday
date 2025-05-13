import { ApiProperty } from '@nestjs/swagger';
import { ChallengeDelivery, ChallengeReason, ChallengeType } from '@qc/modules/auth/enums';
import { Expose } from 'class-transformer';
import { IsOptional } from 'class-validator';

export class ChallengeDto {
    @Expose()
    @ApiProperty({ example: ChallengeType.MFA, description: 'Challenge type', enum: ChallengeType })
    @IsOptional()
    type: ChallengeType;

    @Expose()
    @ApiProperty({ example: ChallengeReason.REQUIRED, description: 'Challenge reason', enum: ChallengeReason })
    @IsOptional()
    reason?: ChallengeReason;

    @Expose()
    @ApiProperty({ example: ChallengeDelivery.SMS, description: 'Challenge delivery', enum: ChallengeDelivery })
    @IsOptional()
    delivery?: ChallengeDelivery | null;
}
