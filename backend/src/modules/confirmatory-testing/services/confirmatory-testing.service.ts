import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import {
    CreateConfirmatoryTestingScheduleRequestDto,
    CreateYearlyTestRecordRequestDto,
    PaginationQueryDto,
    UpdateConfirmatoryTestingScheduleRequestDto,
    UpdateYearlyTestRecordRequestDto,
} from '@qc/shared/dto/backend';
import { PaginatedResult } from '@qc/modules/common';
import { ConfirmatoryTestingScheduleRepository, YearlyTestRecordRepository } from '../repositories';
import { ConfirmatoryTestingScheduleEntity, YearlyTestRecordEntity } from '../entities';
import { ProductService } from '@qc/modules/products/services/products.service';
import { TestingStatus, UserRole } from '@qc/shared/enums';
import { AuditLogService } from '@qc/modules/audit/services/audit-log.service';
import { AuditAction, AuditOutcome } from '@qc/modules/audit/enums';

interface ScheduleCreateOptions {
    createdBy?: string;
    yearlyTests?: CreateYearlyTestRecordRequestDto[];
}

interface ScheduleUpdateOptions {
    lastUpdatedBy?: string;
}

interface CheckIfDueResult {
    required: boolean;
    reason: string;
    schedule?: ConfirmatoryTestingScheduleEntity;
}

@Injectable()
export class ConfirmatoryTestingService {
    constructor(
        private readonly scheduleRepository: ConfirmatoryTestingScheduleRepository,
        private readonly yearlyTestRepository: YearlyTestRecordRepository,
        private readonly productService: ProductService,
        private readonly auditLogService: AuditLogService,
    ) {}

