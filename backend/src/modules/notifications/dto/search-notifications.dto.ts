import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class SearchNotificationsDto {
    @ApiProperty({ example: 'project assigned', description: 'Search query (minimum 2 characters)' })
    @IsNotEmpty()
    @IsString()
    @MinLength(2)
    query: string;
}

