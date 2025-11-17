import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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
import { TestingStatus } from '@qc/shared/enums';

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
    ) {}

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ConfirmatoryTestingScheduleEntity>> {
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
    ): Promise<YearlyTestRecordEntity> {
        await this.findOne(scheduleId);

        try {
            const record = this.yearlyTestRepository.create({
                ...data,
                scheduleId,
                scheduledDate: this.parseDate(data.scheduledDate),
                testingCompleteDate: this.parseDate(data.testingCompleteDate),
            });

            return await this.yearlyTestRepository.save<YearlyTestRecordEntity>(record);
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
    ): Promise<YearlyTestRecordEntity> {
        const record = await this.findYearlyTest(scheduleId, recordId);
        Object.assign(record, data);

        if (data.scheduledDate !== undefined) {
            record.scheduledDate = this.parseDate(data.scheduledDate);
        }

        if (data.testingCompleteDate !== undefined) {
            record.testingCompleteDate = this.parseDate(data.testingCompleteDate);
        }

        return await this.yearlyTestRepository.save<YearlyTestRecordEntity>(record);
    }

    async removeYearlyTest(scheduleId: string, recordId: string): Promise<void> {
        const record = await this.findYearlyTest(scheduleId, recordId);
        await this.yearlyTestRepository.softRemove(record);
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

