import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ActivityType } from '@qc/shared/enums';
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('client_information_record_licensable_activities')
export class ClientInformationRecordLicensableActivityEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key to Client Information Records' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (clientRecord) => clientRecord.licensableActivities)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ enum: ActivityType, description: 'Type of activity' })
    @Column({
        type: 'enum',
        enum: ActivityType,
        enumName: 'activity_type_enum',
    })
    activityType: ActivityType;

    @ApiProperty({ description: 'True if this activity is selected for the client' })
    @Column({ type: 'boolean', default: false })
    isSelected: boolean;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;
}