    async findAll(query: PaginationQueryDto, userId?: string, userRole?: string): Promise<PaginatedResult<ConfirmatoryTestingScheduleEntity>> {
        const { page = 1, limit = 10, search } = query;
        const offset = (page - 1) * limit;

        const qb = this.scheduleRepository
            .createQueryBuilder('schedule')
            .leftJoinAndSelect('schedule.yearlyTests', 'yearlyTests')
            .where('schedule.deletedAt IS NULL');

        if (search && search.trim().length > 0) {
            const like = `%${search.trim()}%`;
            qb.andWhere(
                'schedule.productNumber ILIKE :like OR schedule.productBrandName ILIKE :like OR schedule.din ILIKE :like OR schedule.npn ILIKE :like',
                { like },
            );
        }

        // Non-admin users only see schedules for products linked to their accessible clients
        if (userId && userRole && userRole !== UserRole.SYSTEM_ADMIN) {
            qb.andWhere(
                `schedule.productId IN (
                    SELECT cirp.product_id
                    FROM client_information_record_products cirp
                    WHERE cirp.client_information_record_id IN (
                        SELECT uca.client_information_record_id
                        FROM user_client_access uca
                        WHERE uca.user_id = :userId
                    )
                )`,
                { userId },
            );
        }

        qb.orderBy('schedule.productBrandName', 'ASC')
            .addOrderBy('yearlyTests.year', 'DESC')
            .skip(offset)
            .take(limit);

        const [items, totalCount] = await qb.getManyAndCount();

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    async findOne(id: string): Promise<ConfirmatoryTestingScheduleEntity> {
        const schedule = await this.scheduleRepository
            .createQueryBuilder('schedule')
            .leftJoinAndSelect('schedule.yearlyTests', 'yearlyTests')
            .where('schedule.id = :id', { id })
            .andWhere('schedule.deletedAt IS NULL')
            .orderBy('yearlyTests.year', 'DESC')
            .getOne();

        if (!schedule) {
            throw new NotFoundException(`Confirmatory testing schedule with ID "${id}" not found`);
        }

        return schedule;
    }

    async findByProductId(productId: string): Promise<ConfirmatoryTestingScheduleEntity | null> {
        const schedule = await this.scheduleRepository
            .createQueryBuilder('schedule')
            .leftJoinAndSelect('schedule.yearlyTests', 'yearlyTests')
            .where('schedule.productId = :productId', { productId })
            .andWhere('schedule.deletedAt IS NULL')
            .orderBy('yearlyTests.year', 'DESC')
            .getOne();

        return schedule ?? null;
    }

    async create(
        data: CreateConfirmatoryTestingScheduleRequestDto,
        options: ScheduleCreateOptions = {},
    ): Promise<ConfirmatoryTestingScheduleEntity> {
        // Ensure product exists before creating the schedule
        await this.productService.findOne(data.productId);

        try {
            const schedule = this.scheduleRepository.create({
                ...data,
                createdBy: options.createdBy,
                lastUpdatedBy: options.createdBy,
                yearlyTests: (options.yearlyTests || []).map((test) =>
                    this.yearlyTestRepository.create({
                        ...test,
                        scheduledDate: this.parseDate(test.scheduledDate),
                        testingCompleteDate: this.parseDate(test.testingCompleteDate),
                    }),
                ),
            });

            return await this.scheduleRepository.save<ConfirmatoryTestingScheduleEntity>(schedule);
        } catch (error: any) {
            if (error?.code === '23505') {
                throw new ConflictException('A confirmatory testing schedule already exists for this product');
            }
            throw error;
        }
    }

    async update(
        id: string,
        data: UpdateConfirmatoryTestingScheduleRequestDto,
        options: ScheduleUpdateOptions = {},
    ): Promise<ConfirmatoryTestingScheduleEntity> {
        const schedule = await this.findOne(id);

        Object.assign(schedule, data);

        if (data.isActive === true && data.disabledReason === undefined) {
            // Clear disabled reason when re-activating unless explicitly set
            schedule.disabledReason = null;
        }

        if (options.lastUpdatedBy) {
            schedule.lastUpdatedBy = options.lastUpdatedBy;
        }

        return await this.scheduleRepository.save<ConfirmatoryTestingScheduleEntity>(schedule);
    }

    async remove(id: string): Promise<void> {
        const schedule = await this.findOne(id);
        await this.scheduleRepository.softRemove(schedule);
    }

    async addYearlyTest(
        scheduleId: string,
        data: CreateYearlyTestRecordRequestDto,
        userId?: string | null,
        req?: Request,
    ): Promise<YearlyTestRecordEntity> {
        await this.findOne(scheduleId);

        try {
            const record = this.yearlyTestRepository.create({
                ...data,
                scheduleId,
                scheduledDate: this.parseDate(data.scheduledDate),
                testingCompleteDate: this.parseDate(data.testingCompleteDate),
            });

            const savedRecord = await this.yearlyTestRepository.save<YearlyTestRecordEntity>(record);

            // Create audit log for yearly test record creation
            await this.auditLogService.logUserAction(
                userId || '',
                'yearly_test_record',
                savedRecord.id,
                AuditAction.CONFIRMATORY_TESTING_YEARLY_TEST_CREATED,
                AuditOutcome.SUCCESS,
                {
                    scheduleId: savedRecord.scheduleId,
                    year: savedRecord.year,
                    scheduledDate: savedRecord.scheduledDate?.toISOString() || null,
                    lotNumber: savedRecord.lotNumber || null,
                    bulkLotNumber: savedRecord.bulkLotNumber || null,
                    testingStatus: savedRecord.testingStatus,
                    testingCompleteDate: savedRecord.testingCompleteDate?.toISOString() || null,
                    notes: savedRecord.notes || null,
                },
                req,
            );

            return savedRecord;
        } catch (error: any) {
            if (error?.code === '23505') {
                throw new ConflictException(
                    `A yearly test record for year ${data.year} already exists for this schedule`,
                );
            }
            throw error;
        }
    }

    async updateYearlyTest(
        scheduleId: string,
        recordId: string,
        data: UpdateYearlyTestRecordRequestDto,
        userId?: string | null,
        req?: Request,
    ): Promise<YearlyTestRecordEntity> {
        const record = await this.findYearlyTest(scheduleId, recordId);

        // Capture old values before update
        const oldValues = {
            year: record.year,
            scheduledDate: record.scheduledDate,
            lotNumber: record.lotNumber,
            bulkLotNumber: record.bulkLotNumber,
            testingStatus: record.testingStatus,
            testingCompleteDate: record.testingCompleteDate,
            notes: record.notes,
        };

        Object.assign(record, data);

        if (data.scheduledDate !== undefined) {
            record.scheduledDate = this.parseDate(data.scheduledDate);
        }

        if (data.testingCompleteDate !== undefined) {
            record.testingCompleteDate = this.parseDate(data.testingCompleteDate);
        }

        const savedRecord = await this.yearlyTestRepository.save<YearlyTestRecordEntity>(record);

        // Determine which fields changed
        const changedFields: string[] = [];
        const changes: Record<string, { old: any; new: any }> = {};

        if (oldValues.year !== savedRecord.year) {
            changedFields.push('year');
            changes.year = { old: oldValues.year, new: savedRecord.year };
        }
        if (
            (oldValues.scheduledDate?.getTime() || null) !==
            (savedRecord.scheduledDate?.getTime() || null)
        ) {
            changedFields.push('scheduledDate');
            changes.scheduledDate = {
                old: oldValues.scheduledDate?.toISOString() || null,
                new: savedRecord.scheduledDate?.toISOString() || null,
            };
        }
        if (oldValues.lotNumber !== savedRecord.lotNumber) {
            changedFields.push('lotNumber');
            changes.lotNumber = { old: oldValues.lotNumber, new: savedRecord.lotNumber };
        }
        if (oldValues.bulkLotNumber !== savedRecord.bulkLotNumber) {
            changedFields.push('bulkLotNumber');
            changes.bulkLotNumber = { old: oldValues.bulkLotNumber, new: savedRecord.bulkLotNumber };
        }
        if (oldValues.testingStatus !== savedRecord.testingStatus) {
            changedFields.push('testingStatus');
            changes.testingStatus = { old: oldValues.testingStatus, new: savedRecord.testingStatus };
        }
        if (
            (oldValues.testingCompleteDate?.getTime() || null) !==
            (savedRecord.testingCompleteDate?.getTime() || null)
        ) {
            changedFields.push('testingCompleteDate');
            changes.testingCompleteDate = {
                old: oldValues.testingCompleteDate?.toISOString() || null,
                new: savedRecord.testingCompleteDate?.toISOString() || null,
            };
        }
        if (oldValues.notes !== savedRecord.notes) {
            changedFields.push('notes');
            changes.notes = { old: oldValues.notes, new: savedRecord.notes };
        }

        // Create audit log for yearly test record update
        if (changedFields.length > 0) {
            await this.auditLogService.logUserAction(
                userId || '',
                'yearly_test_record',
                savedRecord.id,
                AuditAction.CONFIRMATORY_TESTING_YEARLY_TEST_UPDATED,
                AuditOutcome.SUCCESS,
                {
                    scheduleId: savedRecord.scheduleId,
                    changedFields,
                    changes,
                },
                req,
            );
        }

        return savedRecord;
    }

    async removeYearlyTest(
        scheduleId: string,
        recordId: string,
        userId?: string | null,
        req?: Request,
    ): Promise<void> {
        const record = await this.findYearlyTest(scheduleId, recordId);

        // Capture record data before deletion
        const recordData = {
            scheduleId: record.scheduleId,
            year: record.year,
            scheduledDate: record.scheduledDate?.toISOString() || null,
            lotNumber: record.lotNumber || null,
            bulkLotNumber: record.bulkLotNumber || null,
            testingStatus: record.testingStatus,
            testingCompleteDate: record.testingCompleteDate?.toISOString() || null,
            notes: record.notes || null,
        };

        await this.yearlyTestRepository.softRemove(record);

        // Create audit log for yearly test record deletion
        await this.auditLogService.logUserAction(
            userId || '',
            'yearly_test_record',
            recordId,
            AuditAction.CONFIRMATORY_TESTING_YEARLY_TEST_DELETED,
            AuditOutcome.SUCCESS,
            recordData,
            req,
        );
    }

    async checkIfDue(productId: string): Promise<CheckIfDueResult> {
        const schedule = await this.findByProductId(productId);

        if (!schedule) {
            return {
                required: false,
                reason: 'No confirmatory testing schedule configured for this product',
            };
        }

        if (!schedule.isActive) {
            return {
                required: false,
                reason: schedule.disabledReason || 'Confirmatory testing schedule is currently disabled',
                schedule,
            };
        }

        const currentYear = new Date().getFullYear();
        const yearlyTest = (schedule.yearlyTests || []).find((test) => test.year === currentYear);

        if (!yearlyTest) {
            return {
                required: true,
                reason: `No confirmatory testing record found for ${currentYear}`,
                schedule,
            };
        }

        switch (yearlyTest.testingStatus) {
            case TestingStatus.COMPLETE:
                return {
                    required: false,
                    reason: 'Confirmatory testing is complete for the current year',
                    schedule,
                };
            case TestingStatus.IN_PROGRESS:
            case TestingStatus.SCHEDULED:
                return {
                    required: true,
                    reason: 'Confirmatory testing is in progress and requires monitoring',
                    schedule,
                };
            case TestingStatus.TBD:
                return {
                    required: true,
                    reason: 'Confirmatory testing details are TBD for the current year',
                    schedule,
                };
            case TestingStatus.NOT_SCHEDULED:
            default:
                return {
                    required: true,
                    reason: 'Confirmatory testing has not been scheduled for the current year',
                    schedule,
                };
        }
    }

    private async findYearlyTest(
        scheduleId: string,
        recordId: string,
    ): Promise<YearlyTestRecordEntity> {
        const record = await this.yearlyTestRepository
            .createQueryBuilder('yearlyTest')
            .where('yearlyTest.id = :recordId', { recordId })
            .andWhere('yearlyTest.scheduleId = :scheduleId', { scheduleId })
            .andWhere('yearlyTest.deletedAt IS NULL')
            .getOne();

        if (!record) {
            throw new NotFoundException(
                `Yearly confirmatory testing record with ID "${recordId}" not found for schedule "${scheduleId}"`,
            );
        }

        return record;
    }

    private parseDate(date?: string | Date | null): Date | null {
        if (!date) {
            return null;
        }

        if (date instanceof Date) {
            return date;
        }

        const parsed = new Date(date);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
}

