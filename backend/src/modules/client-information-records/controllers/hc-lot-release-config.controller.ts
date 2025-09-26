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
import { HcLotReleaseConfigService } from '../services/hc-lot-release-config.service';
import {
    PaginationQueryDto,
    CreateHcLotReleaseConfigRequestDto,
    UpdateHcLotReleaseConfigRequestDto,
    HcLotReleaseConfigResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - HC Lot Release Config')
@Controller('client-information-records/:clientRecordId/hc-lot-release-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class HcLotReleaseConfigController {
    constructor(private readonly hcLotReleaseConfigService: HcLotReleaseConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new HC lot release configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateHcLotReleaseConfigRequestDto })
    @ApiResourceResponse(HcLotReleaseConfigResponseDto, {
        description: 'HC lot release configuration created successfully.',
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
        @Body() createDto: CreateHcLotReleaseConfigRequestDto,
    ): Promise<HcLotReleaseConfigResponseDto> {
        const hcLotReleaseConfig = await this.hcLotReleaseConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(HcLotReleaseConfigResponseDto, hcLotReleaseConfig, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all HC lot release configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(HcLotReleaseConfigResponseDto, {
        description: 'List of HC lot release configurations with pagination',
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
    ): Promise<PaginatedResult<HcLotReleaseConfigResponseDto>> {
        const result = await this.hcLotReleaseConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(HcLotReleaseConfigResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a HC lot release configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'HC Lot Release Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(HcLotReleaseConfigResponseDto, {
        description: 'HC lot release configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'HC lot release configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<HcLotReleaseConfigResponseDto> {
        const config = await this.hcLotReleaseConfigService.findOne(id);
        return plainToInstance(HcLotReleaseConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a HC lot release configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'HC Lot Release Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateHcLotReleaseConfigRequestDto })
    @ApiResourceResponse(HcLotReleaseConfigResponseDto, {
        description: 'HC lot release configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'HC lot release configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateHcLotReleaseConfigRequestDto,
    ): Promise<HcLotReleaseConfigResponseDto> {
        const config = await this.hcLotReleaseConfigService.update(id, updateDto);
        return plainToInstance(HcLotReleaseConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a HC lot release configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'HC Lot Release Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'HC lot release configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'HC lot release configuration not found.' })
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
        await this.hcLotReleaseConfigService.remove(id);
    }
}
