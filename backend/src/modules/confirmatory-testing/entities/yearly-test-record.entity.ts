import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ConfirmatoryTestingScheduleEntity } from './confirmatory-testing-schedule.entity';
import { TestingStatus } from '@qc/shared/enums';

@Entity('confirmatory_testing_yearly_tests')
@Index('idx_confirmatory_testing_yearly_tests_schedule_year', ['scheduleId', 'year'], { unique: true })
export class YearlyTestRecordEntity {
    @ApiProperty({ description: 'Unique identifier for the yearly test record' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key reference to the confirmatory testing schedule' })
    @Column({ type: 'uuid', name: 'schedule_id' })
    scheduleId: string;

    @ManyToOne(() => ConfirmatoryTestingScheduleEntity, (schedule) => schedule.yearlyTests, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'schedule_id' })
    schedule: ConfirmatoryTestingScheduleEntity;

    @ApiProperty({ description: 'Year the confirmatory test is scheduled for' })
    @Column({ type: 'int', name: 'year' })
    year: number;

    @ApiProperty({ description: 'Date when the test is scheduled', required: false })
    @Column({ type: 'timestamp with time zone', nullable: true, name: 'scheduled_date' })
    scheduledDate?: Date | null;

    @ApiProperty({ description: 'Lot number for the specified year', required: false })
    @Column({ type: 'varchar', length: 150, nullable: true, name: 'lot_number' })
    lotNumber?: string;

    @ApiProperty({ description: 'Bulk lot number for the specified year', required: false })
    @Column({ type: 'varchar', length: 150, nullable: true, name: 'bulk_lot_number' })
    bulkLotNumber?: string;

    @ApiProperty({ description: 'Current testing status for that year' })
    @Column({ type: 'enum', enum: TestingStatus, name: 'testing_status' })
    testingStatus: TestingStatus;

    @ApiProperty({ description: 'Date when testing was completed', required: false })
    @Column({ type: 'timestamp with time zone', nullable: true, name: 'testing_complete_date' })
    testingCompleteDate?: Date | null;

    @ApiProperty({ description: 'Additional notes for the yearly test', required: false })
    @Column({ type: 'text', nullable: true, name: 'notes' })
    notes?: string;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp with time zone', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp with time zone', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was soft-deleted', required: false })
    @DeleteDateColumn({ type: 'timestamp with time zone', name: 'deleted_at' })
    deletedAt: Date | null;
}

