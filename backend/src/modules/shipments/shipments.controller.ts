import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
    Req,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ShipmentsService, CreateShipmentRequestDto } from './shipments.service';
import { JWTAuthGuard } from '@qc/modules/auth/guards/jwt-auth.guard';
import { CaslAbilityGuard } from '@qc/modules/casl/guards';
import { CheckAbilities } from '@qc/modules/casl/decorators';
import { CaslAction } from '@qc/modules/casl/enums';
import { RbacSubjects } from '@qc/modules/rbac/permissions/rbac-permissions';
import { Public } from '@qc/modules/auth/decorators/public.decorator';
import { Request } from 'express';

@ApiTags('Shipments')
@Controller('shipments')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class ShipmentsController {
    constructor(private readonly shipmentsService: ShipmentsService) {}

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
    async list() {
        return this.shipmentsService.listShipments();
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
        return this.shipmentsService.updateShipment(id, updates, req);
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
                file: { type: 'string', format: 'binary' },
            },
        },
    })
    @ApiResponse({ status: 200, description: 'Mock parsed response returned' })
    async uploadDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Body('documentType') documentType: string,
        @UploadedFile() file: Express.Multer.File,
    ) {
        return this.shipmentsService.processAndStoreDocument(id, documentType, file);
    }

    @Get(':id/documents/:docId/fields')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'List parsed fields for a document' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async listParsedFields(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
    ) {
        return this.shipmentsService.listParsedFields(docId);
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
    ) {
        return this.shipmentsService.acceptOrEditField(docId, fieldKey, body);
    }

    @Post(':id/documents/:docId/fields/bulk-accept')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Accept all parsed fields for a document' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async bulkAcceptFields(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
    ) {
        return this.shipmentsService.bulkAcceptFields(docId);
    }

    @Post(':id/documents/:docId/fields/bulk-update-and-accept')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update and accept all parsed fields for a document in one call' })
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
        },
    ) {
        return this.shipmentsService.bulkUpdateAndAcceptFields(docId, body.fields);
    }

    @Get(':id/steps')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get wizard steps with statuses' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async listSteps(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ) {
        return this.shipmentsService.listSteps(id);
    }

    @Put(':id/steps/:name')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update step status (e.g., Skipped, Completed)' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async updateStep(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('name') name: string,
        @Body() body: { status: 'Pending' | 'Skipped' | 'Completed' },
    ) {
        await this.shipmentsService.updateStep(id, name, body.status);
        return this.shipmentsService.listSteps(id);
    }

    @Get(':id/export')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Export dispositionRecord as CSV if all required steps done' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async exportCsv(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ) {
        return this.shipmentsService.exportCsv(id);
    }

    @Get(':id/disposition')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Aggregated dispositionRecord view for shipment' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async disposition(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ) {
        return this.shipmentsService.getDispositionRecord(id);
    }

    @Get(':id/checklist')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get document checklist for shipment' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getChecklist(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ) {
        return this.shipmentsService.getChecklist(id);
    }

    @Post(':id/documents/:docId/reprocess')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reprocess document to generate mock parsed fields (for existing documents)' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async reprocessDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
    ) {
        return this.shipmentsService.reprocessDocument(docId);
    }

    @Get(':id/documents/:docId/download-url')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a signed download URL for a document' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getDocumentDownloadUrl(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
    ) {
        return this.shipmentsService.getDocumentDownloadUrl(docId);
    }

    @Public()
    @Post(':id/documents/:docId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for processed document results' })
    async mlCallback(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
        @Body() body: any,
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

        return this.shipmentsService.handleMLCallback(id, docId, body);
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
    ) {
        return this.shipmentsService.getDocumentValidationSummary(docId);
    }

    @Get(':id/validation-summary')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 100, ttl: 60000 } })
    @ApiOperation({ summary: 'Get validation summary for entire shipment (all documents)' })
    @ApiResponse({ status: 200, description: 'Returns aggregated validation summary across all documents' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async getShipmentValidationSummary(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ) {
        return this.shipmentsService.getShipmentValidationSummary(id);
    }

    @Post(':id/documents/:docId/validate')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually trigger validation for a document' })
    @ApiResponse({ status: 200, description: 'Validation completed' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.SHIPMENTS })
    async validateDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
    ) {
        return this.shipmentsService.validateDocument(docId);
    }

    @Get(':id/documents/:docId/can-accept')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if document can be accepted (no blocking validation errors)' })
    @ApiResponse({ status: 200, description: 'Returns whether document can be accepted' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async canAcceptDocument(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('docId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) docId: string,
    ) {
        return this.shipmentsService.canAcceptDocument(docId);
    }

    @Get(':id/can-export')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if shipment can be exported (no blocking validation errors)' })
    @ApiResponse({ status: 200, description: 'Returns whether shipment can be exported' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.SHIPMENTS })
    async canExportShipment(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ) {
        return this.shipmentsService.canExportShipment(id);
    }
}
