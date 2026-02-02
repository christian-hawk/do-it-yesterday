import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import { YearlyTestRecordEntity } from './yearly-test-record.entity';

@Entity('confirmatory_testing_reminder_log')
@Unique('UQ_reminder_log_dedup', ['yearlyTestId', 'notificationType', 'sentDate'])
export class ReminderNotificationLogEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'yearly_test_id' })
    yearlyTestId: string;

    @ManyToOne(() => YearlyTestRecordEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'yearly_test_id' })
    yearlyTest: YearlyTestRecordEntity;

    @Column({ type: 'varchar', length: 100, name: 'notification_type' })
    notificationType: string;

    @Column({ type: 'date', name: 'sent_date' })
    sentDate: string;

    @CreateDateColumn({ type: 'timestamp with time zone', name: 'created_at' })
    createdAt: Date;
}
