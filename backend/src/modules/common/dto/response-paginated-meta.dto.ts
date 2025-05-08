import { ApiProperty } from '@nestjs/swagger';
import { ResponseBaseMetaDto } from './response-base-meta.dto';

export class ResponsePaginatedMetaDto extends ResponseBaseMetaDto {
    @ApiProperty({ description: 'Total number of items available' })
    totalCount: number;

    @ApiProperty({ description: 'Total number of pages' })
    totalPages: number;

    @ApiProperty({ description: 'Current page number' })
    currentPage: number;

    @ApiProperty({ description: 'Number of items per page' })
    limit: number;
}
