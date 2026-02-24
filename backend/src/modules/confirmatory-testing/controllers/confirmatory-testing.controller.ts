import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
    ConfirmatoryTestingScheduleResponseDto,
    CreateConfirmatoryTestingScheduleRequestDto,
    CreateYearlyTestRecordRequestDto,
    PaginationQueryDto,
    UpdateConfirmatoryTestingScheduleRequestDto,
    UpdateYearlyTestRecordRequestDto,
    YearlyTestRecordResponseDto,
} from '@qc/shared/dto/backend';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { CaslAbilityGuard, CaslAction, CheckAbilities } from '@qc/modules/casl';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';
import { ConfirmatoryTestingService } from '../services';
import { GetCurrentUser } from '@qc/modules/auth';
import { UserBasicInfo } from '@qc/modules/users';
import { RbacSubjects } from '@qc/modules/rbac/permissions/rbac-permissions';

@ApiTags('Confirmatory Testing')
@Controller('confirmatory-testing')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class ConfirmatoryTestingController {
    constructor(private readonly confirmatoryTestingService: ConfirmatoryTestingService) {}

    @Get()
    @ApiOperation({ summary: 'List confirmatory testing schedules' })
    @ApiPaginatedResponse(ConfirmatoryTestingScheduleResponseDto, {
        description: 'Confirmatory testing schedules retrieved successfully',
    })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.PRODUCTS })
    async findAll(@Query() query: PaginationQueryDto, @GetCurrentUser() user: UserBasicInfo) {
        const schedules = await this.confirmatoryTestingService.findAll(query, user.id, user.role);
        return {
            ...schedules,
            items: schedules.items.map((schedule) =>
                plainToInstance(ConfirmatoryTestingScheduleResponseDto, schedule, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get confirmatory testing schedule by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ConfirmatoryTestingScheduleResponseDto)
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.PRODUCTS })
    async findOne(@Param('id', ParseUUIDPipe) id: string) {
        const schedule = await this.confirmatoryTestingService.findOne(id);
        return plainToInstance(ConfirmatoryTestingScheduleResponseDto, schedule, {
            excludeExtraneousValues: true,
        });
    }

    @Post()
    @ApiOperation({ summary: 'Create confirmatory testing schedule' })
    @ApiBody({ type: CreateConfirmatoryTestingScheduleRequestDto })
    @ApiResourceResponse(ConfirmatoryTestingScheduleResponseDto, { status: 201 })
    @CheckAbilities({ action: CaslAction.Create, subject: RbacSubjects.PRODUCTS })
    async create(
        @Body() body: CreateConfirmatoryTestingScheduleRequestDto,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ) {
        const schedule = await this.confirmatoryTestingService.create(body, {
            createdBy: currentUser?.email,
        });

        return plainToInstance(ConfirmatoryTestingScheduleResponseDto, schedule, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update confirmatory testing schedule' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateConfirmatoryTestingScheduleRequestDto })
    @ApiResourceResponse(ConfirmatoryTestingScheduleResponseDto)
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.PRODUCTS })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: UpdateConfirmatoryTestingScheduleRequestDto,
        @GetCurrentUser() currentUser: UserBasicInfo,
    ) {
        const schedule = await this.confirmatoryTestingService.update(id, body, {
            lastUpdatedBy: currentUser?.email,
        });

        return plainToInstance(ConfirmatoryTestingScheduleResponseDto, schedule, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete confirmatory testing schedule' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 204, description: 'Schedule deleted successfully' })
    @CheckAbilities({ action: CaslAction.Delete, subject: RbacSubjects.PRODUCTS })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.confirmatoryTestingService.remove(id);
    }

    @Post(':id/yearly-tests')
    @ApiOperation({ summary: 'Add yearly confirmatory test record' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: CreateYearlyTestRecordRequestDto })
    @ApiResourceResponse(YearlyTestRecordResponseDto, { status: 201 })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.PRODUCTS })
    async addYearlyTest(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: CreateYearlyTestRecordRequestDto,
        @GetCurrentUser() currentUser: UserBasicInfo,
        @Req() req: Request,
    ) {
        const record = await this.confirmatoryTestingService.addYearlyTest(
            id,
            body,
            currentUser?.id,
            req,
        );
        return plainToInstance(YearlyTestRecordResponseDto, record, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id/yearly-tests/:testId')
    @ApiOperation({ summary: 'Update yearly confirmatory test record' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'testId', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateYearlyTestRecordRequestDto })
    @ApiResourceResponse(YearlyTestRecordResponseDto)
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.PRODUCTS })
    async updateYearlyTest(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('testId', ParseUUIDPipe) testId: string,
        @Body() body: UpdateYearlyTestRecordRequestDto,
        @GetCurrentUser() currentUser: UserBasicInfo,
        @Req() req: Request,
    ) {
        const record = await this.confirmatoryTestingService.updateYearlyTest(
            id,
            testId,
            body,
            currentUser?.id,
            req,
        );
        return plainToInstance(YearlyTestRecordResponseDto, record, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id/yearly-tests/:testId')
    @ApiOperation({ summary: 'Delete yearly confirmatory test record' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'testId', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 204, description: 'Yearly test record deleted successfully' })
    @CheckAbilities({ action: CaslAction.Update, subject: RbacSubjects.PRODUCTS })
    async removeYearlyTest(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('testId', ParseUUIDPipe) testId: string,
        @GetCurrentUser() currentUser: UserBasicInfo,
        @Req() req: Request,
    ): Promise<void> {
        await this.confirmatoryTestingService.removeYearlyTest(id, testId, currentUser?.id, req);
    }

    @Get('check/:productId')
    @ApiOperation({ summary: 'Determine if confirmatory testing is due for a product' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.PRODUCTS })
    async checkIfDue(@Param('productId', ParseUUIDPipe) productId: string) {
        const result = await this.confirmatoryTestingService.checkIfDue(productId);
        return {
            ...result,
            schedule: result.schedule
                ? plainToInstance(ConfirmatoryTestingScheduleResponseDto, result.schedule, {
                      excludeExtraneousValues: true,
                  })
                : undefined,
        };
    }
}

