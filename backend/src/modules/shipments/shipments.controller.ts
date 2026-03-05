import {
    BadRequestException,
    Body,
    Controller,
    Query,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
    Req,
    Res,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { validateFileContent, MAX_FILE_SIZE } from '@qc/modules/common/utils/file-validation.util';
import { ShipmentsService, CreateShipmentRequestDto } from './shipments.service';
import { JWTAuthGuard } from '@qc/modules/auth/guards/jwt-auth.guard';
import { CaslAbilityGuard } from '@qc/modules/casl/guards';
import { CheckAbilities } from '@qc/modules/casl/decorators';
import { CaslAction } from '@qc/modules/casl/enums';
import { RbacSubjects } from '@qc/modules/rbac/permissions/rbac-permissions';
import { Public } from '@qc/modules/auth/decorators/public.decorator';
import { Request, Response } from 'express';

@ApiTags('Shipments')
@Controller('shipments')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class ShipmentsController {
    constructor(private readonly shipmentsService: ShipmentsService) { }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new shipment (minimal info allowed)' })
    @CheckAbilities({ action: CaslAction.Manage, subject: RbacSubjects.SHIPMENTS })
    async create(@Body() body: CreateShipmentRequestDto, @Req() req: Request) {
        return this.shipmentsService.createShipment(body, req);
    }

    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'List shipments' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async list(@Req() req: Request) {
        return this.shipmentsService.listShipments((req as any)?.user);
    }

    @Get(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get shipment details' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async get(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getShipment(id, (req as any)?.user);
    }

    @Put(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update shipment basic info' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async update(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() updates: Partial<CreateShipmentRequestDto>,
        @Req() req: Request,
    ) {
        return this.shipmentsService.updateShipment(id, updates, req, (req as any)?.user);
    }

    @Post(':id/assignees')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Add one or more assignees (consultants/auditors) to a shipment' })
    @CheckAbilities({ action: CaslAction.Manage, subject: RbacSubjects.SHIPMENTS })
    async addAssignees(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: { assignees: Array<{ userId: string; role: string }> },
        @Req() req: Request,
    ) {
        await this.shipmentsService.addAssignees(id, body.assignees || [], req);
        return this.shipmentsService.getShipment(id);
    }

    @Post(':id/assignees/remove')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Remove an assignee from a shipment' })
    @CheckAbilities({ action: CaslAction.Manage, subject: RbacSubjects.SHIPMENTS })
    async removeAssignee(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: { userId: string; role: string },
        @Req() req: Request,
    ) {
        await this.shipmentsService.removeAssignee(id, body.userId, body.role, req);
        return this.shipmentsService.getShipment(id);
    }

    @Post(':id/assignees/self-assign')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Self-assign to a shipment (for QCO/Consultants)' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async selfAssign(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        await this.shipmentsService.selfAssign(id, req);
        return this.shipmentsService.getShipment(id);
    }

    // Mock upload endpoint (parsing done elsewhere)
    @Post(':id/documents')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Upload document (mock)' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    @ApiBody({
        description: 'Document upload with mock parser',
        schema: {
            type: 'object',
            properties: {
                documentType: { type: 'string' },
                testingCategory: { type: 'string', description: 'Testing category for CertificateOfAnalysis: RELEASE, FULL, CONFIRMATORY, IDENTITY' },
                file: { type: 'string', format: 'binary' },
            },
        },
    })
    @ApiResponse({ status: 200, description: 'Mock parsed response returned' })
    async uploadDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body('documentType') documentType: string,
        @Body('testingCategory') testingCategory: string | undefined,
        @Body('oldDocumentId') oldDocumentId: string | undefined,
        @UploadedFile() file: Express.Multer.File,
        @Req() req: Request,
    ) {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            throw new BadRequestException('Only PDF, JPEG, JPG and PNG files are allowed');
        }

        validateFileContent(file);

        return this.shipmentsService.processAndStoreDocument(id, documentType, file, (req as any)?.user, oldDocumentId, testingCategory);
    }

    @Get(':id/documents/download-all')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Download all shipment documents as a ZIP archive' })
    @ApiResponse({ status: 200, description: 'ZIP archive of all documents' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async downloadAllDocuments(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Res() res: Response,
        @Req() req: Request,
    ) {
        return this.shipmentsService.downloadAllDocumentsAsZip(id, res, (req as any)?.user);
    }

    @Delete(':id/documents/:docId')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Delete a document from shipment' })
    @CheckAbilities({ action: CaslAction.Delete, subject: RbacSubjects.SHIPMENTS })
    @ApiResponse({ status: 200, description: 'Document deleted successfully' })
    async deleteDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.deleteDocument(id, docId, (req as any)?.user);
    }

    @Get(':id/documents/:docId/fields')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'List parsed fields for a document' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async listParsedFields(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.listParsedFields(docId, (req as any)?.user);
    }

    @Put(':id/documents/:docId/fields/:fieldKey')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Accept or edit a parsed field' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async acceptOrEditField(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Param('fieldKey') fieldKey: string,
        @Body() body: { valueText?: string; valueNumber?: number; valueBoolean?: boolean; valueDate?: string },
        @Req() req: Request,
    ) {
        return this.shipmentsService.acceptOrEditField(docId, fieldKey, body, (req as any)?.user);
    }

    @Post(':id/documents/:docId/fields/bulk-accept')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Accept all parsed fields for a document' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async bulkAcceptFields(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.bulkAcceptFields(docId, (req as any)?.user);
    }

    @Post(':id/documents/:docId/fields/bulk-update-and-accept')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update and accept all parsed fields and tables for a document in one call' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async bulkUpdateAndAcceptFields(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Body()
        body: {
            fields: Array<{
                fieldKey: string;
                valueText?: string;
                valueNumber?: number;
                valueBoolean?: boolean;
                valueDate?: string;
            }>;
            tables?: Array<{
                tableName: string;
                rows: Record<string, any>[];
            }>;
        },
        @Req() req: Request,
    ) {
        return this.shipmentsService.bulkUpdateAndAcceptFields(docId, body.fields, body.tables, (req as any)?.user);
    }

    @Get(':id/steps')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get wizard steps with statuses' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async listSteps(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.listSteps(id, (req as any)?.user);
    }

    @Get(':id/activity')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get shipment activity (append-only)' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async listActivity(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.listShipmentActivity(id, (req as any)?.user);
    }

    @Get(':id/export')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Export dispositionRecord as CSV if all required steps done' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async exportCsv(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.exportCsv(id, (req as any)?.user);
    }

    @Get(':id/disposition')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Aggregated dispositionRecord view for shipment' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async disposition(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getDispositionRecord(id, (req as any)?.user);
    }

    @Get(':id/checklist')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get document checklist for shipment' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getChecklist(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getChecklist(id, (req as any)?.user);
    }

    @Post(':id/documents/:docId/reprocess')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reprocess document to generate mock parsed fields (for existing documents)' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async reprocessDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.reprocessDocument(docId, (req as any)?.user);
    }

    @Get(':id/documents/:docId/download-url')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a signed download URL for a document' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getDocumentDownloadUrl(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getDocumentDownloadUrl(docId, (req as any)?.user);
    }

    @Public()
    @Post(':id/documents/:docId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for processed document results' })
    async mlCallback(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Body() body: any,
        @Query('oldDocumentId') oldDocumentId: string | undefined,
        @Req() req: Request,
    ) {
        console.log('=================================================');
        console.log('ML CALLBACK RECEIVED');
        console.log('=================================================');
        console.log(`Timestamp: ${new Date().toISOString()}`);
        console.log(`Shipment ID: ${id}`);
        console.log(`Document ID: ${docId}`);
        console.log(`Request IP: ${req.ip}`);
        console.log(`Request Headers:`, JSON.stringify(req.headers, null, 2));
        console.log(`Callback Payload:`, JSON.stringify(body, null, 2));
        console.log('=================================================');

        return this.shipmentsService.handleMLCallback(id, docId, {
            ...(body || {}),
            oldDocumentId,
        });
    }

    // ==================== VALIDATION ENDPOINTS ====================

    @Get(':id/documents/:docId/validation-summary')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 100, ttl: 60000 } })
    @ApiOperation({ summary: 'Get validation summary for a specific document' })
    @ApiResponse({ status: 200, description: 'Returns validation summary with all issues' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getDocumentValidationSummary(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getDocumentValidationSummary(docId, (req as any)?.user);
    }

    @Get(':id/validation-summary')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 100, ttl: 60000 } })
    @ApiOperation({ summary: 'Get validation summary for entire shipment (all documents)' })
    @ApiResponse({ status: 200, description: 'Returns aggregated validation summary across all documents' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getShipmentValidationSummary(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getShipmentValidationSummary(id, (req as any)?.user);
    }

    @Post(':id/documents/:docId/validate')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually trigger validation for a document' })
    @ApiResponse({ status: 200, description: 'Validation completed' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async validateDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.validateDocument(docId, (req as any)?.user);
    }

    @Post(':id/validate')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually trigger validation for all documents in a shipment' })
    @ApiResponse({ status: 200, description: 'Validation completed' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async validateShipment(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.validateShipment(id, (req as any)?.user);
    }

    @Get(':id/documents/:docId/can-accept')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if document can be accepted (no blocking validation errors)' })
    @ApiResponse({ status: 200, description: 'Returns whether document can be accepted' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async canAcceptDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.canAcceptDocument(docId, (req as any)?.user);
    }

    @Get(':id/can-export')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if shipment can be exported (no blocking validation errors)' })
    @ApiResponse({ status: 200, description: 'Returns whether shipment can be exported' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async canExportShipment(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.canExportShipment(id, (req as any)?.user);
    }

    // ==================== DOCUMENT PROVISION ENDPOINTS ====================

    @Get(':id/document-provision')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get document provision data for a shipment' })
    @ApiResponse({ status: 200, description: 'Returns document provision data' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getDocumentProvision(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getDocumentProvision(id, (req as any)?.user);
    }

    @Put(':id/document-provision')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update document provision data for a shipment' })
    @ApiResponse({ status: 200, description: 'Returns updated document provision data' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async updateDocumentProvision(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: any,
        @Req() req: Request,
    ) {
        return this.shipmentsService.updateDocumentProvision(id, body, (req as any)?.user);
    }

    // ==================== DOCUMENT COMPARISON ENDPOINTS ====================

    @Get(':id/documents-for-comparison')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get documents from this shipment that are available for comparison' })
    @ApiResponse({ status: 200, description: 'Returns list of documents with parsed fields' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getDocumentsForComparison(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getDocumentsForComparison(id, (req as any)?.user);
    }

    @Post(':id/compare-documents')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Compare two disposition documents from this shipment' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                documentIds: {
                    type: 'array',
                    items: { type: 'string', format: 'uuid' },
                    minItems: 2,
                    maxItems: 2,
                },
            },
            required: ['documentIds'],
        },
    })
    @ApiResponse({ status: 200, description: 'Returns comparison results with AI analysis' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async compareDocuments(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: { documentIds: string[] },
        @Req() req: Request,
    ) {
        return this.shipmentsService.compareDocuments(id, body.documentIds, (req as any)?.user);
    }

    // ==================== SAMPLE REQUEST FORM ENDPOINTS ====================

    @Get(':id/sample-request-form/data')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get sample request form data for shipment products' })
    @ApiResponse({ status: 200, description: 'Returns sample request form data with products and document metadata' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getSampleRequestFormData(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getSampleRequestFormData(id, (req as any)?.user);
    }

    @Get(':id/sample-request-form/check')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if sample request PDF already exists' })
    @ApiResponse({ status: 200, description: 'Returns whether PDF exists and download URL if available' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async checkExistingSampleRequestPdf(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getExistingGeneratedPdf(id, 'Sample request pdf', (req as any)?.user);
    }

    @Post(':id/sample-request-form/generate-pdf')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Generate sample request form PDF for shipment products (using edited form data)' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                lotNumber: { type: 'string' },
                qcAddress: { type: 'string' },
                approvedByUserId: { type: 'string', format: 'uuid', nullable: true },
                rows: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            productId: { type: 'string', format: 'uuid' },
                            sampleRequirementId: { type: 'string', format: 'uuid' },
                            qtyForTesting: { type: 'string' },
                            qtyForIdTesting: { type: 'string' },
                            qtyForQc: { type: 'string' },
                            qtyForRetains: { type: 'string' },
                            qtyForOtherSamples: { type: 'string' },
                            noteForTesting: { type: 'string' },
                            noteForIdTesting: { type: 'string' },
                            noteForQc: { type: 'string' },
                            noteForRetains: { type: 'string' },
                            noteForOtherSamples: { type: 'string' },
                        },
                        required: ['productId', 'sampleRequirementId'],
                    },
                },
            },
            required: ['rows'],
        },
    })
    @ApiResponse({
        status: 200,
        description: 'PDF file generated successfully',
        content: {
            'application/pdf': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async generateSampleRequestPDFWithEditedData(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: any,
        @Res() res: Response,
        @Req() req: Request,
    ) {
        return this.shipmentsService.generateSampleRequestPDFWithEditedData(id, body, res, (req as any)?.user);
    }

    @Post(':id/sample-request-form/download')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Finalize sample request form PDF for download (signed + persisted)' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                lotNumber: { type: 'string' },
                qcAddress: { type: 'string' },
                approvedByUserId: { type: 'string', format: 'uuid', nullable: true },
                rows: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            productId: { type: 'string', format: 'uuid' },
                            sampleRequirementId: { type: 'string', format: 'uuid' },
                            qtyForTesting: { type: 'string' },
                            qtyForIdTesting: { type: 'string' },
                            qtyForQc: { type: 'string' },
                            qtyForRetains: { type: 'string' },
                            qtyForOtherSamples: { type: 'string' },
                            noteForTesting: { type: 'string' },
                            noteForIdTesting: { type: 'string' },
                            noteForQc: { type: 'string' },
                            noteForRetains: { type: 'string' },
                            noteForOtherSamples: { type: 'string' },
                        },
                        required: ['productId', 'sampleRequirementId'],
                    },
                },
            },
            required: ['rows'],
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Signed PDF file generated successfully',
        content: {
            'application/pdf': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async finalizeSampleRequestPdfForDownload(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: any,
        @Res() res: Response,
        @Req() req: Request,
    ) {
        return this.shipmentsService.finalizeSampleRequestPDFWithEditedDataForDownload(
            id,
            body,
            res,
            (req as any)?.user,
        );
    }

    @Post(':id/sample-request-form/email')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Finalize sample request form PDF and send via email (signed + persisted)' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                lotNumber: { type: 'string' },
                qcAddress: { type: 'string' },
                approvedByUserId: { type: 'string', format: 'uuid', nullable: true },
                receiverEmail: { type: 'string' },
                receiverEmails: { type: 'array', items: { type: 'string' } },
                subject: { type: 'string' },
                messageBody: { type: 'string' },
                rows: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            productId: { type: 'string', format: 'uuid' },
                            sampleRequirementId: { type: 'string', format: 'uuid' },
                            qtyForTesting: { type: 'string' },
                            qtyForIdTesting: { type: 'string' },
                            qtyForQc: { type: 'string' },
                            qtyForRetains: { type: 'string' },
                            qtyForOtherSamples: { type: 'string' },
                            noteForTesting: { type: 'string' },
                            noteForIdTesting: { type: 'string' },
                            noteForQc: { type: 'string' },
                            noteForRetains: { type: 'string' },
                            noteForOtherSamples: { type: 'string' },
                        },
                        required: ['productId', 'sampleRequirementId'],
                    },
                },
            },
            required: ['rows'],
        },
    })
    @ApiResponse({ status: 200, description: 'Email request accepted' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async finalizeSampleRequestPdfForEmail(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() body: any,
        @Req() req: Request,
    ) {
        return this.shipmentsService.finalizeSampleRequestPDFWithEditedDataForEmail(id, body, (req as any)?.user);
    }

    // ==================== TEST REQUEST FORM ENDPOINTS ====================

    @Get(':id/test-request-form/data')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get test request form data for shipment products' })
    @ApiResponse({ status: 200, description: 'Returns test request form data with products linked to shipment' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getTestRequestFormData(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getTestRequestFormData(id, (req as any)?.user);
    }

    @Get(':id/test-request-form/check')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if test request PDF already exists' })
    @ApiResponse({ status: 200, description: 'Returns whether PDF exists and download URL if available' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async checkExistingTestRequestPdf(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getExistingGeneratedPdf(id, 'Test request pdf', (req as any)?.user);
    }

    @Get(':id/test-request-template-config')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get test request template configuration for shipment customer' })
    @ApiResponse({ status: 200, description: 'Template configuration retrieved successfully' })
    @ApiResponse({ status: 404, description: 'Shipment or template not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getTestRequestTemplateConfig(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
    ) {
        return this.shipmentsService.getTestRequestTemplateConfig(shipmentId);
    }

    @Get(':id/client-contacts')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get client contacts for shipment customer' })
    @ApiResponse({ status: 200, description: 'Client contacts retrieved successfully' })
    @ApiResponse({ status: 404, description: 'Shipment or customer not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getClientContacts(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
    ) {
        return this.shipmentsService.getClientContacts(shipmentId);
    }

    @Get(':id/client-users')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get client users (with access) for shipment customer' })
    @ApiResponse({ status: 200, description: 'Client users retrieved successfully' })
    @ApiResponse({ status: 404, description: 'Shipment or customer not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getClientUsers(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getClientUsers(shipmentId, (req as any)?.user);
    }

    @Post(':id/products/:productId/generate-test-request-pdf')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Preview test request PDF using customer-specific template (v2) (no side effects)' })
    @ApiBody({
        description: 'Dynamic form data based on template configuration',
        schema: {
            type: 'object',
            additionalProperties: true,
        },
    })
    @ApiResponse({
        status: 200,
        description: 'PDF generated successfully using customer template',
        content: {
            'application/pdf': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({ status: 404, description: 'Product, shipment, or template not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async generateTestRequestPdfV2(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body() formData: Record<string, any>,
        @Res() res: Response,
        @Req() req: Request,
    ): Promise<void> {
        return this.shipmentsService.generateTestRequestPdfV2(shipmentId, productId, formData, res, (req as any)?.user);
    }

    @Post(':id/products/:productId/test-request-form/download')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Finalize Test Request PDF (v2) for download (signed + persisted)' })
    @ApiBody({
        description: 'Dynamic form data based on template configuration',
        schema: {
            type: 'object',
            additionalProperties: true,
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Signed PDF file generated successfully',
        content: {
            'application/pdf': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({ status: 404, description: 'Product, shipment, or template not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async finalizeTestRequestPdfV2ForDownload(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body() formData: Record<string, any>,
        @Res() res: Response,
        @Req() req: Request,
    ): Promise<void> {
        return this.shipmentsService.finalizeTestRequestPdfV2ForDownload(
            shipmentId,
            productId,
            formData,
            res,
            (req as any)?.user,
        );
    }

    @Post(':id/products/:productId/test-request-form/email')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Finalize Test Request PDF (v2) and send via email (signed + persisted)' })
    @ApiBody({
        description: 'Dynamic form data based on template configuration plus optional email fields',
        schema: {
            type: 'object',
            additionalProperties: true,
        },
    })
    @ApiResponse({ status: 200, description: 'Email request accepted' })
    @ApiResponse({ status: 404, description: 'Product, shipment, or template not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async finalizeTestRequestPdfV2ForEmail(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body()
        body: Record<string, any> & {
            receiverEmail?: string;
            receiverEmails?: string[];
            subject?: string;
            messageBody?: string;
        },
        @Req() req: Request,
    ) {
        return this.shipmentsService.finalizeTestRequestPdfV2ForEmail(shipmentId, productId, body, (req as any)?.user);
    }
    @Post(':id/overview-export-pdf')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Generate overview summary PDF with all fields and values' })
    @ApiResponse({
        status: 200,
        description: 'PDF file generated successfully',
    })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async generateOverviewPDF(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body() overviewData: any,
        @Res() res: Response,
        @Req() req: Request,
    ) {
        return this.shipmentsService.generateOverviewPDF(id, overviewData, res, (req as any)?.user);
    }

    @Get(':id/products/:productId/packaging-inspection-form/data')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get packaging inspection form data (prefill) for a shipment product' })
    @ApiResponse({ status: 200, description: 'Returns packaging inspection prefill data' })
    @ApiResponse({ status: 404, description: 'Product, shipment, or inspection photos not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getPackagingInspectionFormData(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Param('productId', ParseUUIDPipe) productId: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getPackagingInspectionFormData(shipmentId, productId, (req as any)?.user);
    }

    @Get(':id/packaging-inspection-form/check')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if packaging inspection PDF already exists' })
    @ApiResponse({ status: 200, description: 'Returns whether PDF exists and download URL if available' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async checkExistingPackagingInspectionPdf(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getExistingGeneratedPdf(id, 'Packaging inspection pdf', (req as any)?.user);
    }

    @Post(':id/products/:productId/generate-packaging-inspection-pdf')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Generate Packaging Inspection PDF for a product in a shipment' })
    @ApiBody({
        description: 'Packaging inspection form data',
        schema: {
            type: 'object',
            properties: {
                receivingDate: { type: 'string' },
                receivingNumber: { type: 'string' },
                quantityReceived: { type: 'string' },
                damages: { type: 'string' },
                insideLotNumber: { type: 'string' },
                sampleIncludingRetains: { type: 'string' },
                quantityAvailableForDisposition: { type: 'string' },
                productVisualInspectionAcceptable: { type: 'string', enum: ['Yes', 'No'] },
                comments: { type: 'string' },
                inspectedBy: { type: 'string' },
                inspectionDate: { type: 'string' },
                packagingInspectedBy: { type: 'string' },
                packagingInspectionDate: { type: 'string' },
                otherComponentCodes: { type: 'string' },
                meetsPackagingInspection: { type: 'string', enum: ['Yes', 'No'] },
                deviationNumber: { type: 'string' },
                meetsUniqueIdentifierCertificate: { type: 'string', enum: ['Yes', 'No'] },
                physicalUicConfirmed: { type: 'string', enum: ['Yes', 'No'] },
                approvedBy: { type: 'string' },
                signatureReason: { type: 'string' },
                signingTime: { type: 'string' },
                recordApprovalDate: { type: 'string' },
            },
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Packaging inspection PDF generated successfully',
        content: {
            'application/pdf': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({ status: 404, description: 'Product, shipment, or inspection photos not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async generatePackagingInspectionPdf(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body() formData: Record<string, any>,
        @Res() res: Response,
        @Req() req?: any,
    ): Promise<void> {
        return this.shipmentsService.generatePackagingInspectionPdf(shipmentId, productId, formData, res, req?.user);
    }
    @Post(':id/products/:productId/packaging-inspection-form/save')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Save Packaging Inspection PDF (signed + persisted) without downloading' })
    @ApiBody({
        description: 'Packaging inspection form data (same payload as preview) used to finalize and persist the PDF',
        schema: {
            type: 'object',
            additionalProperties: true,
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Packaging inspection PDF saved successfully',
        schema: {
            type: 'object',
            properties: {
                data: {
                    type: 'object',
                    properties: {
                        saved: { type: 'boolean' },
                    },
                },
            },
        },
    })
    @ApiResponse({ status: 404, description: 'Product, shipment, or inspection photos not found' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async finalizePackagingInspectionPdfForSave(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        shipmentId: string,
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body() formData: Record<string, any>,
        @Req() req?: any,
    ): Promise<{ data: { saved: boolean } }> {
        return this.shipmentsService.finalizePackagingInspectionPdfForSave(shipmentId, productId, formData, req?.user);
    }
    // ==================== DEVIATION DETECTION ENDPOINTS ====================

    @Get(':id/deviation-detection')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get deviation detection results for a shipment' })
    @ApiResponse({ status: 200, description: 'Returns deviation detection results' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getDeviationDetection(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Query('type') analysisType: 'mentions' | 'cross_document' | undefined,
        @Req() req: Request,
    ) {
        return this.shipmentsService.getDeviationDetection(id, analysisType, (req as any)?.user);
    }

    @Post(':id/deviation-detection/analyze')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Force re-analyze deviation detection for a shipment' })
    @ApiResponse({ status: 200, description: 'Returns new deviation detection results' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async analyzeDeviations(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Query('type') analysisType: 'mentions' | 'cross_document' = 'cross_document',
        @Req() req: Request,
    ) {
        return this.shipmentsService.forceAnalyzeDeviations(id, analysisType, (req as any)?.user);
    }
}
