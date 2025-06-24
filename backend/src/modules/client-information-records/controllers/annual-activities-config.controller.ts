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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { AnnualActivitiesConfigService } from '../services/annual-activities-config.service';
import {
    PaginationQueryDto,
    CreateAnnualActivitiesConfigRequestDto,
    UpdateAnnualActivitiesConfigRequestDto,
    AnnualActivitiesConfigResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Annual Activities Config')
@Controller('client-information-records/:clientRecordId/annual-activities-config')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class AnnualActivitiesConfigController {
    constructor(private readonly annualActivitiesConfigService: AnnualActivitiesConfigService) {}

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new annual activities configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateAnnualActivitiesConfigRequestDto })
    @ApiResourceResponse(AnnualActivitiesConfigResponseDto, {
        description: 'Annual activities configuration created successfully.',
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
        @Body() createDto: CreateAnnualActivitiesConfigRequestDto,
    ): Promise<AnnualActivitiesConfigResponseDto> {
        const annualActivitiesConfig = await this.annualActivitiesConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(AnnualActivitiesConfigResponseDto, annualActivitiesConfig, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all annual activities configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(AnnualActivitiesConfigResponseDto, {
        description: 'List of annual activities configurations with pagination',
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
    ): Promise<PaginatedResult<AnnualActivitiesConfigResponseDto>> {
        const result = await this.annualActivitiesConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(AnnualActivitiesConfigResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get an annual activities configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Annual Activities Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(AnnualActivitiesConfigResponseDto, {
        description: 'Annual activities configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Annual activities configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<AnnualActivitiesConfigResponseDto> {
        const config = await this.annualActivitiesConfigService.findOne(id);
        return plainToInstance(AnnualActivitiesConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update an annual activities configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Annual Activities Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateAnnualActivitiesConfigRequestDto })
    @ApiResourceResponse(AnnualActivitiesConfigResponseDto, {
        description: 'Annual activities configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Annual activities configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateAnnualActivitiesConfigRequestDto,
    ): Promise<AnnualActivitiesConfigResponseDto> {
        const config = await this.annualActivitiesConfigService.update(id, updateDto);
        return plainToInstance(AnnualActivitiesConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete an annual activities configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Annual Activities Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Annual activities configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Annual activities configuration not found.' })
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
        await this.annualActivitiesConfigService.remove(id);
    }
}
