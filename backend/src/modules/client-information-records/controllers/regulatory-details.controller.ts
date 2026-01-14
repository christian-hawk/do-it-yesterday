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
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';
import { PaginationQueryDto,CreateRegulatoryDetailsRequestDto,UpdateRegulatoryDetailsRequestDto,RegulatoryDetailsResponseDto } from '@qc/shared/dto/backend';
import { RegulatoryDetailsService } from '../services/regulatory-details.service';

@ApiTags('Client Information Records - Regulatory Details')
@Controller('client-information-records/:clientRecordId/regulatory-details')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class RegulatoryDetailsController {
    constructor(private readonly regulatoryDetailsService: RegulatoryDetailsService) { }

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create regulatory details for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateRegulatoryDetailsRequestDto })
    @ApiResourceResponse(RegulatoryDetailsResponseDto, {
        description: 'Regulatory details created successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    async create(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Body() createDto: CreateRegulatoryDetailsRequestDto,
    ): Promise<RegulatoryDetailsResponseDto> {
        const created = await this.regulatoryDetailsService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });

        return plainToInstance(RegulatoryDetailsResponseDto, created, { excludeExtraneousValues: true });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all regulatory details rows for a client record' })
    @ApiPaginatedResponse(RegulatoryDetailsResponseDto, {
        description: 'List of regulatory details with pagination',
    })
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
    ): Promise<PaginatedResult<RegulatoryDetailsResponseDto>> {
        const result = await this.regulatoryDetailsService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );

        return {
            ...result,
            items: result.items.map((row) => plainToInstance(RegulatoryDetailsResponseDto, row, { excludeExtraneousValues: true })),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get regulatory details by ID' })
    @ApiParam({ name: 'id', description: 'Regulatory Details ID', type: 'string', format: 'uuid' })
    @ApiResourceResponse(RegulatoryDetailsResponseDto, {
        description: 'Regulatory details retrieved successfully.',
    })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<RegulatoryDetailsResponseDto> {
        const row = await this.regulatoryDetailsService.findOne(id);
        return plainToInstance(RegulatoryDetailsResponseDto, row, { excludeExtraneousValues: true });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update regulatory details' })
    @ApiBody({ type: UpdateRegulatoryDetailsRequestDto })
    @ApiResourceResponse(RegulatoryDetailsResponseDto, {
        description: 'Regulatory details updated successfully.',
    })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateRegulatoryDetailsRequestDto,
    ): Promise<RegulatoryDetailsResponseDto> {
        const updated = await this.regulatoryDetailsService.update(id, updateDto);
        return plainToInstance(RegulatoryDetailsResponseDto, updated, { excludeExtraneousValues: true });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete regulatory details' })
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
        await this.regulatoryDetailsService.remove(id);
    }
}
