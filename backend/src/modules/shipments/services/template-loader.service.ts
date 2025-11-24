import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';

export interface TemplateConfig {
    templateId: string;
    templateName: string;
    version: string;
    fields: TemplateField[];
    pdfConfig: {
        format: string;
        margin: {
            top: string;
            right: string;
            bottom: string;
            left: string;
        };
    };
}

export interface TemplateField {
    name: string;
    label: string;
    type: 'text' | 'textarea' | 'dropdown' | 'date' | 'number';
    required: boolean;
    readonly?: boolean;
    source?: string; // For dynamic data sources like 'products', 'tester-organizations'
    options?: Array<{ label: string; value: string }>; // For static dropdown options
    description?: string;
}

@Injectable()
export class TemplateLoaderService {
    private readonly logger = new Logger(TemplateLoaderService.name);
    private readonly templatesBasePath: string;

    constructor() {
        const isProduction = process.env.NODE_ENV === 'production';

        if (isProduction) {
            // Production: templates are in dist folder
            this.templatesBasePath = path.join(__dirname, '..', 'templates');
        } else {
            // Development: load from src folder for hot reload
            // __dirname is dist/src/modules/shipments/services, go up to src
            const distPath = __dirname;
            const srcPath = distPath.replace(/\/dist\/src\//, '/src/').replace(/\/dist\//, '/src/');
            this.templatesBasePath = path.join(srcPath, '..', 'templates');
        }

        this.logger.log(`Templates base path: ${this.templatesBasePath}`);
    }

    /**
     * Load HTML template from file
     */
    async loadHtmlTemplate(templatePath: string): Promise<string> {
        try {
            const fullPath = path.join(this.templatesBasePath, templatePath);
            this.logger.log(`Loading HTML template from: ${fullPath}`);

            const html = await fs.readFile(fullPath, 'utf-8');
            return html;
        } catch (error) {
            this.logger.error(`Failed to load HTML template: ${templatePath}`, error);
            throw new NotFoundException(`Template file not found: ${templatePath}`);
        }
    }

    /**
     * Load JSON config from file
     */
    async loadTemplateConfig(configPath: string): Promise<TemplateConfig> {
        try {
            const fullPath = path.join(this.templatesBasePath, configPath);
            this.logger.log(`Loading template config from: ${fullPath}`);

            const configContent = await fs.readFile(fullPath, 'utf-8');
            const config: TemplateConfig = JSON.parse(configContent);

            return config;
        } catch (error) {
            this.logger.error(`Failed to load template config: ${configPath}`, error);
            throw new NotFoundException(`Template config file not found: ${configPath}`);
        }
    }

    /**
     * Replace placeholders in HTML template with actual values
     */
    replacePlaceholders(html: string, data: Record<string, any>): string {
        let result = html;

        // Replace simple placeholders: {{key}}
        for (const [key, value] of Object.entries(data)) {
            const placeholder = new RegExp(`{{${key}}}`, 'g');
            result = result.replace(placeholder, value ?? '');
        }

        // Handle conditional blocks: {{#if key}}...{{/if}}
        result = this.handleConditionals(result, data);

        return result;
    }

    /**
     * Handle conditional blocks in template
     */
    private handleConditionals(html: string, data: Record<string, any>): string {
        let result = html;

        // Match {{#if key}}...{{/if}} blocks
        const conditionalRegex = /{{#if\s+(\w+)}}([\s\S]*?){{\/if}}/g;

        result = result.replace(conditionalRegex, (match, key, content) => {
            const value = data[key];
            // Show content if value exists and is truthy
            if (value && value !== '' && value !== 'N/A') {
                return content;
            }
            return '';
        });

        return result;
    }

    /**
     * Validate that all required fields are present in data
     */
    validateRequiredFields(config: TemplateConfig, data: Record<string, any>): string[] {
        const missingFields: string[] = [];

        for (const field of config.fields) {
            if (field.required && !data[field.name]) {
                missingFields.push(field.name);
            }
        }

        return missingFields;
    }

    /**
     * Get list of available templates in a directory
     */
    async listTemplatesInDirectory(directory: string): Promise<string[]> {
        try {
            const fullPath = path.join(this.templatesBasePath, directory);
            const files = await fs.readdir(fullPath);
            return files.filter(file => file.endsWith('.template.html') || file.endsWith('.config.json'));
        } catch (error) {
            this.logger.error(`Failed to list templates in directory: ${directory}`, error);
            return [];
        }
    }
}
