import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody, ApiProperty } from '@nestjs/swagger';
import { IsArray, ArrayMinSize, IsUUID } from 'class-validator';
import { DocumentComparisonService } from './document-comparison.service';
import { JWTAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ComparisonResult } from './gemini.service';

class CompareDocumentsDto {
    @ApiProperty({
        description: 'Array of document IDs to compare (minimum 2)',
        example: ['c1c6190b-2901-48ec-8262-87b1b25d72b5', '1cc50fde-99c4-469a-8f6e-8fffddf5b283'],
        type: [String],
    })
    @IsArray()
    @ArrayMinSize(2)
    @IsUUID('4', { each: true })
    documentIds: string[];
}

@ApiTags('Document Comparison')
@Controller('documents')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class DocumentComparisonController {
    constructor(private readonly documentComparisonService: DocumentComparisonService) {}

    @Post('compare')
    @ApiOperation({ summary: 'Compare multiple documents with AI-powered analysis' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                documentIds: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Array of document IDs to compare (minimum 2)',
                    example: ['uuid-1', 'uuid-2'],
                },
            },
        },
    })
    async compareDocuments(@Body() body: CompareDocumentsDto): Promise<ComparisonResult> {
        return this.documentComparisonService.compareDocuments(body.documentIds);
    }
}
