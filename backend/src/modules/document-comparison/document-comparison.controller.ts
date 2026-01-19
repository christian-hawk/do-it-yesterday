import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { DocumentComparisonService } from './document-comparison.service';
import { JWTAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ComparisonResult } from './gemini.service';

class CompareDocumentsDto {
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
