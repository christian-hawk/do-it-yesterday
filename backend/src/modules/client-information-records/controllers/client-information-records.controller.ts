import {
    Controller,
    Get,
    Post,
    Put,
    Patch,
    Delete,
    Param,
    Query,
    Body,
    UseGuards,
    HttpCode,
    HttpStatus,
    ParseUUIDPipe,
    UseInterceptors,
    UploadedFile,
    NotFoundException,
    BadRequestException,
    ForbiddenException,
} from '@nestjs/common';
import { UserRole } from '@qc/shared/enums';
import { FileInterceptor } from '@nestjs/platform-express';
import { validateFileContent } from '@qc/modules/common/utils/file-validation.util';
import { JWTAuthGuard, GetCurrentUser, Public } from '@qc/modules/auth';
import { RbacGuard, RequireOperation } from '@qc/modules/rbac';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody, ApiQuery } from '@nestjs/swagger';
import { ClientInformationRecordService, CirVersioningService } from '../services';

import {
    CreateClientInformationRecordRequestDto,
    UpdateClientInformationRecordRequestDto,
    ClientInformationRecordResponseDto,
    PaginationQueryDto,
} from '@qc/shared/dto/backend';

import { Expose, plainToInstance, Type } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import {
    PaginatedResult,
    ApiPaginatedResponse,
    ApiResourceResponse,
    InProcessDocumentDto,
    DocumentStatusDto,
} from '@qc/modules/common';
import { MLJobStatusService } from '@qc/modules/ml-job-status';
import { UserBasicInfo } from '@qc/modules/users/interfaces';
import { ProductService } from '@qc/modules/products/services';

class ClientInformationRecordsQueryDto extends PaginationQueryDto {
    @IsOptional()
    @Type(() => Boolean)
    @IsBoolean()
    declare withDeleted?: boolean;
}

class ClientInformationRecordListResponseDto extends ClientInformationRecordResponseDto {
    @Expose()
    @Type(() => Date)
    declare deletedAt?: Date | null;
}

