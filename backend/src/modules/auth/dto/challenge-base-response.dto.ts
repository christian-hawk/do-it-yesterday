import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsOptional } from 'class-validator';
import { Challenge } from '../interfaces';
import { ChallengeDto } from './challenge.dto';

export class ChallengeBaseResponseDto {
    @Expose()
    @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT Auth Challenge Token' })
    @IsOptional()
    authChallengeToken: string;

    @Expose()
    @ApiProperty({ example: ChallengeDto, description: 'Challenge details', type: ChallengeDto })
    @IsOptional()
    challenge?: Challenge;
}
