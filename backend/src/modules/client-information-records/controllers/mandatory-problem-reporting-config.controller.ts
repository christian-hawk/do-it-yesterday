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
import { MandatoryProblemReportingConfigService } from '../services/mandatory-problem-reporting-config.service';
import {
    PaginationQueryDto,
    CreateMandatoryProblemReportingConfigRequestDto,
    UpdateMandatoryProblemReportingConfigRequestDto,
    MandatoryProblemReportingConfigResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Mandatory Problem Reporting Config')
@Controller('client-information-records/:clientRecordId/mandatory-problem-reporting-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class MandatoryProblemReportingConfigController {
    constructor(private readonly mandatoryProblemReportingConfigService: MandatoryProblemReportingConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new mandatory problem reporting configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateMandatoryProblemReportingConfigRequestDto })
    @ApiResourceResponse(MandatoryProblemReportingConfigResponseDto, {
        description: 'Mandatory problem reporting configuration created successfully.',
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
        @Body() createDto: CreateMandatoryProblemReportingConfigRequestDto,
    ): Promise<MandatoryProblemReportingConfigResponseDto> {
        const mandatoryReportingConfig = await this.mandatoryProblemReportingConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(MandatoryProblemReportingConfigResponseDto, mandatoryReportingConfig, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all mandatory problem reporting configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(MandatoryProblemReportingConfigResponseDto, {
        description: 'List of mandatory problem reporting configurations with pagination',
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
    ): Promise<PaginatedResult<MandatoryProblemReportingConfigResponseDto>> {
        const result = await this.mandatoryProblemReportingConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(MandatoryProblemReportingConfigResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a mandatory problem reporting configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Mandatory Problem Reporting Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(MandatoryProblemReportingConfigResponseDto, {
        description: 'Mandatory problem reporting configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Mandatory problem reporting configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<MandatoryProblemReportingConfigResponseDto> {
        const config = await this.mandatoryProblemReportingConfigService.findOne(id);
        return plainToInstance(MandatoryProblemReportingConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a mandatory problem reporting configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Mandatory Problem Reporting Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateMandatoryProblemReportingConfigRequestDto })
    @ApiResourceResponse(MandatoryProblemReportingConfigResponseDto, {
        description: 'Mandatory problem reporting configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Mandatory problem reporting configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateMandatoryProblemReportingConfigRequestDto,
    ): Promise<MandatoryProblemReportingConfigResponseDto> {
        const config = await this.mandatoryProblemReportingConfigService.update(id, updateDto);
        return plainToInstance(MandatoryProblemReportingConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a mandatory problem reporting configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Mandatory Problem Reporting Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Mandatory problem reporting configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Mandatory problem reporting configuration not found.' })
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
        await this.mandatoryProblemReportingConfigService.remove(id);
    }
}
