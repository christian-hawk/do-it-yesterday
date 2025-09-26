import {
    Controller,
    Get,
    Post,
    Patch,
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
import { RbacGuard, RequireOperation } from '@qc/modules/rbac';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { DispositionProcessConfigService } from '../services/disposition-process-config.service';
import {
    PaginationQueryDto,
    CreateDispositionProcessConfigRequestDto,
    UpdateDispositionProcessConfigRequestDto,
    DispositionProcessConfigResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Disposition Process Config')
@Controller('client-information-records/:clientRecordId/disposition-process-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class DispositionProcessConfigController {
    constructor(private readonly dispositionProcessConfigService: DispositionProcessConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new disposition process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateDispositionProcessConfigRequestDto })
    @ApiResourceResponse(DispositionProcessConfigResponseDto, {
        description: 'Disposition process configuration created successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client information record not found.' })
    async create(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Body() createDto: CreateDispositionProcessConfigRequestDto,
    ): Promise<DispositionProcessConfigResponseDto> {
        const { contacts, ...restCreateDto } = createDto;

        const dispositionConfig = await this.dispositionProcessConfigService.create({
            ...restCreateDto,
            clientInformationRecordId: clientRecordId,
            contacts: contacts?.map((contact) => ({
                contactId: contact.contactId,
                contactType: contact.contactType.toString(),
            })),
        });
        return plainToInstance(DispositionProcessConfigResponseDto, dispositionConfig, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all disposition process configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(DispositionProcessConfigResponseDto, {
        description: 'List of disposition process configurations with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client information record not found.' })
    async findAll(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Query() paginationQuery: PaginationQueryDto,
    ): Promise<PaginatedResult<DispositionProcessConfigResponseDto>> {
        const result = await this.dispositionProcessConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );

        return {
            items: result.items.map((config) =>
                plainToInstance(DispositionProcessConfigResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
            meta: result.meta,
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a disposition process configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Disposition Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(DispositionProcessConfigResponseDto, {
        description: 'Disposition process configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Disposition process configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<DispositionProcessConfigResponseDto> {
        const config = await this.dispositionProcessConfigService.findOne(id);
        return plainToInstance(DispositionProcessConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a disposition process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Disposition Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateDispositionProcessConfigRequestDto })
    @ApiResourceResponse(DispositionProcessConfigResponseDto, {
        description: 'Disposition process configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Disposition process configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateDispositionProcessConfigRequestDto,
    ): Promise<DispositionProcessConfigResponseDto> {
        const { contacts, ...restUpdateDto } = updateDto;

        const config = await this.dispositionProcessConfigService.update(id, {
            ...restUpdateDto,
            contacts: contacts?.map((contact) => ({
                contactId: contact.contactId,
                contactType: contact.contactType.toString(),
            })),
        });
        return plainToInstance(DispositionProcessConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a disposition process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Disposition Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Disposition process configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Disposition process configuration not found.' })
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
        await this.dispositionProcessConfigService.remove(id);
    }
}
