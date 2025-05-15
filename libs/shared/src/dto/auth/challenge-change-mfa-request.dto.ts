import { Expose } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class ChallengeChangeMFARequestDto {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    mfaMethodId: string;
}
