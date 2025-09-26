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
import { MedicalDeviceReleaseConfigService } from '../services/medical-device-release-config.service';
import {
    PaginationQueryDto,
    CreateMedicalDeviceReleaseConfigRequestDto,
    UpdateMedicalDeviceReleaseConfigRequestDto,
    MedicalDeviceReleaseConfigResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Medical Device Release Config')
@Controller('client-information-records/:clientRecordId/medical-device-release-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class MedicalDeviceReleaseConfigController {
    constructor(private readonly medicalDeviceReleaseConfigService: MedicalDeviceReleaseConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new medical device release configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateMedicalDeviceReleaseConfigRequestDto })
    @ApiResourceResponse(MedicalDeviceReleaseConfigResponseDto, {
        description: 'Medical device release configuration created successfully.',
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
        @Body() createDto: CreateMedicalDeviceReleaseConfigRequestDto,
    ): Promise<MedicalDeviceReleaseConfigResponseDto> {
        const medicalDeviceConfig = await this.medicalDeviceReleaseConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(MedicalDeviceReleaseConfigResponseDto, medicalDeviceConfig, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all medical device release configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(MedicalDeviceReleaseConfigResponseDto, {
        description: 'List of medical device release configurations with pagination',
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
    ): Promise<PaginatedResult<MedicalDeviceReleaseConfigResponseDto>> {
        const result = await this.medicalDeviceReleaseConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(MedicalDeviceReleaseConfigResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a medical device release configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Medical Device Release Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(MedicalDeviceReleaseConfigResponseDto, {
        description: 'Medical device release configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Medical device release configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<MedicalDeviceReleaseConfigResponseDto> {
        const config = await this.medicalDeviceReleaseConfigService.findOne(id);
        return plainToInstance(MedicalDeviceReleaseConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a medical device release configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Medical Device Release Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateMedicalDeviceReleaseConfigRequestDto })
    @ApiResourceResponse(MedicalDeviceReleaseConfigResponseDto, {
        description: 'Medical device release configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Medical device release configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateMedicalDeviceReleaseConfigRequestDto,
    ): Promise<MedicalDeviceReleaseConfigResponseDto> {
        const config = await this.medicalDeviceReleaseConfigService.update(id, updateDto);
        return plainToInstance(MedicalDeviceReleaseConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a medical device release configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Medical Device Release Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Medical device release configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Medical device release configuration not found.' })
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
        await this.medicalDeviceReleaseConfigService.remove(id);
    }
}
