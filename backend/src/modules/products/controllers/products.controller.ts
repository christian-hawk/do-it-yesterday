import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Body,
    Param,
    Query,
    ParseUUIDPipe,
    UseGuards,
    UseInterceptors,
    UploadedFile,
    HttpCode,
    HttpStatus,
    BadRequestException,
    NotFoundException,
    Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { validateFileContent } from '@qc/modules/common/utils/file-validation.util';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard, Public, GetCurrentUser } from '@qc/modules/auth';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { InProcessDocumentDto, DocumentStatusDto } from '@qc/modules/common';
import { MLJobStatusService } from '@qc/modules/ml-job-status';
import { UserBasicInfo } from '@qc/modules/users/interfaces';
import {
    PaginationQueryDto,
    CreateProductRequestDto,
    UpdateProductRequestDto,
    ProductResponseDto,
    ProductOrganizationRoleResponseDto,
    CreateProductOrganizationRoleRequestDto,
    UpdateProductOrganizationRoleRequestDto,
    CreateApprovedCarrierRequestDto,
    UpdateApprovedCarrierRequestDto
} from '@qc/shared/dto/backend';
import { ProductService } from '../services/products.service';
import { ProductOrganizationRoleService } from '../services/product-organization-role.service';
import { ProductTestingRequirementsService } from '../services/product-testing-requirements.service';
import { ProductSampleRequirementsService } from '../services/product-sample-requirements.service';
import { ProductPreservativesService } from '../services/product-preservatives.service';
import { ProductProcessValidationsService } from '../services/product-process-validations.service';
import { SpecificationsService } from '../services/specifications.service';
import { PackagingComponentsService } from '../services/packaging-components.service';
import { BatchRecordsService } from '../services/batch-records.service';
import { ChangeControlFormsService } from '../services/change-control-forms.service';
import { DeviationsService } from '../services/deviations.service';
import { ProductVersioningService } from '../services/product-versioning.service';
import {
    ProductTestingRequirementsEntity,
    ProductSampleRequirementsEntity,
    ProductPreservativeEntity,
    ProductProcessValidationEntity,
    SpecificationsEntity,
    PackagingComponentsEntity,
    BatchRecordsEntity,
    ChangeControlFormsEntity,
    DeviationsEntity,
} from '../entities';
import { OrganizationType } from '@qc/shared/enums';
import { OrganizationService } from '@qc/modules/organizations/services/organizations.service';
import { Request } from 'express';

