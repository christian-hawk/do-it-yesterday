import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Param,
    Query,
    Body,
    UseGuards,
    HttpCode,
    HttpStatus,
    ParseUUIDPipe,
} from '@nestjs/common';
import { JWTAuthGuard } from '@qc/modules/auth';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody, ApiQuery } from '@nestjs/swagger';
import { ClientInformationRecordService } from '../services';
import {
    CreateClientInformationRecordDto,
    UpdateClientInformationRecordDto,
    ClientInformationRecordResponseDto,
    PaginationQueryDto,
} from '@qc/shared/dto';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records')
@Controller('client-information-records')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ClientInformationRecordsController {
    constructor(private readonly clientInformationRecordService: ClientInformationRecordService) {}

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new client record' })
    @ApiBody({ type: CreateClientInformationRecordDto })
    @ApiResourceResponse(ClientInformationRecordResponseDto, {
        description: 'Client record created successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async create(@Body() createDto: CreateClientInformationRecordDto): Promise<ClientInformationRecordResponseDto> {
        const clientRecord = await this.clientInformationRecordService.create({
            ...createDto,
            asOfDate: new Date(createDto.asOfDate),
        });
        return plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all client records with pagination' })
    @ApiPaginatedResponse(ClientInformationRecordResponseDto, {
        description: 'List of client records with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    async findAll(
        @Query() paginationQuery: PaginationQueryDto,
    ): Promise<PaginatedResult<ClientInformationRecordResponseDto>> {
        const result = await this.clientInformationRecordService.findAll(paginationQuery.page, paginationQuery.limit);
        return {
            ...result,
            items: result.items.map((record) =>
                plainToInstance(ClientInformationRecordResponseDto, record, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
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
        @Query('include') include?: string,
    ): Promise<any> {
        const clientRecord = await this.clientInformationRecordService.findOne(id, include);

        if (!include) {
            return plainToInstance(ClientInformationRecordResponseDto, clientRecord, {
                excludeExtraneousValues: true,
            });
        }

        return clientRecord;
    }

    @Put(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a client record' })
    @ApiParam({
        name: 'id',
        description: 'Client Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateClientInformationRecordDto })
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
        @Body() updateDto: UpdateClientInformationRecordDto,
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
}