@ApiTags('Client Information Records')
@Controller('client-information-records')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class ClientInformationRecordsController {
    constructor(
        private readonly clientInformationRecordService: ClientInformationRecordService,
        private readonly mlJobStatusService: MLJobStatusService,
        private readonly cirVersioningService: CirVersioningService,
        private readonly productService: ProductService,
    ) { }

    @Public()
    @Post('approved-carriers/documents/:documentId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for Approved Carrier document processing (legacy route)' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Callback processed successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    async handleApprovedCarrierMLCallbackLegacy(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
        @Body() payload: any,
    ): Promise<any> {
        return await this.productService.handleApprovedCarrierMLCallback(documentId, payload);
    }

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new client record' })
    @ApiBody({ type: CreateClientInformationRecordRequestDto })
    @ApiResourceResponse(ClientInformationRecordResponseDto, {
        description: 'Client record created successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 409, description: 'Conflict (document number already exists).' })
    async create(
        @Body() createDto: CreateClientInformationRecordRequestDto,
    ): Promise<ClientInformationRecordResponseDto> {
        const { generalOverview, licensableActivities, ...clientRecordData } = createDto;

        const clientRecord = await this.clientInformationRecordService.create({
            ...clientRecordData,
            asOfDate: new Date(createDto.asOfDate),
            generalOverview,
            licensableActivities,
        });
        return plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all client records with pagination and optional filtering' })
    @ApiQuery({ name: 'page', required: false, description: 'Page number (default: 1)', example: 1 })
    @ApiQuery({ name: 'limit', required: false, description: 'Items per page (default: 10, max: 100)', example: 10 })
    @ApiQuery({ name: 'search', required: false, description: 'Search term for general filtering', example: 'ACME' })
    @ApiQuery({
        name: 'documentNumber',
        required: false,
        description: 'Filter by exact document number',
        example: 'QR-043-5',
    })
    @ApiPaginatedResponse(ClientInformationRecordResponseDto, {
        description: 'List of client records with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async findAll(
        @Query() paginationQuery: ClientInformationRecordsQueryDto,
        @GetCurrentUser() user: UserBasicInfo,
    ): Promise<PaginatedResult<ClientInformationRecordResponseDto>> {
        const result = await this.clientInformationRecordService.findAll(
            paginationQuery.page,
            paginationQuery.limit,
            paginationQuery.documentNumber,
            paginationQuery.withDeleted,
            user.id,
            user.role,
        );
        return {
            ...result,
            items: result.items.map((clientRecord) =>
                plainToInstance(ClientInformationRecordListResponseDto, clientRecord, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get('access-control')
    @RequireOperation('read', 'clients')
    @ApiOperation({ summary: 'Get all user-client access permissions' })
    @ApiResponse({
        status: 200,
        description: 'Access control list retrieved successfully',
        schema: {
            type: 'object',
            properties: {
                data: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            userId: { type: 'string' },
                            clientId: { type: 'string' },
                            userName: { type: 'string' },
                            userEmail: { type: 'string' },
                            userRole: { type: 'string' },
                            clientName: { type: 'string' },
                            clientDocumentNumber: { type: 'string' },
                            grantedAt: { type: 'string' },
                        },
                    },
                },
                meta: {
                    type: 'object',
                    properties: {
                        requestId: { type: 'string' },
                        processingTime: { type: 'number' },
                    },
                },
            },
        },
    })
    async getAccessControlList(@GetCurrentUser() currentUser: UserBasicInfo): Promise<any[]> {
        const accessList = await this.clientInformationRecordService.getAccessControlList(currentUser.id, currentUser.role);
        return accessList;
    }

    @Get('by-product/:productId')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get client records associated with a product' })
    @ApiParam({ name: 'productId', description: 'Product ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'List of associated client records.' })
    async getClientRecordsByProductId(
        @Param('productId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        productId: string,
    ): Promise<ClientInformationRecordResponseDto[]> {
        const rows = await this.clientInformationRecordService.getClientRecordsByProductId(productId);
        return rows.map((clientRecord) =>
            plainToInstance(ClientInformationRecordResponseDto, clientRecord, { excludeExtraneousValues: true }),
        );
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a client record by ID with optional related data' })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiQuery({
        name: 'include',
        description: 'Comma-separated list of related data to include (products, organizations)',
        required: false,
        example: 'products,organizations',
    })
    @ApiResponse({ status: 200, description: 'Client record details with optional related data.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @GetCurrentUser() user: UserBasicInfo,
    ): Promise<any> {
        // Check if user has access to this client
        try {
            const hasAccess: boolean = await this.clientInformationRecordService.hasUserAccess(user.id, id, user.role);
            if (!hasAccess) {
                throw new NotFoundException('Client record not found or access denied');
            }
        } catch {
            throw new NotFoundException('Client record not found or access denied');
        }

        const clientRecord = await this.clientInformationRecordService.findOne(id);
        return plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a client record' })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateClientInformationRecordRequestDto })
    @ApiResourceResponse(ClientInformationRecordResponseDto, {
        description: 'Client record updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateClientInformationRecordRequestDto,
        @GetCurrentUser() user: UserBasicInfo,
    ): Promise<ClientInformationRecordResponseDto> {
        const updateData: Record<string, any> = { ...updateDto };
        if (updateDto.asOfDate) {
            updateData.asOfDate = new Date(updateDto.asOfDate);
        }

        // Extract version upgrade information if provided
        const versionUpgrade = updateData.versionUpgrade;
        delete updateData.versionUpgrade;

        const clientRecord = await this.clientInformationRecordService.update(id, updateData, user.id, versionUpgrade);
        return plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id/bulk-update')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Bulk update a client record with all sections',
        description: 'Update a client information record with all sections (basic info, organizations, products, contacts, process configs) in a single atomic transaction.'
    })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({
        description: 'Bulk update data containing all sections to update',
        schema: {
            type: 'object',
            properties: {
                basicInformation: { type: 'object' },
                organizations: {
                    type: 'object',
                    properties: {
                        associate: { type: 'array', items: { type: 'string' } },
                        create: { type: 'array' },
                        update: { type: 'array' },
                        disassociate: { type: 'array', items: { type: 'string' } },
                    }
                },
                products: {
                    type: 'object',
                    properties: {
                        associate: { type: 'array', items: { type: 'string' } },
                        create: { type: 'array' },
                        update: { type: 'array' },
                        disassociate: { type: 'array', items: { type: 'string' } },
                    }
                },
                contacts: {
                    type: 'object',
                    properties: {
                        create: { type: 'array' },
                        associate: { type: 'array' },
                        update: { type: 'array' },
                        delete: { type: 'array', items: { type: 'string' } },
                    }
                },
                versionUpgrade: {
                    type: 'object',
                    properties: {
                        upgradeMajor: { type: 'boolean' },
                        targetVersion: { type: 'object' },
                    }
                },
            }
        }
    })
    @ApiResourceResponse(ClientInformationRecordResponseDto, {
        description: 'Client record bulk updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    @ApiResponse({ status: 409, description: 'Conflict (e.g., duplicate document number).' })
    async bulkUpdate(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() bulkUpdateDto: any,
        @GetCurrentUser() user: UserBasicInfo,
    ): Promise<ClientInformationRecordResponseDto> {
        const clientRecord = await this.clientInformationRecordService.bulkUpdate(id, bulkUpdateDto, user.id);
        return plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a client record' })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Client record deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async remove(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<void> {
        await this.clientInformationRecordService.remove(id);
    }

    @Get(':id/products')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all products associated with a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'List of associated products.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async getProducts(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ): Promise<any[]> {
        return await this.clientInformationRecordService.getProducts(id);
    }

    @Put(':id/products/:productId')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Associate a product with a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'productId', description: 'Product ID to associate', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 201, description: 'Product associated successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record or product not found.' })
    async addProduct(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('productId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        productId: string,
    ): Promise<void> {
        await this.clientInformationRecordService.addProduct(id, productId);
    }

    @Delete(':id/products/:productId')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove a product association from a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'productId', description: 'Product ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 204, description: 'Product association removed successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record or product not found.' })
    async removeProduct(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('productId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        productId: string,
    ): Promise<void> {
        await this.clientInformationRecordService.removeProduct(id, productId);
    }

    @Get(':id/organizations')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all organizations associated with a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'List of associated organizations.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async getOrganizations(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ): Promise<any[]> {
        return await this.clientInformationRecordService.getOrganizations(id);
    }

    @Put(':id/organizations/:organizationId')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Associate an organization with a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'organizationId', description: 'Organization ID to associate', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 201, description: 'Organization associated successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record or organization not found.' })
    async addOrganization(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('organizationId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        organizationId: string,
    ): Promise<void> {
        await this.clientInformationRecordService.addOrganization(id, organizationId);
    }

    @Delete(':id/organizations/:organizationId')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove an organization association from a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'organizationId', description: 'Organization ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 204, description: 'Organization association removed successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record or organization not found.' })
    async removeOrganization(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
        @Param('organizationId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        organizationId: string,
    ): Promise<void> {
        await this.clientInformationRecordService.removeOrganization(id, organizationId);
    }

    @Get(':id/contacts')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all contacts associated with a client record' })
    @ApiParam({ name: 'id', description: 'Client Record ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'List of associated contacts.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async getContacts(
        @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST })) id: string,
    ): Promise<any[]> {
        const contacts = await this.clientInformationRecordService.getContacts(id);
        return contacts;
    }

    @Get('statistics/overview')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get overall client statistics for dashboard' })
    @ApiResponse({ status: 200, description: 'Overall client statistics.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async getStatistics(): Promise<any> {
        return await this.clientInformationRecordService.getStatistics();
    }

    @Post('upload-pdf')
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('pdfFile'))
    @ApiOperation({ summary: 'Upload PDF for AI processing and extraction' })
    @ApiBody({
        description: 'PDF file upload with optional clientRecordId. Use multipart/form-data with fields: pdfFile (file) and optional clientRecordId (string UUID). If clientRecordId is not provided, a new one will be generated and the client record will be created from the extracted PDF data.',
        schema: {
            type: 'object',
            properties: {
                pdfFile: {
                    type: 'string',
                    format: 'binary',
                    description: 'The PDF file to upload',
                },
                clientRecordId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'Optional. Client Information Record ID to associate this document with. If not provided, a new UUID will be generated and the client record will be created from the extracted data.',
                },
            },
            required: ['pdfFile'],
        },
    })
    @ApiResponse({
        status: 200,
        description: 'File uploaded successfully and sent to ML pipeline for processing',
        schema: {
            type: 'object',
            properties: {
                documentId: { type: 'string', format: 'uuid' },
                clientRecordId: { type: 'string', format: 'uuid', description: 'The client record ID (provided or generated)' },
                documentType: { type: 'string', example: 'ClientInformationRecord' },
                status: { type: 'string', example: 'processing' },
                mlJobId: { type: 'string' },
                message: { type: 'string' },
            },
        },
    })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid file or validation failed)' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async uploadPdf(
        @UploadedFile() file: Express.Multer.File,
        @Body() body: {
            clientRecordId?: string;
            targetVersionMajor?: string;
            targetVersionMinor?: string;
            upgradeMajor?: string;
            isCreateNew?: string;
            comment?: string;
        },
        @GetCurrentUser() user: UserBasicInfo,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        if (file.mimetype !== 'application/pdf') {
            throw new BadRequestException('Only PDF files are allowed');
        }

        validateFileContent(file);

        // Parse version parameters
        const versionConfig = {
            targetVersionMajor: body?.targetVersionMajor ? parseInt(body.targetVersionMajor, 10) : undefined,
            targetVersionMinor: body?.targetVersionMinor ? parseInt(body.targetVersionMinor, 10) : undefined,
            upgradeMajor: body?.upgradeMajor === 'true',
            isCreateNew: body?.isCreateNew === 'true',
            comment: body?.comment,
        };

        // clientRecordId is optional - if not provided, a new one will be generated
        // and the client record will be created from the extracted PDF data
        return await this.clientInformationRecordService.processAndStoreDocument(
            body?.clientRecordId,
            file,
            user.id,
            versionConfig,
        );
    }

    @Public()
    @Post('documents/:documentId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for CIR document processing' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Callback processed successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    async handleMLCallback(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
        @Body() payload: any,
    ): Promise<any> {
        return await this.clientInformationRecordService.handleMLCallback(documentId, payload);
    }

    @Get('documents/in-process')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all CIR documents currently being processed by ML pipeline' })
    @ApiResponse({
        status: 200,
        description: 'List of documents being processed',
        type: [InProcessDocumentDto],
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getInProcessDocuments(@GetCurrentUser('id') userId: string): Promise<InProcessDocumentDto[]> {
        return await this.mlJobStatusService.syncAllInProcessDocuments('CIR');
    }

    @Post('documents/:documentId/sync-status')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually sync ML job status for a CIR document' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Document status synced successfully',
        type: DocumentStatusDto,
    })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 404, description: 'Document not found' })
    async syncDocumentStatus(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
    ): Promise<DocumentStatusDto> {
        await this.mlJobStatusService.syncJobStatus(documentId, 'CIR');

        // Fetch updated document to return status
        const doc = await this.clientInformationRecordService.getDocumentById(documentId);

        if (!doc) {
            throw new NotFoundException('Document not found');
        }

        return {
            documentId: doc.id,
            mlJobStatus: doc.mlJobStatus!,
            confidence: doc.confidence ? doc.confidence * 100 : undefined,
            mlValidationStatus: doc.mlValidationStatus || undefined,
            parseStatus: doc.parseStatus || 'Pending',
            mlErrorMessage: doc.mlErrorMessage || undefined,
        };
    }

    @Post(':id/grant-access')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Grant user access to a client record' })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                userId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'User ID to grant access to',
                },
            },
            required: ['userId'],
        },
    })
    @ApiResponse({ status: 200, description: 'Access granted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record or user not found.' })
    async grantAccess(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientId: string,
        @Body() body: { userId: string },
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        if (currentUser.role !== UserRole.SYSTEM_ADMIN) {
            throw new ForbiddenException('Only System Administrators can grant client access');
        }
        if (body.userId === currentUser.id) {
            throw new BadRequestException('You cannot grant client access to yourself');
        }
        try {
            await this.clientInformationRecordService.grantUserAccess(body.userId, clientId);
            return { message: 'Access granted successfully' };
        } catch (error) {
            if (error instanceof NotFoundException) {
                throw error;
            }
            throw new NotFoundException('Client record or user not found');
        }
    }

    @Delete(':id/revoke-access')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Revoke user access from a client record' })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                userId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'User ID to revoke access from',
                },
            },
            required: ['userId'],
        },
    })
    @ApiResponse({ status: 200, description: 'Access revoked successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client record not found.' })
    async revokeAccess(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientId: string,
        @Body() body: { userId: string },
        @GetCurrentUser() currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        if (currentUser.role !== UserRole.SYSTEM_ADMIN) {
            throw new ForbiddenException('Only System Administrators can revoke client access');
        }
        try {
            await this.clientInformationRecordService.revokeUserAccess(body.userId, clientId);
            return { message: 'Access revoked successfully' };
        } catch (error) {
            if (error instanceof NotFoundException) {
                throw error;
            }
            throw new NotFoundException('Client record not found');
        }
    }

    // ============================================
    // VERSIONING ENDPOINTS
    // ============================================

    @Get('check-document-number/:documentNumber')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Check if document number exists and get latest version info' })
    @ApiParam({ name: 'documentNumber', description: 'Document number to check', example: 'QR-043-5' })
    @ApiResponse({
        status: 200,
        description: 'Document number check result',
        schema: {
            type: 'object',
            properties: {
                exists: { type: 'boolean' },
                latestVersion: {
                    type: 'object',
                    properties: {
                        versionMajor: { type: 'number' },
                        versionMinor: { type: 'number' },
                        versionString: { type: 'string' },
                    },
                },
                clientRecordId: { type: 'string', format: 'uuid' },
            },
        },
    })
    async checkDocumentNumber(@Param('documentNumber') documentNumber: string): Promise<any> {
        return await this.cirVersioningService.checkDocumentNumberExists(documentNumber);
    }

    @Get(':id/versions')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get version history for a client record' })
    @ApiParam({ name: 'id', description: 'Client record ID' })
    @ApiResponse({
        status: 200,
        description: 'Version history retrieved successfully',
        schema: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    versionMajor: { type: 'number' },
                    versionMinor: { type: 'number' },
                    versionString: { type: 'string' },
                    versionCreatedAt: { type: 'string', format: 'date-time' },
                    versionCreatedBy: { type: 'string', format: 'uuid' },
                    creatorEmail: { type: 'string' },
                },
            },
        },
    })
    async getVersionHistory(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<any[]> {
        const record = await this.clientInformationRecordService.findOne(id);
        if (!record) {
            throw new NotFoundException('Client record not found');
        }
        return await this.cirVersioningService.getVersionHistory(record.id);
    }

    @Get(':id/versions/:versionMajor/:versionMinor/changes')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get changes for a specific version' })
    @ApiParam({ name: 'id', description: 'Client record ID' })
    @ApiParam({ name: 'versionMajor', description: 'Major version number' })
    @ApiParam({ name: 'versionMinor', description: 'Minor version number' })
    @ApiResponse({
        status: 200,
        description: 'Version changes retrieved successfully',
        schema: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    changeType: { type: 'string' },
                    fieldName: { type: 'string' },
                    fieldLabel: { type: 'string' },
                    oldValue: { type: 'string' },
                    newValue: { type: 'string' },
                    changeCategory: { type: 'string' },
                    createdAt: { type: 'string', format: 'date-time' },
                },
            },
        },
    })
    async getVersionChanges(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Param('versionMajor') versionMajor: string,
        @Param('versionMinor') versionMinor: string,
    ): Promise<any[]> {
        const major = parseInt(versionMajor, 10);
        const minor = parseInt(versionMinor, 10);

        if (isNaN(major) || isNaN(minor)) {
            throw new BadRequestException('Invalid version numbers');
        }

        return await this.cirVersioningService.getVersionChanges(id, major, minor);
    }

    @Get('document/:documentNumber/changes')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all changes grouped by version for a document number' })
    @ApiParam({ name: 'documentNumber', description: 'Document number', example: 'QR-043-5' })
    @ApiResponse({
        status: 200,
        description: 'All changes grouped by version',
        schema: {
            type: 'object',
            additionalProperties: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        changeType: { type: 'string' },
                        fieldName: { type: 'string' },
                        fieldLabel: { type: 'string' },
                        oldValue: { type: 'string' },
                        newValue: { type: 'string' },
                        changeCategory: { type: 'string' },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
            },
        },
    })
    async getChangesByDocumentNumber(@Param('documentNumber') documentNumber: string): Promise<any> {
        return await this.cirVersioningService.getChangesByDocumentNumber(documentNumber);
    }
}
