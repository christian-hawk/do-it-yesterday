import { ApiProperty } from '@nestjs/swagger';

export class ResponseBaseMetaDto {
    @ApiProperty({ description: 'Unique request identifier' })
    requestId: string;

    @ApiProperty({ description: 'Time taken to process the request in milliseconds' })
    processingTime: number;
}
