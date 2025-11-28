import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { PdfTemplateEntity } from '../entities/pdf-template.entity';
import { TemplateLoaderService, TemplateConfig } from './template-loader.service';

@Injectable()
export class PdfTemplateService {
    private readonly logger = new Logger(PdfTemplateService.name);

    constructor(
        @InjectRepository(PdfTemplateEntity)
        private readonly pdfTemplateRepository: Repository<PdfTemplateEntity>,
        private readonly templateLoaderService: TemplateLoaderService,
    ) {}

    /**
     * Get active template for a customer and template type
     */
    async getTemplateForCustomer(customerId: string, templateType: string): Promise<PdfTemplateEntity> {
        const template = await this.pdfTemplateRepository.findOne({
            where: {
                customerId,
                templateType,
                isActive: true,
            },
        });

        if (!template) {
            this.logger.warn(`No template found for customer ${customerId} and type ${templateType}, using default`);
            // Try to get default template
            return this.getDefaultTemplate(templateType);
        }

        return template;
    }

    /**
     * Get default template (customer_id = NULL)
     */
    async getDefaultTemplate(templateType: string): Promise<PdfTemplateEntity> {
        const template = await this.pdfTemplateRepository.findOne({
            where: {
                customerId: IsNull(),
                templateType,
                isActive: true,
            },
        });

        if (!template) {
            throw new NotFoundException(`No default template found for type: ${templateType}`);
        }

        return template;
    }

    /**
     * Load template config from file system
     */
    async loadTemplateConfig(template: PdfTemplateEntity): Promise<TemplateConfig> {
        return this.templateLoaderService.loadTemplateConfig(template.configPath);
    }

    /**
     * Load HTML template from file system
     */
    async loadHtmlTemplate(template: PdfTemplateEntity): Promise<string> {
        return this.templateLoaderService.loadHtmlTemplate(template.htmlTemplatePath);
    }

    /**
     * Create a new PDF template
     */
    async createTemplate(data: Partial<PdfTemplateEntity>): Promise<PdfTemplateEntity> {
        // Validate that files exist
        if (data.htmlTemplatePath) {
            await this.templateLoaderService.loadHtmlTemplate(data.htmlTemplatePath);
        }
        if (data.configPath) {
            await this.templateLoaderService.loadTemplateConfig(data.configPath);
        }

        const template = this.pdfTemplateRepository.create(data);
        return this.pdfTemplateRepository.save(template);
    }

    /**
     * Update an existing template
     */
    async updateTemplate(id: string, data: Partial<PdfTemplateEntity>): Promise<PdfTemplateEntity> {
        const template = await this.pdfTemplateRepository.findOne({ where: { id } });
        
        if (!template) {
            throw new NotFoundException(`Template with ID ${id} not found`);
        }

        // Validate new files if provided
        if (data.htmlTemplatePath) {
            await this.templateLoaderService.loadHtmlTemplate(data.htmlTemplatePath);
        }
        if (data.configPath) {
            await this.templateLoaderService.loadTemplateConfig(data.configPath);
        }

        Object.assign(template, data);
        return this.pdfTemplateRepository.save(template);
    }

    /**
     * Get all templates for a customer
     */
    async getTemplatesForCustomer(customerId: string): Promise<PdfTemplateEntity[]> {
        return this.pdfTemplateRepository.find({
            where: { customerId },
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Get all templates
     */
    async getAllTemplates(): Promise<PdfTemplateEntity[]> {
        return this.pdfTemplateRepository.find({
            order: { customerId: 'ASC', templateType: 'ASC', createdAt: 'DESC' },
        });
    }

    /**
     * Delete a template
     */
    async deleteTemplate(id: string): Promise<void> {
        const result = await this.pdfTemplateRepository.delete(id);
        
        if (result.affected === 0) {
            throw new NotFoundException(`Template with ID ${id} not found`);
        }
    }

    /**
     * Deactivate a template
     */
    async deactivateTemplate(id: string): Promise<PdfTemplateEntity> {
        const template = await this.pdfTemplateRepository.findOne({ where: { id } });
        
        if (!template) {
            throw new NotFoundException(`Template with ID ${id} not found`);
        }

        template.isActive = false;
        return this.pdfTemplateRepository.save(template);
    }

    /**
     * Activate a template (and deactivate others for same customer/type)
     */
    async activateTemplate(id: string): Promise<PdfTemplateEntity> {
        const template = await this.pdfTemplateRepository.findOne({ where: { id } });
        
        if (!template) {
            throw new NotFoundException(`Template with ID ${id} not found`);
        }

        // Deactivate other templates for same customer and type
        await this.pdfTemplateRepository.update(
            {
                customerId: template.customerId === null ? IsNull() : template.customerId,
                templateType: template.templateType,
                isActive: true,
            },
            { isActive: false },
        );

        // Activate this template
        template.isActive = true;
        return this.pdfTemplateRepository.save(template);
    }
}
