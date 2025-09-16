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
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JWTAuthGuard } from '@qc/modules/auth';
import { RbacGuard, RequireOperation } from '@qc/modules/rbac';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody, ApiQuery } from '@nestjs/swagger';
import { ClientInformationRecordService } from '../services';

import {
    CreateClientInformationRecordRequestDto,
    UpdateClientInformationRecordRequestDto,
    ClientInformationRecordResponseDto,
    PaginationQueryDto,
    ContactResponseDto,
} from '@qc/shared/dto/backend';

import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records')
@Controller('client-information-records')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class ClientInformationRecordsController {
    constructor(private readonly clientInformationRecordService: ClientInformationRecordService) {}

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
        @Query() paginationQuery: PaginationQueryDto,
    ): Promise<PaginatedResult<ClientInformationRecordResponseDto>> {
        const result = await this.clientInformationRecordService.findAll(
            paginationQuery.page,
            paginationQuery.limit,
            paginationQuery.documentNumber,
        );
        return {
            ...result,
            items: result.items.map((clientRecord) =>
                plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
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
    ): Promise<any> {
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
    ): Promise<ClientInformationRecordResponseDto> {
        const updateData: any = { ...updateDto };
        if (updateDto.asOfDate) {
            updateData.asOfDate = new Date(updateDto.asOfDate);
        }
        const clientRecord = await this.clientInformationRecordService.update(id, updateData);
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
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('pdfFile'))
    @ApiOperation({ summary: 'Upload PDF for AI processing' })
    @ApiBody({
        description: 'PDF file upload',
        schema: {
            type: 'object',
            properties: {
                pdfFile: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({ status: 200, description: 'File uploaded successfully' })
    @ApiResponse({ status: 400, description: 'Bad Request (invalid file or validation failed)' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async uploadPdf(@UploadedFile() file: Express.Multer.File): Promise<{ message: string; filename: string }> {
        if (!file) {
            throw new Error('No file uploaded');
        }

        if (file.mimetype !== 'application/pdf') {
            throw new Error('Only PDF files are allowed');
        }

        // TODO: Implement AI processing logic here
        // For now, just return a success response
        console.log('PDF uploaded:', {
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
        });

        return {
            message: 'File uploaded successfully. AI processing is coming soon.',
            filename: file.originalname,
        };
    }
}
