import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export enum SecurityEventTimePeriod {
    ONE_DAY = '1d',
    SEVEN_DAYS = '7d',
    THIRTY_DAYS = '30d',
    ALL = 'all',
}

export class GetSecurityEventsDto {
    @ApiProperty({
        enum: SecurityEventTimePeriod,
        example: SecurityEventTimePeriod.SEVEN_DAYS,
        description: 'Time period filter',
        required: false,
        default: SecurityEventTimePeriod.SEVEN_DAYS,
    })
    @IsOptional()
    @IsEnum(SecurityEventTimePeriod)
    period?: SecurityEventTimePeriod = SecurityEventTimePeriod.SEVEN_DAYS;

    @ApiProperty({
        example: 1,
        description: 'Page number (starts at 1)',
        required: false,
        default: 1,
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number = 1;

    @ApiProperty({
        example: 20,
        description: 'Number of items per page',
        required: false,
        default: 20,
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    limit?: number = 20;
}

