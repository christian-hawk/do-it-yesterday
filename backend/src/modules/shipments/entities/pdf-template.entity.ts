import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity('pdf_templates')
export class PdfTemplateEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Customer/Client ID from client_information_records. NULL for default templates.' })
    @Column({ type: 'uuid', name: 'customer_id', nullable: true })
    customerId: string | null;

    @ApiProperty({ description: 'Template type (e.g., TEST_REQUEST, SAMPLE_REQUEST)' })
    @Column({ type: 'varchar', length: 100, name: 'template_type' })
    templateType: string;

    @ApiProperty({ description: 'Template name/identifier' })
    @Column({ type: 'varchar', length: 255, name: 'template_name' })
    templateName: string;

    @ApiProperty({ description: 'Path to HTML template file relative to templates folder' })
    @Column({ type: 'text', name: 'html_template_path' })
    htmlTemplatePath: string;

    @ApiProperty({ description: 'Path to JSON config file relative to templates folder' })
    @Column({ type: 'text', name: 'config_path' })
    configPath: string;

    @ApiProperty({ description: 'Template version for tracking changes' })
    @Column({ type: 'varchar', length: 50, default: '1.0.0' })
    version: string;

    @ApiProperty({ description: 'Whether this template is active' })
    @Column({ type: 'boolean', default: true, name: 'is_active' })
    isActive: boolean;

    @ApiProperty({ description: 'Template description' })
    @Column({ type: 'text', nullable: true })
    description: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
}