@ApiTags('Products')
@Controller('products')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ProductController {
    constructor(
        private readonly productService: ProductService,
        private readonly productOrganizationRoleService: ProductOrganizationRoleService,
        private readonly productTestingRequirementsService: ProductTestingRequirementsService,
        private readonly productSampleRequirementsService: ProductSampleRequirementsService,
        private readonly productPreservativesService: ProductPreservativesService,
        private readonly productProcessValidationsService: ProductProcessValidationsService,
        private readonly specificationsService: SpecificationsService,
        private readonly packagingComponentsService: PackagingComponentsService,
        private readonly batchRecordsService: BatchRecordsService,
        private readonly changeControlFormsService: ChangeControlFormsService,
        private readonly deviationsService: DeviationsService,
        private readonly mlJobStatusService: MLJobStatusService,
        private readonly organizationService: OrganizationService,
        private readonly productVersioningService: ProductVersioningService,
    ) { }

    private parseDate(dateString?: string): Date | null {
        if (!dateString) {
            return null;
        }

        const date = new Date(dateString);
        return isNaN(date.getTime()) ? null : date;
    }

    @Post()
    @ApiOperation({ summary: 'Create a new product' })
    @ApiBody({ type: CreateProductRequestDto })
    @ApiResourceResponse(ProductResponseDto, { status: 201, description: 'Product created successfully' })
    @ApiResponse({ status: 409, description: 'Product name already exists' })
    async create(
        @Body() createProductDto: CreateProductRequestDto,
        @Req() req: Request,
    ): Promise<ProductResponseDto> {
        const user = (req as any)?.user;
        createProductDto.lastUpdatedBy = user?.email || createProductDto.lastUpdatedBy;

        const product = await this.productService.create({
            ...createProductDto,
            uicExpiry: this.parseDate(createProductDto.uicExpiry),
        } as any);
        return plainToInstance(ProductResponseDto, product);
    }

    @Post('upload-pdf')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('pdfFile'))
    @ApiOperation({ summary: 'Upload PDF or Excel for AI processing and extraction' })
    @ApiBody({
        description: 'PDF or Excel file upload for Master Product Database processing. Use multipart/form-data with field: pdfFile (file).',
        schema: {
            type: 'object',
            properties: {
                pdfFile: {
                    type: 'string',
                    format: 'binary',
                    description: 'The PDF or Excel file to upload',
                },
                clientRecordId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'Optional. Client Information Record ID to associate products with',
                },
                targetVersionMajor: {
                    type: 'string',
                    description: 'Optional. Target major version number',
                },
                targetVersionMinor: {
                    type: 'string',
                    description: 'Optional. Target minor version number',
                },
                upgradeMajor: {
                    type: 'string',
                    description: 'Optional. Whether to upgrade to major version (true/false)',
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
                documentType: { type: 'string', example: 'MasterProductDatabase' },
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

        // Accept both PDF and Excel files for MPD
        const allowedMimeTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            throw new BadRequestException('Only PDF and Excel files are allowed');
        }

        validateFileContent(file);

        // Parse version parameters
        const versionConfig = {
            clientRecordId: body?.clientRecordId,
            targetVersionMajor: body?.targetVersionMajor ? Number.parseInt(body.targetVersionMajor, 10) : undefined,
            targetVersionMinor: body?.targetVersionMinor ? Number.parseInt(body.targetVersionMinor, 10) : undefined,
            upgradeMajor: body?.upgradeMajor === 'true',
            isCreateNew: body?.isCreateNew === 'true',
            comment: body?.comment,
        };

        return await this.productService.processAndStoreDocument(file, user.id, versionConfig);
    }

    @Public()
    @Post('documents/:documentId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for MPD document processing' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Callback processed successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    async handleMLCallback(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
        @Body() payload: any,
    ): Promise<any> {
        return await this.productService.handleMLCallback(documentId, payload);
    }

    @Get('documents/all')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all MPD documents with their processing status' })
    @ApiResponse({
        status: 200,
        description: 'List of all MPD documents',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getAllDocuments(): Promise<any[]> {
        return await this.productService.getAllDocuments();
    }

    @Get('documents/in-process')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all MPD documents currently being processed by ML pipeline' })
    @ApiResponse({
        status: 200,
        description: 'List of documents being processed',
        type: [InProcessDocumentDto],
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getInProcessDocuments(@GetCurrentUser('id') userId: string): Promise<InProcessDocumentDto[]> {
        return await this.mlJobStatusService.syncAllInProcessDocuments('MPD');
    }

    @Post('documents/:documentId/sync-status')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually sync ML job status for an MPD document' })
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
        await this.mlJobStatusService.syncJobStatus(documentId, 'MPD');

        // Fetch updated document to return status
        const doc = await this.productService.getDocumentById(documentId);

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

    @Post('documents/:documentId/cancel')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Cancel ML processing job for an MPD document' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'ML processing job cancelled successfully',
        schema: {
            type: 'object',
            properties: {
                message: { type: 'string' },
                documentId: { type: 'string', format: 'uuid' },
                mlJobStatus: { type: 'string' },
            },
        },
    })
    @ApiResponse({ status: 400, description: 'Bad Request - Document not in cancellable state' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 404, description: 'Document not found' })
    async cancelMLJob(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
    ): Promise<any> {
        return await this.productService.cancelMLJob(documentId);
    }

    @Post('finished-product-specifications/upload')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Upload Finished Product Specification document (PDF) for AI processing and extraction' })
    @ApiBody({
        description:
            'Finished Product Specification document upload. Use multipart/form-data with fields: file (file) and productId (string UUID).',
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'The PDF file to upload',
                },
                productId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'Product ID to associate this document with.',
                },
            },
            required: ['file', 'productId'],
        },
    })
    @ApiResponse({ status: 200, description: 'File uploaded successfully and sent to ML pipeline for processing' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid file or validation failed)' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async uploadFinishedProductSpecifications(
        @UploadedFile() file: Express.Multer.File,
        @Body() body: { productId: string; upgradeMajor?: string | boolean; comment?: string },
        @GetCurrentUser('id') userId: string,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        if (!body?.productId) {
            throw new BadRequestException('productId is required');
        }

        const allowedMimeTypes = ['application/pdf'];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            throw new BadRequestException('Only PDF files are allowed');
        }

        validateFileContent(file);

        return await this.productService.processAndStoreFinishedProductSpecificationDocument(
            body.productId,
            userId,
            file,
            body.upgradeMajor,
            body.comment,
        );
    }

    @Public()
    @Post('finished-product-specifications/documents/:documentId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for Finished Product Specification document processing' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Callback processed successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    async handleFinishedProductSpecificationsMLCallback(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
        @Body() payload: any,
    ): Promise<any> {
        return await this.productService.handleFinishedProductSpecificationMLCallback(documentId, payload);
    }

    @Get('finished-product-specifications/documents/in-process')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all Finished Product Specification documents currently being processed by ML pipeline' })
    @ApiResponse({
        status: 200,
        description: 'List of documents being processed',
        type: [InProcessDocumentDto],
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getFinishedProductSpecificationsInProcessDocuments(): Promise<InProcessDocumentDto[]> {
        return await this.mlJobStatusService.getInProcessDocuments('FINISHED_PRODUCT_SPECIFICATION');
    }

    @Get(':productId/finished-product-specification-document')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get the latest Finished Product Specification document for a product' })
    @ApiParam({ name: 'productId', description: 'Product ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Latest FPS document metadata' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 404, description: 'Product or document not found' })
    async getLatestFPSDocumentForProduct(
        @Param('productId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        productId: string,
    ): Promise<any> {
        const product = await this.productService.findOne(productId);
        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const document = await this.productService.getLatestFinishedProductSpecificationByProductId(productId);
        return document;
    }

    @Post('finished-product-specifications/documents/:documentId/sync-status')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually sync ML job status for a Finished Product Specification document' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Document status synced successfully',
        type: DocumentStatusDto,
    })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 404, description: 'Document not found' })
    async syncFinishedProductSpecificationsDocumentStatus(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
    ): Promise<DocumentStatusDto> {
        await this.mlJobStatusService.syncJobStatus(documentId, 'FINISHED_PRODUCT_SPECIFICATION');

        const doc = await this.productService.getFinishedProductSpecificationDocumentById(documentId);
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

    @Post('sample-request-summary/upload')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Upload Sample Request Summary document (PDF) for AI processing and extraction' })
    @ApiBody({
        description:
            'Sample Request Summary document upload. Use multipart/form-data with fields: file (file), clientRecordId (string UUID), and version info.',
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'The PDF file to upload',
                },
                clientRecordId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'Client Record ID to process products for.',
                },
                targetVersionMajor: {
                    type: 'number',
                    description: 'Target major version number',
                },
                targetVersionMinor: {
                    type: 'number',
                    description: 'Target minor version number',
                },
                upgradeMajor: {
                    type: 'boolean',
                    description: 'Whether to upgrade major version',
                },
                comment: {
                    type: 'string',
                    description: 'Optional comment for version change',
                },
            },
            required: ['file', 'clientRecordId', 'targetVersionMajor', 'targetVersionMinor'],
        },
    })
    @ApiResponse({ status: 200, description: 'File uploaded successfully and sent to ML pipeline for processing' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid file or validation failed)' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async uploadSampleRequestSummary(
        @UploadedFile() file: Express.Multer.File,
        @Body()
        body: {
            clientRecordId: string;
            targetVersionMajor?: string;
            targetVersionMinor?: string;
            upgradeMajor?: string | boolean;
            comment?: string;
        },
        @GetCurrentUser('id') userId: string,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        if (!body?.clientRecordId) {
            throw new BadRequestException('clientRecordId is required');
        }

        const allowedMimeTypes = ['application/pdf'];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            throw new BadRequestException('Only PDF files are allowed');
        }

        validateFileContent(file);

        const versionConfig = {
            targetVersionMajor: body.targetVersionMajor ? parseInt(body.targetVersionMajor) : undefined,
            targetVersionMinor: body.targetVersionMinor ? parseInt(body.targetVersionMinor) : undefined,
            upgradeMajor: body.upgradeMajor === 'true' || body.upgradeMajor === true,
            comment: body.comment,
        };

        return await this.productService.processSampleRequestSummaryDocument(file, userId, body.clientRecordId, versionConfig);
    }

    @Public()
    @Post('sample-request-summary/documents/:documentId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for Sample Request Summary document processing' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Callback processed successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    async handleSampleRequestSummaryMLCallback(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
        @Body() payload: any,
    ): Promise<any> {
        return await this.productService.handleSampleRequestSummaryMLCallback(documentId, payload);
    }

    @Get('sample-request-summary/documents/in-process')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all Sample Request Summary documents currently being processed by ML pipeline' })
    @ApiResponse({
        status: 200,
        description: 'List of documents being processed',
        type: [InProcessDocumentDto],
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getSampleRequestSummaryInProcessDocuments(): Promise<InProcessDocumentDto[]> {
        return await this.mlJobStatusService.getInProcessDocuments('SAMPLE_REQUEST_SUMMARY');
    }

    @Post('approved-carriers/upload')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Upload Approved Carrier document (PDF/DOCX) for AI processing and extraction' })
    @ApiBody({
        description:
            'Approved Carrier document upload. Use multipart/form-data with fields: file (file) and clientRecordId (string UUID).',
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'The PDF/DOC/DOCX file to upload',
                },
                clientRecordId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'Client Information Record ID to associate this document with.',
                },
            },
            required: ['file', 'clientRecordId'],
        },
    })
    @ApiResponse({ status: 200, description: 'File uploaded successfully and sent to ML pipeline for processing' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid file or validation failed)' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async uploadApprovedCarrier(
        @UploadedFile() file: Express.Multer.File,
        @Body() body: { clientRecordId: string; upgradeMajor?: string | boolean; comment?: string },
        @GetCurrentUser('id') userId: string,
    ): Promise<any> {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        if (!body?.clientRecordId) {
            throw new BadRequestException('clientRecordId is required');
        }

        const allowedMimeTypes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
        ];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            throw new BadRequestException('Only PDF and Word documents (.pdf, .docx, .doc) are allowed');
        }

        validateFileContent(file);

        return await this.productService.processAndStoreApprovedCarrierDocument(
            body.clientRecordId,
            userId,
            file,
            body.upgradeMajor,
            body.comment,
        );
    }

    @Public()
    @Post('approved-carriers/documents/:documentId/ml-callback')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'ML pipeline callback endpoint for Approved Carrier document processing' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Callback processed successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    async handleApprovedCarrierMLCallback(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
        @Body() payload: any,
    ): Promise<any> {
        return await this.productService.handleApprovedCarrierMLCallback(documentId, payload);
    }

    @Get('approved-carriers/documents/in-process')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all Approved Carrier documents currently being processed by ML pipeline' })
    @ApiResponse({
        status: 200,
        description: 'List of documents being processed',
        type: [InProcessDocumentDto],
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getApprovedCarrierInProcessDocuments(): Promise<InProcessDocumentDto[]> {
        return await this.mlJobStatusService.getInProcessDocuments('APPROVED_CARRIER');
    }

    @Post('approved-carriers/documents/:documentId/sync-status')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Manually sync ML job status for an Approved Carrier document' })
    @ApiParam({ name: 'documentId', description: 'Document ID', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Document status synced successfully',
        type: DocumentStatusDto,
    })
    @ApiResponse({ status: 400, description: 'Bad Request' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 404, description: 'Document not found' })
    async syncApprovedCarrierDocumentStatus(
        @Param('documentId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: HttpStatus.BAD_REQUEST }))
        documentId: string,
    ): Promise<DocumentStatusDto> {
        await this.mlJobStatusService.syncJobStatus(documentId, 'APPROVED_CARRIER');

        const doc = await this.productService.getApprovedCarrierDocumentById(documentId);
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

    @Get()
    @ApiOperation({ summary: 'Get all products with pagination' })
    @ApiPaginatedResponse(ProductResponseDto, { description: 'Products retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto, @GetCurrentUser() user: UserBasicInfo) {
        const products = await this.productService.findAll(query, user.id, user.role);
        return {
            ...products,
            items: plainToInstance(ProductResponseDto, products.items),
        };
    }

    @Post('organization-roles/batch')
    @ApiOperation({ summary: 'Get organization roles for multiple products' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                productIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
            },
            required: ['productIds'],
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Organization roles retrieved successfully',
        type: [ProductOrganizationRoleResponseDto],
    })
    async getOrganizationRolesBatch(
        @Body() body: { productIds: string[] },
    ): Promise<ProductOrganizationRoleResponseDto[]> {
        if (!Array.isArray(body?.productIds) || body.productIds.length === 0) {
            throw new BadRequestException('productIds must be a non-empty array');
        }

        const roles = await this.productOrganizationRoleService.findByProductIds(body.productIds);
        return plainToInstance(ProductOrganizationRoleResponseDto, roles);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a product by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto, { description: 'Product retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductResponseDto> {
        const product = await this.productService.findOne(id);
        return plainToInstance(ProductResponseDto, product);
    }

    @Get(':id/with-mah')
    @ApiOperation({ summary: 'Get a product by ID with MAH organization details' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto)
    async findOneWithMah(@Param('id', ParseUUIDPipe) id: string) {
        const product = await this.productService.findOneWithMah(id);
        return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    }

    @Get(':id/organization-roles')
    @ApiOperation({ summary: 'Get organization roles for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Organization roles retrieved successfully',
        type: [ProductOrganizationRoleResponseDto],
    })
    async getOrganizationRoles(@Param('id', ParseUUIDPipe) id: string): Promise<ProductOrganizationRoleResponseDto[]> {
        // Verify product exists first
        await this.productService.findOne(id);

        const roles = await this.productOrganizationRoleService.findByProductId(id);
        return plainToInstance(
            ProductOrganizationRoleResponseDto,
            roles.map((role: any) => ({
                ...role,
                organizationName: role?.organization?.organizationName,
            })),
        );
    }

    @Post(':id/organization-roles')
    @ApiOperation({ summary: 'Add organization role to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                organizationId: { type: 'string', format: 'uuid' },
                roleType: { enum: Object.values(OrganizationType) },
                isPrimaryForRole: { type: 'boolean' },
                notes: { type: 'string' },
            },
            required: ['organizationId', 'roleType'],
        },
    })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto, { status: 201 })
    async addOrganizationRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: CreateProductOrganizationRoleRequestDto,
    ): Promise<ProductOrganizationRoleResponseDto> {
        const role = await this.productOrganizationRoleService.create({
            productId: id,
            organizationId: body.organizationId,
            roleType: body.roleType,
            isPrimaryForRole: body.isPrimaryForRole || false,
            notes: body.notes,
        });
        return plainToInstance(ProductOrganizationRoleResponseDto, {
            ...(role as any),
            organizationName: (role as any)?.organization?.organizationName,
        });
    }

    @Patch(':id/organization-roles/:roleId')
    @ApiOperation({ summary: 'Update organization role for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'roleId', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                roleType: { enum: Object.values(OrganizationType) },
                isPrimaryForRole: { type: 'boolean' },
                notes: { type: 'string' },
            },
        },
    })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto)
    async updateOrganizationRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('roleId', ParseUUIDPipe) roleId: string,
        @Body() body: UpdateProductOrganizationRoleRequestDto,
    ): Promise<ProductOrganizationRoleResponseDto> {
        const role = await this.productOrganizationRoleService.update(roleId, body);
        return plainToInstance(ProductOrganizationRoleResponseDto, {
            ...(role as any),
            organizationName: (role as any)?.organization?.organizationName,
        });
    }

    @Delete(':id/organization-roles/:roleId')
    @ApiOperation({ summary: 'Remove organization role from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'roleId', type: 'string', format: 'uuid' })
    async removeOrganizationRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('roleId', ParseUUIDPipe) roleId: string,
    ): Promise<void> {
        await this.productOrganizationRoleService.remove(roleId);
    }

    @Get(':id/testing-requirements')
    @ApiOperation({ summary: 'Get testing requirements for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Testing requirements retrieved successfully',
        type: [ProductTestingRequirementsEntity],
    })
    async getTestingRequirements(@Param('id', ParseUUIDPipe) id: string): Promise<ProductTestingRequirementsEntity[]> {
        // Verify product exists first
        await this.productService.findOne(id);

        const requirements = await this.productTestingRequirementsService.findByProductId(id);
        return plainToInstance(ProductTestingRequirementsEntity, requirements);
    }

    @Get(':id/approved-carriers')
    @ApiOperation({ summary: 'Get approved carriers for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Approved carriers retrieved successfully',
        schema: {
            type: 'object',
            properties: {
                data: { type: 'array', items: { type: 'object' } },
            },
        },
    })
    async getApprovedCarriers(@Param('id', ParseUUIDPipe) id: string): Promise<{ data: any[] }> {
        const rows = await this.productService.getApprovedCarriers(id);
        return { data: rows };
    }

    @Post(':id/approved-carriers')
    @ApiOperation({ summary: 'Create approved carrier for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: CreateApprovedCarrierRequestDto })
    @ApiResponse({
        status: 201,
        description: 'Approved carrier created successfully',
        schema: {
            type: 'object',
            properties: {
                data: { type: 'object' },
            },
        },
    })
    @HttpCode(HttpStatus.CREATED)
    async createApprovedCarrier(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: CreateApprovedCarrierRequestDto,
    ): Promise<{ data: any }> {
        const created = await this.productService.createApprovedCarrier(id, body);
        return { data: created };
    }

    @Patch(':id/approved-carriers/:carrierId')
    @ApiOperation({ summary: 'Update approved carrier for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'carrierId', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateApprovedCarrierRequestDto })
    @ApiResponse({
        status: 200,
        description: 'Approved carrier updated successfully',
        schema: {
            type: 'object',
            properties: {
                data: { type: 'object' },
            },
        },
    })
    async updateApprovedCarrier(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('carrierId', ParseUUIDPipe) carrierId: string,
        @Body() body: UpdateApprovedCarrierRequestDto,
    ): Promise<{ data: any }> {
        const updated = await this.productService.updateApprovedCarrier(id, carrierId, body);
        return { data: updated };
    }

    @Delete(':id/approved-carriers/:carrierId')
    @ApiOperation({ summary: 'Delete approved carrier for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'carrierId', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 204, description: 'Approved carrier deleted successfully' })
    @HttpCode(HttpStatus.NO_CONTENT)
    async deleteApprovedCarrier(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('carrierId', ParseUUIDPipe) carrierId: string,
    ): Promise<void> {
        await this.productService.deleteApprovedCarrier(id, carrierId);
    }

    @Get(':id/testing-requirements/pending')
    @ApiOperation({ summary: 'Get pending testing requirements for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Pending testing requirements retrieved successfully',
        type: [ProductTestingRequirementsEntity],
    })
    async getPendingTestingRequirements(@Param('id', ParseUUIDPipe) id: string): Promise<ProductTestingRequirementsEntity[]> {
        await this.productService.findOne(id);
        const requirements = await this.productTestingRequirementsService.findByProductIdAndStatus(id, 'Pending');
        return plainToInstance(ProductTestingRequirementsEntity, requirements);
    }

    @Get(':id/testing-requirements/pending/count')
    @ApiOperation({ summary: 'Get count of pending testing requirements for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Pending count retrieved successfully' })
    async getPendingTestingRequirementsCount(@Param('id', ParseUUIDPipe) id: string): Promise<{ count: number }> {
        // Verify product exists and user has access
        await this.productService.findOne(id);

        const count = await this.productTestingRequirementsService.countByProductIdAndStatus(id, 'Pending');
        return { count };
    }

    @Post(':id/testing-requirements/review')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Review and approve pending testing requirements with version upgrade' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                upserts: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            id: { type: 'string', format: 'uuid' },
                            testMethod: { type: 'string' },
                            testDescription: { type: 'string' },
                            testSpecifications: { type: 'string' },
                            testRevision: { type: 'string' },
                            isIdentity: { type: 'boolean' },
                            isConfirmatory: { type: 'boolean' },
                            isRelease: { type: 'boolean' },
                            isFull: { type: 'boolean' },
                        },
                    },
                },
                deletes: { type: 'array', items: { type: 'string', format: 'uuid' } },
                upgradeMajor: { type: 'boolean' },
                comment: { type: 'string' },
                fpsDocumentMetadata: {
                    type: 'object',
                    properties: {
                        documentTitle: { type: 'string' },
                        documentVersion: { type: 'string' },
                        documentNumber: { type: 'string' },
                    },
                },
            },
            required: ['upserts', 'deletes', 'upgradeMajor', 'comment'],
        },
    })
    @ApiResponse({ status: 200, description: 'Testing requirements reviewed and version upgraded' })
    async reviewPendingTestingRequirements(
        @Param('id', ParseUUIDPipe) id: string,
        @Body()
        body: {
            upserts: Array<{
                id?: string;
                testMethod?: string;
                testDescription?: string;
                testSpecifications?: string;
                testRevision?: string;
                isIdentity?: boolean;
                isConfirmatory?: boolean;
                isRelease?: boolean;
                isFull?: boolean;
            }>;
            deletes: string[];
            upgradeMajor: boolean;
            comment: string;
            fpsDocumentMetadata?: {
                documentTitle?: string;
                documentVersion?: string;
                documentNumber?: string;
            };
        },
        @GetCurrentUser('id') userId: string,
    ): Promise<any> {
        return await this.productService.reviewPendingTestingRequirements(id, body, userId);
    }

    @Post(':id/testing-requirements/reject-pending')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reject all pending testing requirements without version upgrade' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                comment: { type: 'string' },
            },
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Pending testing requirements rejected',
        schema: {
            type: 'object',
            properties: {
                success: { type: 'boolean' },
                deletedCount: { type: 'number' },
            },
        },
    })
    async rejectPendingTestingRequirements(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: { comment?: string },
        @GetCurrentUser('id') userId: string,
    ): Promise<{ success: boolean; deletedCount: number }> {
        return await this.productService.rejectPendingTestingRequirements(id, body.comment, userId);
    }

    @Post(':id/testing-requirements')
    @ApiOperation({ summary: 'Add testing requirement to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductTestingRequirementsEntity })
    @ApiResourceResponse(ProductTestingRequirementsEntity, { status: 201 })
    async addTestingRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        const requirement = await this.productTestingRequirementsService.create({
            ...body,
            productId: id,
        });
        return plainToInstance(ProductTestingRequirementsEntity, requirement);
    }

    @Patch(':id/testing-requirements/:requirementId')
    @ApiOperation({ summary: 'Update testing requirement for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'requirementId', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductTestingRequirementsEntity })
    @ApiResourceResponse(ProductTestingRequirementsEntity)
    async updateTestingRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('requirementId', ParseUUIDPipe) requirementId: string,
        @Body() body: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        const requirement = await this.productTestingRequirementsService.update(requirementId, body);
        return plainToInstance(ProductTestingRequirementsEntity, requirement);
    }

    @Delete(':id/testing-requirements/:requirementId')
    @ApiOperation({ summary: 'Remove testing requirement from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'requirementId', type: 'string', format: 'uuid' })
    async removeTestingRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('requirementId', ParseUUIDPipe) requirementId: string,
    ): Promise<void> {
        await this.productTestingRequirementsService.remove(requirementId);
    }

    // Sample Requirements endpoints
    @Get(':id/sample-requirements')
    @ApiOperation({ summary: 'Get sample requirements for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Sample requirements retrieved successfully',
        type: [ProductSampleRequirementsEntity],
    })
    async getSampleRequirements(@Param('id', ParseUUIDPipe) id: string): Promise<ProductSampleRequirementsEntity[]> {
        // Verify product exists first
        await this.productService.findOne(id);

        const requirements = await this.productSampleRequirementsService.findByProductId(id);
        return plainToInstance(ProductSampleRequirementsEntity, requirements);
    }

    @Post(':id/sample-requirements')
    @ApiOperation({ summary: 'Add sample requirement to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductSampleRequirementsEntity })
    @ApiResourceResponse(ProductSampleRequirementsEntity, { status: 201 })
    async addSampleRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<ProductSampleRequirementsEntity>,
    ): Promise<ProductSampleRequirementsEntity> {
        const requirement = await this.productSampleRequirementsService.create({
            ...body,
            productId: id,
        });
        return plainToInstance(ProductSampleRequirementsEntity, requirement);
    }

    @Patch(':id/sample-requirements/:requirementId')
    @ApiOperation({ summary: 'Update sample requirement for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'requirementId', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductSampleRequirementsEntity })
    @ApiResourceResponse(ProductSampleRequirementsEntity)
    async updateSampleRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('requirementId', ParseUUIDPipe) requirementId: string,
        @Body() body: Partial<ProductSampleRequirementsEntity>,
    ): Promise<ProductSampleRequirementsEntity> {
        const requirement = await this.productSampleRequirementsService.update(requirementId, body);
        return plainToInstance(ProductSampleRequirementsEntity, requirement);
    }

    @Delete(':id/sample-requirements/:requirementId')
    @ApiOperation({ summary: 'Remove sample requirement from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'requirementId', type: 'string', format: 'uuid' })
    async removeSampleRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('requirementId', ParseUUIDPipe) requirementId: string,
    ): Promise<void> {
        await this.productSampleRequirementsService.remove(requirementId);
    }

    // Preservatives endpoints
    @Get(':id/preservatives')
    @ApiOperation({ summary: 'Get preservatives for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Preservatives retrieved successfully',
        type: [ProductPreservativeEntity],
    })
    async getPreservatives(@Param('id', ParseUUIDPipe) id: string): Promise<ProductPreservativeEntity[]> {
        await this.productService.findOne(id);
        const preservatives = await this.productPreservativesService.findByProductId(id);
        return plainToInstance(ProductPreservativeEntity, preservatives);
    }

    @Post(':id/preservatives')
    @ApiOperation({ summary: 'Add preservative to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductPreservativeEntity })
    @ApiResourceResponse(ProductPreservativeEntity, { status: 201 })
    async addPreservative(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<ProductPreservativeEntity>,
    ): Promise<ProductPreservativeEntity> {
        const preservative = await this.productPreservativesService.create({
            ...body,
            productId: id,
        });
        return plainToInstance(ProductPreservativeEntity, preservative);
    }

    @Patch(':id/preservatives/:preservativeId')
    @ApiOperation({ summary: 'Update preservative for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'preservativeId', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductPreservativeEntity })
    @ApiResourceResponse(ProductPreservativeEntity)
    async updatePreservative(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('preservativeId', ParseUUIDPipe) preservativeId: string,
        @Body() body: Partial<ProductPreservativeEntity>,
    ): Promise<ProductPreservativeEntity> {
        const preservative = await this.productPreservativesService.update(preservativeId, body);
        return plainToInstance(ProductPreservativeEntity, preservative);
    }

    @Delete(':id/preservatives/:preservativeId')
    @ApiOperation({ summary: 'Remove preservative from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'preservativeId', type: 'string', format: 'uuid' })
    async removePreservative(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('preservativeId', ParseUUIDPipe) preservativeId: string,
    ): Promise<void> {
        await this.productPreservativesService.remove(preservativeId);
    }

    // Process Validations endpoints
    @Get(':id/process-validations')
    @ApiOperation({ summary: 'Get process validations for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Process validations retrieved successfully',
        type: [ProductProcessValidationEntity],
    })
    async getProcessValidations(@Param('id', ParseUUIDPipe) id: string): Promise<ProductProcessValidationEntity[]> {
        await this.productService.findOne(id);
        const items = await this.productProcessValidationsService.findByProductId(id);
        return plainToInstance(ProductProcessValidationEntity, items);
    }

    @Post(':id/process-validations')
    @ApiOperation({ summary: 'Add process validation to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductProcessValidationEntity })
    @ApiResourceResponse(ProductProcessValidationEntity, { status: 201 })
    async addProcessValidation(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<ProductProcessValidationEntity>,
    ): Promise<ProductProcessValidationEntity> {
        const created = await this.productProcessValidationsService.create({
            ...body,
            productId: id,
        });
        return plainToInstance(ProductProcessValidationEntity, created);
    }

    @Patch(':id/process-validations/:processValidationId')
    @ApiOperation({ summary: 'Update process validation for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'processValidationId', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductProcessValidationEntity })
    @ApiResourceResponse(ProductProcessValidationEntity)
    async updateProcessValidation(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('processValidationId', ParseUUIDPipe) processValidationId: string,
        @Body() body: Partial<ProductProcessValidationEntity>,
    ): Promise<ProductProcessValidationEntity> {
        const updated = await this.productProcessValidationsService.update(processValidationId, body);
        return plainToInstance(ProductProcessValidationEntity, updated);
    }

    @Delete(':id/process-validations/:processValidationId')
    @ApiOperation({ summary: 'Remove process validation from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'processValidationId', type: 'string', format: 'uuid' })
    async removeProcessValidation(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('processValidationId', ParseUUIDPipe) processValidationId: string,
    ): Promise<void> {
        await this.productProcessValidationsService.remove(processValidationId);
    }

    @Post('sample-request-form/data')
    @ApiOperation({ summary: 'Get sample request form data for selected products' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                productIds: {
                    type: 'array',
                    items: { type: 'string', format: 'uuid' },
                    description: 'Array of product IDs to include in the sample request form',
                },
            },
            required: ['productIds'],
        },
    })
    async getSampleRequestFormData(@Body() body: { productIds: string[] }): Promise<any> {
        // Fetch products and their sample requirements
        const productsWithRequirements = await Promise.all(
            body.productIds.map(async (productId) => {
                const product = await this.productService.findOne(productId);
                const sampleRequirements = await this.productSampleRequirementsService.findByProductId(productId);
                return {
                    product,
                    sampleRequirements,
                };
            }),
        );

        return {
            data: productsWithRequirements,
            generatedDate: new Date().toISOString(),
        };
    }


    // Specifications endpoints
    @Get(':id/specifications')
    @ApiOperation({ summary: 'Get specifications for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Specifications retrieved successfully',
        type: [SpecificationsEntity],
    })
    async getSpecifications(@Param('id', ParseUUIDPipe) id: string): Promise<SpecificationsEntity[]> {
        await this.productService.findOne(id);
        return await this.specificationsService.findByProductId(id);
    }

    @Post(':id/specifications')
    @ApiOperation({ summary: 'Add specification to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: SpecificationsEntity })
    @ApiResourceResponse(SpecificationsEntity, { status: 201 })
    async addSpecification(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<SpecificationsEntity>,
    ): Promise<SpecificationsEntity> {
        return await this.specificationsService.create({ ...body, productId: id });
    }

    @Patch(':id/specifications/:specificationId')
    @ApiOperation({ summary: 'Update specification for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'specificationId', type: 'string', format: 'uuid' })
    @ApiBody({ type: SpecificationsEntity })
    @ApiResourceResponse(SpecificationsEntity)
    async updateSpecification(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('specificationId', ParseUUIDPipe) specificationId: string,
        @Body() body: Partial<SpecificationsEntity>,
    ): Promise<SpecificationsEntity> {
        return await this.specificationsService.update(specificationId, body);
    }

    @Delete(':id/specifications/:specificationId')
    @ApiOperation({ summary: 'Remove specification from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'specificationId', type: 'string', format: 'uuid' })
    async removeSpecification(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('specificationId', ParseUUIDPipe) specificationId: string,
    ): Promise<void> {
        await this.specificationsService.remove(specificationId);
    }

    // Packaging Components endpoints
    @Get(':id/packaging-components')
    @ApiOperation({ summary: 'Get packaging components for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Packaging components retrieved successfully',
        type: [PackagingComponentsEntity],
    })
    async getPackagingComponents(@Param('id', ParseUUIDPipe) id: string): Promise<PackagingComponentsEntity[]> {
        await this.productService.findOne(id);
        return await this.packagingComponentsService.findByProductId(id);
    }

    @Post(':id/packaging-components')
    @ApiOperation({ summary: 'Add packaging component to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: PackagingComponentsEntity })
    @ApiResourceResponse(PackagingComponentsEntity, { status: 201 })
    async addPackagingComponent(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<PackagingComponentsEntity>,
    ): Promise<PackagingComponentsEntity> {
        return await this.packagingComponentsService.create({ ...body, productId: id });
    }

    @Patch(':id/packaging-components/:componentId')
    @ApiOperation({ summary: 'Update packaging component for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'componentId', type: 'string', format: 'uuid' })
    @ApiBody({ type: PackagingComponentsEntity })
    @ApiResourceResponse(PackagingComponentsEntity)
    async updatePackagingComponent(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('componentId', ParseUUIDPipe) componentId: string,
        @Body() body: Partial<PackagingComponentsEntity>,
    ): Promise<PackagingComponentsEntity> {
        return await this.packagingComponentsService.update(componentId, body);
    }

    @Delete(':id/packaging-components/:componentId')
    @ApiOperation({ summary: 'Remove packaging component from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'componentId', type: 'string', format: 'uuid' })
    async removePackagingComponent(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('componentId', ParseUUIDPipe) componentId: string,
    ): Promise<void> {
        await this.packagingComponentsService.remove(componentId);
    }

    // Batch Records endpoints
    @Get(':id/batch-records')
    @ApiOperation({ summary: 'Get batch records for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Batch records retrieved successfully',
        type: [BatchRecordsEntity],
    })
    async getBatchRecords(@Param('id', ParseUUIDPipe) id: string): Promise<BatchRecordsEntity[]> {
        await this.productService.findOne(id);
        return await this.batchRecordsService.findByProductId(id);
    }

    @Post(':id/batch-records')
    @ApiOperation({ summary: 'Add batch record to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: BatchRecordsEntity })
    @ApiResourceResponse(BatchRecordsEntity, { status: 201 })
    async addBatchRecord(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<BatchRecordsEntity>,
    ): Promise<BatchRecordsEntity> {
        return await this.batchRecordsService.create({ ...body, productId: id });
    }

    @Patch(':id/batch-records/:recordId')
    @ApiOperation({ summary: 'Update batch record for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'recordId', type: 'string', format: 'uuid' })
    @ApiBody({ type: BatchRecordsEntity })
    @ApiResourceResponse(BatchRecordsEntity)
    async updateBatchRecord(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('recordId', ParseUUIDPipe) recordId: string,
        @Body() body: Partial<BatchRecordsEntity>,
    ): Promise<BatchRecordsEntity> {
        return await this.batchRecordsService.update(recordId, body);
    }

    @Delete(':id/batch-records/:recordId')
    @ApiOperation({ summary: 'Remove batch record from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'recordId', type: 'string', format: 'uuid' })
    async removeBatchRecord(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('recordId', ParseUUIDPipe) recordId: string,
    ): Promise<void> {
        await this.batchRecordsService.remove(recordId);
    }

    // Change Control Forms endpoints
    @Get(':id/change-control-forms')
    @ApiOperation({ summary: 'Get change control forms for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Change control forms retrieved successfully',
        type: [ChangeControlFormsEntity],
    })
    async getChangeControlForms(@Param('id', ParseUUIDPipe) id: string): Promise<ChangeControlFormsEntity[]> {
        await this.productService.findOne(id);
        return await this.changeControlFormsService.findByProductId(id);
    }

    @Post(':id/change-control-forms')
    @ApiOperation({ summary: 'Add change control form to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ChangeControlFormsEntity })
    @ApiResourceResponse(ChangeControlFormsEntity, { status: 201 })
    async addChangeControlForm(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<ChangeControlFormsEntity>,
    ): Promise<ChangeControlFormsEntity> {
        return await this.changeControlFormsService.create({ ...body, productId: id });
    }

    @Patch(':id/change-control-forms/:formId')
    @ApiOperation({ summary: 'Update change control form for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'formId', type: 'string', format: 'uuid' })
    @ApiBody({ type: ChangeControlFormsEntity })
    @ApiResourceResponse(ChangeControlFormsEntity)
    async updateChangeControlForm(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('formId', ParseUUIDPipe) formId: string,
        @Body() body: Partial<ChangeControlFormsEntity>,
    ): Promise<ChangeControlFormsEntity> {
        return await this.changeControlFormsService.update(formId, body);
    }

    @Delete(':id/change-control-forms/:formId')
    @ApiOperation({ summary: 'Remove change control form from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'formId', type: 'string', format: 'uuid' })
    async removeChangeControlForm(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('formId', ParseUUIDPipe) formId: string,
    ): Promise<void> {
        await this.changeControlFormsService.remove(formId);
    }

    // Deviations endpoints
    @Get(':id/deviations')
    @ApiOperation({ summary: 'Get deviations for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Deviations retrieved successfully',
        type: [DeviationsEntity],
    })
    async getDeviations(@Param('id', ParseUUIDPipe) id: string): Promise<DeviationsEntity[]> {
        await this.productService.findOne(id);
        return await this.deviationsService.findByProductId(id);
    }

    @Post(':id/deviations')
    @ApiOperation({ summary: 'Add deviation to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: DeviationsEntity })
    @ApiResourceResponse(DeviationsEntity, { status: 201 })
    async addDeviation(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<DeviationsEntity>,
    ): Promise<DeviationsEntity> {
        return await this.deviationsService.create({ ...body, productId: id });
    }

    @Patch(':id/deviations/:deviationId')
    @ApiOperation({ summary: 'Update deviation for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'deviationId', type: 'string', format: 'uuid' })
    @ApiBody({ type: DeviationsEntity })
    @ApiResourceResponse(DeviationsEntity)
    async updateDeviation(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('deviationId', ParseUUIDPipe) deviationId: string,
        @Body() body: Partial<DeviationsEntity>,
    ): Promise<DeviationsEntity> {
        return await this.deviationsService.update(deviationId, body);
    }

    @Delete(':id/deviations/:deviationId')
    @ApiOperation({ summary: 'Remove deviation from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'deviationId', type: 'string', format: 'uuid' })
    async removeDeviation(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('deviationId', ParseUUIDPipe) deviationId: string,
    ): Promise<void> {
        await this.deviationsService.remove(deviationId);
    }

    @Get(':id/tester-organizations')
    @ApiOperation({ summary: 'Get all TESTER organizations for a specific product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid', description: 'Product ID' })
    @ApiResponse({
        status: 200,
        description: 'List of TESTER organizations associated with the product',
        schema: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    organizationName: { type: 'string' },
                    address: { type: 'string' },
                    country: { type: 'string' },
                },
            },
        },
    })
    async getTesterOrganizationsForProduct(@Param('id') productId: string) {
        return this.productService.getTesterOrganizationsForProduct(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateProductRequestDto })
    @ApiResourceResponse(ProductResponseDto, { description: 'Product updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateProductDto: UpdateProductRequestDto,
        @Req() req: Request,
    ): Promise<ProductResponseDto> {
        const user = (req as any)?.user;
        updateProductDto.lastUpdatedBy = user?.email || updateProductDto.lastUpdatedBy;

        const product = await this.productService.update(id, {
            ...updateProductDto,
            uicExpiry: this.parseDate(updateProductDto.uicExpiry),
        } as any);
        return plainToInstance(ProductResponseDto, product);
    }

    @Patch(':id/bulk-update')
    @ApiOperation({ summary: 'Bulk update a product (basic info + nested sections) in a single transaction' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateProductRequestDto })
    @ApiResourceResponse(ProductResponseDto, { description: 'Product bulk-updated successfully' })
    async bulkUpdate(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: any,
        @GetCurrentUser() user: UserBasicInfo,
    ): Promise<ProductResponseDto> {
        const updateData = {
            ...body,
            userId: body?.userId || user?.id,
        };
        const product = await this.productService.bulkUpdate(id, updateData);
        return plainToInstance(ProductResponseDto, product);
    }

    // ============================================
    // VERSIONING ENDPOINTS
    // ============================================

    @Get(':id/versions')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get version history for a product' })
    @ApiParam({ name: 'id', description: 'Product ID' })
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
    async getVersionHistory(@Param('id', ParseUUIDPipe) id: string): Promise<any[]> {
        const product = await this.productService.findOne(id);
        if (!product) {
            throw new NotFoundException('Product not found');
        }
        return await this.productVersioningService.getVersionHistory(id);
    }

    @Get(':id/versions/:versionMajor/:versionMinor/changes')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get changes for a specific version' })
    @ApiParam({ name: 'id', description: 'Product ID' })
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
        @Param('id', ParseUUIDPipe) id: string,
        @Param('versionMajor') versionMajor: string,
        @Param('versionMinor') versionMinor: string,
    ): Promise<any[]> {
        const major = parseInt(versionMajor, 10);
        const minor = parseInt(versionMinor, 10);

        if (isNaN(major) || isNaN(minor)) {
            throw new BadRequestException('Invalid version numbers');
        }

        return await this.productVersioningService.getVersionChanges(id, major, minor);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.productService.remove(id);
    }
}
