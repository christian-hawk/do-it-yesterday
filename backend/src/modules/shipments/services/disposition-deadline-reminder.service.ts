import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, Not, LessThan } from 'typeorm';
import { ShipmentEntity } from '../entities/shipment.entity';
import { ShipmentAssigneeEntity } from '../entities/shipment-assignee.entity';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';

@Injectable()
export class DispositionDeadlineReminderService {
    private readonly logger = new Logger(DispositionDeadlineReminderService.name);

    constructor(
        @InjectRepository(ShipmentEntity)
        private readonly shipmentRepository: Repository<ShipmentEntity>,
        @InjectRepository(ShipmentAssigneeEntity)
        private readonly assigneeRepository: Repository<ShipmentAssigneeEntity>,
        private readonly notificationService: NotificationService,
    ) {}

    /**
     * Daily check at 8 AM on weekdays for overdue disposition deadlines.
     * Sends notifications to all assignees of overdue shipments.
     */
    @Cron('0 8 * * 1-5')
    async checkOverdueDispositions(): Promise<void> {
        this.logger.log('Checking for overdue disposition deadlines...');

        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayStr = this.formatDate(today);

            // Find shipments where either predicted release date is past and no release date set
            const overdueShipments = await this.shipmentRepository
                .createQueryBuilder('s')
                .where('s.release_date IS NULL')
                .andWhere('s.deleted_at IS NULL')
                .andWhere(
                    '(s.predicted_release_no_lab < :today OR s.predicted_release_with_lab < :today)',
                    { today: todayStr },
                )
                .andWhere("(s.project_status IS NULL OR s.project_status NOT IN ('Completed', 'Released'))")
                .getMany();

            this.logger.log(`Found ${overdueShipments.length} overdue shipments`);

            let notificationsSent = 0;

            for (const shipment of overdueShipments) {
                // Check dedup: see if we already sent a PROJECT_OVERDUE notification for this shipment today
                const alreadySent = await this.hasNotificationBeenSentToday(shipment.id, todayStr);
                if (alreadySent) continue;

                const assignees = await this.assigneeRepository.find({
                    where: { shipmentId: shipment.id } as any,
                });

                if (!assignees.length) continue;

                const ref = shipment.shipmentRef || shipment.id.slice(0, 8);
                const title = `Disposition overdue: ${ref}`;
                const message = this.buildOverdueMessage(shipment, today);

                for (const assignee of assignees) {
                    try {
                        await this.notificationService.create({
                            userId: assignee.userId,
                            type: NotificationType.PROJECT_OVERDUE,
                            category: NotificationCategory.PROJECT_LIFECYCLE,
                            priority: NotificationPriority.URGENT,
                            title,
                            message,
                            metadata: {
                                shipmentId: shipment.id,
                                shipmentRef: ref,
                            },
                            actionUrl: `/release/${shipment.id}`,
                            relatedEntityId: shipment.id,
                            relatedEntityType: 'shipment',
                        });
                        notificationsSent++;
                    } catch (error) {
                        this.logger.warn(`Failed to send overdue notification to user ${assignee.userId}: ${error}`);
                    }
                }
            }

            this.logger.log(`Disposition deadline check completed. Sent ${notificationsSent} notifications.`);
        } catch (error) {
            this.logger.error('Error checking overdue dispositions:', error);
        }
    }

    private buildOverdueMessage(shipment: ShipmentEntity, today: Date): string {
        const parts: string[] = [];

        if (shipment.predictedReleaseNoLab && new Date(shipment.predictedReleaseNoLab) < today) {
            const days = Math.floor((today.getTime() - new Date(shipment.predictedReleaseNoLab).getTime()) / (1000 * 60 * 60 * 24));
            parts.push(`Predicted release (no lab) was ${days} day(s) ago`);
        }
        if (shipment.predictedReleaseWithLab && new Date(shipment.predictedReleaseWithLab) < today) {
            const days = Math.floor((today.getTime() - new Date(shipment.predictedReleaseWithLab).getTime()) / (1000 * 60 * 60 * 24));
            parts.push(`Predicted release (with lab) was ${days} day(s) ago`);
        }

        return parts.length > 0
            ? `${parts.join('. ')}. Please update the disposition status.`
            : 'Disposition predicted release date has passed. Please update the disposition status.';
    }

    /**
     * Dedup: Check if a PROJECT_OVERDUE notification was already created for this shipment today
     */
    private async hasNotificationBeenSentToday(shipmentId: string, todayStr: string): Promise<boolean> {
        const result = await this.shipmentRepository.manager.query(
            `SELECT 1 FROM notifications
             WHERE related_entity_id = $1
             AND type = $2
             AND created_at::date = $3::date
             LIMIT 1`,
            [shipmentId, NotificationType.PROJECT_OVERDUE, todayStr],
        );
        return result.length > 0;
    }

    private formatDate(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
}
