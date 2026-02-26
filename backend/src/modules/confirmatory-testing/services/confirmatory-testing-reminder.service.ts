import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfirmatoryTestingScheduleEntity } from '../entities/confirmatory-testing-schedule.entity';
import { YearlyTestRecordEntity } from '../entities/yearly-test-record.entity';
import { ReminderNotificationLogEntity } from '../entities/reminder-notification-log.entity';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';
import { RbacService } from '@qc/modules/rbac/services/rbac.service';
import { UserRole } from '@qc/shared/enums';
import { TestingStatus } from '@qc/shared/enums';

@Injectable()
export class ConfirmatoryTestingReminderService {
    private readonly logger = new Logger(ConfirmatoryTestingReminderService.name);

    constructor(
        @InjectRepository(ConfirmatoryTestingScheduleEntity)
        private readonly scheduleRepository: Repository<ConfirmatoryTestingScheduleEntity>,
        @InjectRepository(YearlyTestRecordEntity)
        private readonly yearlyTestRepository: Repository<YearlyTestRecordEntity>,
        @InjectRepository(ReminderNotificationLogEntity)
        private readonly reminderLogRepository: Repository<ReminderNotificationLogEntity>,
        private readonly notificationService: NotificationService,
        private readonly rbacService: RbacService,
    ) {}

    /**
     * Runs every 5 minutes to check for upcoming confirmatory tests
     * Sends notifications at 30 days, 7 days, and on the day of scheduled tests
     */
    @Cron('*/5 * * * *')
    async checkUpcomingTests(): Promise<void> {
        this.logger.log('Checking for upcoming confirmatory tests...');

        try {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const in30Days = new Date(today);
            in30Days.setDate(in30Days.getDate() + 30);
            const in7Days = new Date(today);
            in7Days.setDate(in7Days.getDate() + 7);

            // Find all active schedules with yearly tests that have scheduled dates
            const schedules = await this.scheduleRepository
                .createQueryBuilder('schedule')
                .leftJoinAndSelect('schedule.yearlyTests', 'yearlyTests')
                .where('schedule.isActive = :isActive', { isActive: true })
                .andWhere('schedule.deletedAt IS NULL')
                .andWhere('yearlyTests.scheduledDate IS NOT NULL')
                .andWhere('yearlyTests.testingStatus IN (:...statuses)', {
                    statuses: [TestingStatus.SCHEDULED, TestingStatus.IN_PROGRESS, TestingStatus.TBD],
                })
                .andWhere('yearlyTests.deletedAt IS NULL')
                .getMany();

            this.logger.debug(`Found ${schedules.length} active schedules with scheduled tests`);

            const todayStr = this.formatDate(today);
            let notificationsSent = 0;

            for (const schedule of schedules) {
                for (const yearlyTest of schedule.yearlyTests || []) {
                    if (!yearlyTest.scheduledDate) {
                        continue;
                    }

                    const scheduledDate = new Date(yearlyTest.scheduledDate);
                    const scheduledDateOnly = new Date(
                        scheduledDate.getFullYear(),
                        scheduledDate.getMonth(),
                        scheduledDate.getDate(),
                    );

                    // Skip if already completed
                    if (yearlyTest.testingStatus === TestingStatus.COMPLETE) {
                        continue;
                    }

                    // Check if overdue (past scheduled date)
                    if (scheduledDateOnly < today) {
                        if (await this.hasNotificationBeenSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_OVERDUE, todayStr)) {
                            continue;
                        }
                        await this.sendOverdueNotification(schedule, yearlyTest);
                        await this.recordNotificationSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_OVERDUE, todayStr);
                        notificationsSent++;
                        continue;
                    }

                    // Check if due today
                    if (this.isSameDay(scheduledDateOnly, today)) {
                        if (await this.hasNotificationBeenSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_DUE_TODAY, todayStr)) {
                            continue;
                        }
                        await this.sendDueTodayNotification(schedule, yearlyTest);
                        await this.recordNotificationSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_DUE_TODAY, todayStr);
                        notificationsSent++;
                        continue;
                    }

