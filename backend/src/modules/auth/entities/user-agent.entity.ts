import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { DeviceEntity } from './device.entity';

@Entity('user_agents')
export class UserAgentEntity {
    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'Unique user agent identifier (UUID)',
    })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Full user agent string' })
    @Column({ type: 'text' })
    fullUserAgent: string;

    @ApiProperty({ description: 'Parsed user agent string (browser/OS/device type)' })
    @Column({ type: 'varchar', length: 255 })
    parsedUserAgent: string;

    @ApiProperty({ description: 'Browser name extracted from user agent' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    browser: string;

    @ApiProperty({ description: 'OS name extracted from user agent' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    os: string;

    @ApiProperty({ description: 'Device type extracted from user agent' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    deviceType: string;

    @OneToMany(() => DeviceEntity, (device) => device.userAgent)
    devices: DeviceEntity[];

    @ApiProperty({ description: 'Timestamp when the user agent was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the user agent was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted' })
    @DeleteDateColumn({ type: 'timestamp' })
    deletedAt: Date;
}