                    // Check if due in 7 days
                    if (this.isSameDay(scheduledDateOnly, in7Days)) {
                        if (await this.hasNotificationBeenSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_DUE_7_DAYS, todayStr)) {
                            continue;
                        }
                        await this.sendDueIn7DaysNotification(schedule, yearlyTest);
                        await this.recordNotificationSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_DUE_7_DAYS, todayStr);
                        notificationsSent++;
                        continue;
                    }

                    // Check if due in 30 days
                    if (this.isSameDay(scheduledDateOnly, in30Days)) {
                        if (await this.hasNotificationBeenSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_DUE_30_DAYS, todayStr)) {
                            continue;
                        }
                        await this.sendDueIn30DaysNotification(schedule, yearlyTest);
                        await this.recordNotificationSent(yearlyTest.id, NotificationType.CONFIRMATORY_TESTING_DUE_30_DAYS, todayStr);
                        notificationsSent++;
                    }
                }
            }

            this.logger.log(`Confirmatory testing reminder check completed. Sent ${notificationsSent} notifications.`);
        } catch (error) {
            this.logger.error('Error checking upcoming confirmatory tests:', error);
        }
    }

    /**
     * Sends notification to QC Officers and System Administrators
     */
    private async sendNotificationToRelevantUsers(
        schedule: ConfirmatoryTestingScheduleEntity,
        yearlyTest: YearlyTestRecordEntity,
        notificationType: NotificationType,
        priority: NotificationPriority,
        title: string,
        message: string,
    ): Promise<void> {
        try {
            // Get QC Officers and System Administrators
            const qcOfficers = await this.rbacService.getUsersByRole(UserRole.QC_OFFICER);
            const systemAdmins = await this.rbacService.getUsersByRole(UserRole.SYSTEM_ADMIN);

            const usersToNotify = [...qcOfficers, ...systemAdmins];

            // Remove duplicates based on user ID
            const uniqueUsers = Array.from(new Map(usersToNotify.map((user) => [user.id, user])).values());

            this.logger.debug(`Sending notifications to ${uniqueUsers.length} users for schedule ${schedule.id}`);

            for (const user of uniqueUsers) {
                try {
                    await this.notificationService.create({
                        userId: user.id,
                        type: notificationType,
                        category: NotificationCategory.DEVIATION_COMPLIANCE,
                        priority,
                        title,
                        message,
                        metadata: {
                            scheduleId: schedule.id,
                            yearlyTestId: yearlyTest.id,
                            productId: schedule.productId,
                            productNumber: schedule.productNumber,
                            productBrandName: schedule.productBrandName,
                            year: yearlyTest.year,
                            scheduledDate: yearlyTest.scheduledDate?.toISOString(),
                        },
                        actionUrl: `/reports/confirmatory-testing?scheduleId=${schedule.id}`,
                        relatedEntityId: schedule.id,
                        relatedEntityType: 'confirmatory-testing-schedule',
                    });
                } catch (error) {
                    this.logger.error(`Failed to send notification to user ${user.id}:`, error);
                }
            }
        } catch (error) {
            this.logger.error('Error sending notifications to users:', error);
        }
    }

    private async sendDueIn30DaysNotification(
        schedule: ConfirmatoryTestingScheduleEntity,
        yearlyTest: YearlyTestRecordEntity,
    ): Promise<void> {
        const scheduledDate = yearlyTest.scheduledDate
            ? new Date(yearlyTest.scheduledDate).toLocaleDateString()
            : 'TBD';
        const title = `Confirmatory Testing Due in 30 Days - ${schedule.productNumber}`;
        const message = `Confirmatory testing for ${schedule.productBrandName} (${schedule.productNumber}) is scheduled for ${scheduledDate} (Year ${yearlyTest.year}). Please prepare accordingly.`;

        await this.sendNotificationToRelevantUsers(
            schedule,
            yearlyTest,
            NotificationType.CONFIRMATORY_TESTING_DUE_30_DAYS,
            NotificationPriority.NORMAL,
            title,
            message,
        );
    }

    private async sendDueIn7DaysNotification(
        schedule: ConfirmatoryTestingScheduleEntity,
        yearlyTest: YearlyTestRecordEntity,
    ): Promise<void> {
        const scheduledDate = yearlyTest.scheduledDate
            ? new Date(yearlyTest.scheduledDate).toLocaleDateString()
            : 'TBD';
        const title = `Confirmatory Testing Due in 7 Days - ${schedule.productNumber}`;
        const message = `Confirmatory testing for ${schedule.productBrandName} (${schedule.productNumber}) is scheduled for ${scheduledDate} (Year ${yearlyTest.year}). Please ensure all preparations are in place.`;

        await this.sendNotificationToRelevantUsers(
            schedule,
            yearlyTest,
            NotificationType.CONFIRMATORY_TESTING_DUE_7_DAYS,
            NotificationPriority.HIGH,
            title,
            message,
        );
    }

    private async sendDueTodayNotification(
        schedule: ConfirmatoryTestingScheduleEntity,
        yearlyTest: YearlyTestRecordEntity,
    ): Promise<void> {
        const title = `Confirmatory Testing Due Today - ${schedule.productNumber}`;
        const message = `Confirmatory testing for ${schedule.productBrandName} (${schedule.productNumber}) is scheduled for TODAY (Year ${yearlyTest.year}). Please ensure testing is completed.`;

        await this.sendNotificationToRelevantUsers(
            schedule,
            yearlyTest,
            NotificationType.CONFIRMATORY_TESTING_DUE_TODAY,
            NotificationPriority.URGENT,
            title,
            message,
        );
    }

    private async sendOverdueNotification(
        schedule: ConfirmatoryTestingScheduleEntity,
        yearlyTest: YearlyTestRecordEntity,
    ): Promise<void> {
        const scheduledDate = yearlyTest.scheduledDate
            ? new Date(yearlyTest.scheduledDate).toLocaleDateString()
            : 'TBD';
        const daysOverdue = Math.floor(
            (new Date().getTime() - new Date(yearlyTest.scheduledDate!).getTime()) / (1000 * 60 * 60 * 24),
        );
        const title = `⚠️ Confirmatory Testing Overdue - ${schedule.productNumber}`;
        const message = `Confirmatory testing for ${schedule.productBrandName} (${schedule.productNumber}) was scheduled for ${scheduledDate} (Year ${yearlyTest.year}) and is now ${daysOverdue} day(s) overdue. Immediate action required.`;

        await this.sendNotificationToRelevantUsers(
            schedule,
            yearlyTest,
            NotificationType.CONFIRMATORY_TESTING_OVERDUE,
            NotificationPriority.URGENT,
            title,
            message,
        );
    }

    private async hasNotificationBeenSent(
        yearlyTestId: string,
        notificationType: NotificationType,
        sentDate: string,
    ): Promise<boolean> {
        const existing = await this.reminderLogRepository.findOne({
            where: { yearlyTestId, notificationType, sentDate },
        });
        return !!existing;
    }

    private async recordNotificationSent(
        yearlyTestId: string,
        notificationType: NotificationType,
        sentDate: string,
    ): Promise<void> {
        try {
            await this.reminderLogRepository.save({
                yearlyTestId,
                notificationType,
                sentDate,
            });
        } catch (error: any) {
            // Unique constraint violation (23505) means already recorded — safe to ignore
            if (error?.code !== '23505') {
                throw error;
            }
        }
    }

    private formatDate(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    private isSameDay(date1: Date, date2: Date): boolean {
        return (
            date1.getFullYear() === date2.getFullYear() &&
            date1.getMonth() === date2.getMonth() &&
            date1.getDate() === date2.getDate()
        );
    }
}

