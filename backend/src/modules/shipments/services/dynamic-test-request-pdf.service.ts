import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import puppeteer from 'puppeteer';
import { ProductEntity } from '@qc/modules/products/entities/product.entity';
import { ProductTestingRequirementsEntity } from '@qc/modules/products/entities/product-testing-requirements.entity';
import { ProductSampleRequirementsEntity } from '@qc/modules/products/entities/product-sample-requirements.entity';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { ProductOrganizationRoleService } from '@qc/modules/products/services/product-organization-role.service';
import { TESTER_ORGANIZATION_TYPES } from '@qc/shared/enums';
import { PdfTemplateService } from './pdf-template.service';
import { TemplateLoaderService } from './template-loader.service';
import { PdfGeneratorService } from './pdf-generator.service';
import { ClientInformationRecordEntity } from '@qc/modules/client-information-records/entities';
import { ContactEntity, EntityContactEntity } from '@qc/modules/contacts/entities';
import { SignatureDataForPdfDto } from '@qc/modules/users/dto/user-signature.dto';

interface TemplateConfig {
    templateId?: string;
    templateName?: string;
    version?: string;
    tableFormat?: 'two-column' | 'single-row-numbered';
    fields?: any[];
    pdfConfig?: any;
}

@Injectable()
export class DynamicTestRequestPdfService {
    private readonly logger = new Logger(DynamicTestRequestPdfService.name);

    constructor(
        @InjectRepository(ProductEntity)
        private readonly productRepository: Repository<ProductEntity>,
        @InjectRepository(ProductTestingRequirementsEntity)
        private readonly testingRequirementsRepository: Repository<ProductTestingRequirementsEntity>,
        @InjectRepository(ProductSampleRequirementsEntity)
        private readonly sampleRequirementsRepository: Repository<ProductSampleRequirementsEntity>,
        @InjectRepository(OrganizationEntity)
        private readonly organizationRepository: Repository<OrganizationEntity>,
        @InjectRepository(ClientInformationRecordEntity)
        private readonly clientInformationRepository: Repository<ClientInformationRecordEntity>,
        @InjectRepository(ContactEntity)
        private readonly contactRepository: Repository<ContactEntity>,
        @InjectRepository(EntityContactEntity)
        private readonly entityContactRepository: Repository<EntityContactEntity>,
        private readonly productOrganizationRoleService: ProductOrganizationRoleService,
        private readonly pdfTemplateService: PdfTemplateService,
        private readonly templateLoaderService: TemplateLoaderService,
        private readonly pdfGeneratorService: PdfGeneratorService,
    ) { }

    /**
     * Generate test request HTML using customer-specific template
     */
    async generateTestRequestHTML(
        customerId: string,
        productId: string,
        formData: Record<string, any>,
        signatureData?: SignatureDataForPdfDto | null,
    ): Promise<string> {
        // Get template for customer
        const template = await this.pdfTemplateService.getTemplateForCustomer(customerId, 'TEST_REQUEST');

        this.logger.log(`Using template: ${template.templateName} (${template.id})`);

        // Load template HTML and config
        const htmlTemplate = await this.pdfTemplateService.loadHtmlTemplate(template);
        const config = await this.pdfTemplateService.loadTemplateConfig(template);

        // Validate required fields
        const missingFields = this.templateLoaderService.validateRequiredFields(config, formData);
        if (missingFields.length > 0) {
            throw new NotFoundException(`Missing required fields: ${missingFields.join(', ')}`);
        }

        // Fetch product details
        const product = await this.productRepository.findOne({
            where: { id: productId },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${productId}" not found`);
        }

        // Fetch testing requirements
        const testingRequirements = await this.testingRequirementsRepository.find({
            where: { productId },
        });

        // Fetch sample requirements
        const sampleRequirements = await this.sampleRequirementsRepository.find({
            where: { productId },
        });

        // Fetch all TESTER organizations for this product
        const testerRolesArrays = await Promise.all(
            TESTER_ORGANIZATION_TYPES.map((testerType) =>
                this.productOrganizationRoleService.findByProductIdAndRoleType(productId, testerType)
            )
        );
        const testerRoles = testerRolesArrays.flat();

        // Extract organization IDs and fetch all organizations in a single query (avoid N+1 problem)
        const organizationIds = testerRoles.map((role) => role.organizationId);
        const validTestingOrganizations =
            organizationIds.length > 0
                ? await this.organizationRepository.find({
                    where: { id: In(organizationIds) },
                })
                : [];

        // Calculate totals
        const { total, idTestingTotal } = this.calculateTotalSamples(sampleRequirements);

        // Fetch client information
        const clientInfo = await this.clientInformationRepository.findOne({
            where: { id: customerId },
        });

        // Fetch contacts if contact IDs are provided
        let reportingContact: any = null;
        let billingContact: any = null;

        if (formData.reportingContactId) {
            reportingContact = await this.contactRepository.findOne({
                where: { id: formData.reportingContactId },
            });
        }

        if (formData.billingContactId) {
            billingContact = await this.contactRepository.findOne({
                where: { id: formData.billingContactId },
            });
        }

        // Generate signature block HTML
        const signatureBlockHtml = this.pdfGeneratorService.buildSignatureBlockHtml(signatureData || null);

        // Build template data
        const templateData = this.buildTemplateData(
            product,
            testingRequirements,
            validTestingOrganizations,
            formData,
            total,
            idTestingTotal,
            clientInfo,
            reportingContact,
            billingContact,
            config,
            signatureBlockHtml,
            signatureData,
        );

        // Replace placeholders in HTML
        const html = this.templateLoaderService.replacePlaceholders(htmlTemplate, templateData);

        return html;
    }

    /**
     * Build template data object with all placeholders
     */
    private buildTemplateData(
        product: ProductEntity,
        testingRequirements: ProductTestingRequirementsEntity[],
        testingOrganizations: OrganizationEntity[],
        formData: Record<string, any>,
        totalSamples: string,
        idTestingTotal: string,
        clientInfo?: any,
        reportingContact?: any,
        billingContact?: any,
        templateConfig?: TemplateConfig,
        signatureBlockHtml?: string,
        signatureData?: SignatureDataForPdfDto | null,
    ): Record<string, any> {
        const perUnitSize = product?.size ? `${product.size} ${product?.sizeUnit || ''}` : 'N/A';

        // Build testing requirements table rows
        const testingRequirementsRows = this.buildTestingRequirementsRows(testingRequirements, templateConfig);

        // Build testing laboratories HTML
        const testingLaboratoriesHtml = this.buildTestingLaboratoriesHtml(
            testingOrganizations,
            formData.testingOrganizationId,
        );

        // Determine testing type checkboxes
        const testingType = formData.testingType || '';
        const idTestingChecked = testingType === 'ID_TESTING' ? 'checked' : '';
        const confirmatoryTestingChecked = testingType === 'CONFIRMATORY_TESTING' ? 'checked' : '';
        const fullAnalysisChecked = testingType === 'FULL_ANALYSIS' ? 'checked' : '';
        const idTesting = testingType === 'ID_TESTING';
        const confirmatoryTesting = testingType === 'CONFIRMATORY_TESTING';

        // Priority class for styling
        const priority = formData.priority || 'STANDARD';
        const priorityClass = priority.toLowerCase();

        // Country checkboxes (for McCaughey template)
        const country = formData.country || '';
        const countryCanada = country === 'Canada';
        const countryUSA = country === 'USA';
        const countryOther = country === 'Other';
        const countryOtherText = countryOther ? formData.countryOtherText || '' : '';

        return {
            // Product info
            productName: product.productName || 'N/A',
            batchNumber: formData.batchNumber || 'N/A',
            documentNumber: formData.documentNumber || 'N/A',
            perUnitSize,

            // Testing requirements
            testingRequirementsRows,

            // Testing type
            testingType,
            idTestingChecked,
            confirmatoryTestingChecked,
            fullAnalysisChecked,
            idTesting,
            confirmatoryTesting,
            totalSamples,
            idTestingTotal,

            // Testing laboratories
            testingLaboratoriesHtml,

            // Country (for McCaughey)
            country,
            countryCanada,
            countryUSA,
            countryOther,
            countryOtherText,

            // Sample information (for McCaughey)
            sampleType: formData.sampleType || 'N/A',
            materialStage: formData.materialStage || 'N/A',
            sampleHandling: formData.sampleHandling || 'N/A',
            storageCondition: formData.storageCondition || 'N/A',
            sampleName: formData.sampleName || 'N/A',
            sampleQuantity: formData.sampleQuantity || 'N/A',

            // Client information (from client_information_records)
            clientFullName: clientInfo?.clientName || formData.clientFullName || '',
            clientCompanyName: clientInfo?.clientName || formData.clientCompanyName || '',
            clientEmail: formData.clientEmail || '',
            clientPhone: formData.clientPhone || '',
            clientExt: formData.clientExt || '',

            // Reporting contact (from contacts table)
            reportingFullName: reportingContact?.fullName || formData.reportingFullName || '',
            reportingCompanyName: reportingContact?.positionTitle || formData.reportingCompanyName || '',
            reportingAddress: formData.reportingAddress || '',
            reportingCity: formData.reportingCity || '',
            reportingProvState: formData.reportingProvState || '',
            reportingPostalCode: formData.reportingPostalCode || '',
            reportingCountry: formData.reportingCountry || '',
            reportingEmail: reportingContact?.email || formData.reportingEmail || '',
            reportingPhone: reportingContact?.phone || formData.reportingPhone || '',

            // Billing contact (from contacts table)
            billingFullName: billingContact?.fullName || formData.billingFullName || '',
            billingCompanyName: billingContact?.positionTitle || formData.billingCompanyName || '',
            billingAddress: formData.billingAddress || '',
            billingCity: formData.billingCity || '',
            billingProvState: formData.billingProvState || '',
            billingPostalCode: formData.billingPostalCode || '',
            billingCountry: formData.billingCountry || '',
            billingEmail: billingContact?.email || formData.billingEmail || '',
            billingPhone: billingContact?.phone || formData.billingPhone || '',

            // Custom fields from form data (for Jazz)
            priority: priority.replace('_', ' '),
            priorityClass,
            requestedBy: formData.requestedBy || 'N/A',
            specialInstructions: formData.specialInstructions || '',
            expectedCompletionDate: formData.expectedCompletionDate || 'N/A',

            // Metadata
            generatedDate: new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
            }),
            documentId: `TR-${Date.now()}`,

            // Signature Block HTML and Date
            signatureBlockHtml: signatureBlockHtml || '',
            signingDate: signatureData
                ? this.pdfGeneratorService.formatSigningDateTime(new Date(signatureData.signingTime))
                : '',
        };
    }

    /**
     * Build testing requirements table rows
     * Supports multiple formats based on template configuration:
     * - two-column: 2 tests per row (Test 1, Y/N, Test 2, Y/N)
     * - single-row-numbered: 1 test per row with row numbers
     */
    private buildTestingRequirementsRows(
        testingRequirements: ProductTestingRequirementsEntity[],
        templateConfig?: TemplateConfig,
    ): string {
        if (!testingRequirements || testingRequirements.length === 0) {
            return '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #999;">No testing requirements defined</td></tr>';
        }

        // Determine format from template config (default to single-row-numbered for backward compatibility)
        const tableFormat: string = templateConfig?.tableFormat || 'single-row-numbered';

        if (tableFormat === 'two-column') {
            // Two-column format: 2 tests per row (Test 1, Y/N, Test 2, Y/N)
            const rows: string[] = [];
            for (let i = 0; i < testingRequirements.length; i += 2) {
                const test1 = testingRequirements[i];
                const test2 = testingRequirements[i + 1];

                rows.push(`
                <tr>
                    <td>${test1.testMethod || 'N/A'}</td>
                    <td class="text-center">${test1.isRequired ? 'Y' : 'N'}</td>
                    <td>${test2 ? test2.testMethod || '' : ''}</td>
                    <td class="text-center">${test2 ? (test2.isRequired ? 'Y' : 'N') : ''}</td>
                </tr>
                `);
            }
            return rows.join('');
        } else {
            // McCaughey format: 1 test per row with row number
            return testingRequirements
                .map((req, index) => {
                    const rowNumber = index + 1;
                    return `
                    <tr>
                        <td class="row-number">${rowNumber}</td>
                        <td class="test-name">${req.testMethod || 'N/A'}</td>
                        <td class="method">${req.frequency || 'N/A'}</td>
                        <td class="spec">${req.comments || 'N/A'}</td>
                    </tr>
                `;
                })
                .join('');
        }
    }

    /**
     * Build testing laboratories HTML
     */
    private buildTestingLaboratoriesHtml(organizations: OrganizationEntity[], selectedOrgId: string): string {
        if (!organizations || organizations.length === 0) {
            return '<div style="padding: 20px; text-align: center; color: #999;">No testing laboratories available</div>';
        }

        return organizations
            .map((org) => {
                const isSelected = org.id === selectedOrgId;
                const selectedClass = isSelected ? 'selected' : '';
                const checkedClass = isSelected ? 'checked' : '';

                return `
                <div class="lab-item ${selectedClass}">
                    <div class="lab-header">
                        <span class="checkbox ${checkedClass}"></span>
                        Testing Laboratory
                    </div>
                    <div class="lab-details">
                        <strong>${org.organizationName || 'N/A'}</strong><br>
                        ${org.address || 'N/A'}<br>
                        ${org.country || 'N/A'}
                    </div>
                </div>
            `;
            })
            .join('');
    }

    /**
     * Calculate total samples
     */
    private calculateTotalSamples(sampleRequirements: ProductSampleRequirementsEntity[]): {
        total: string;
        idTestingTotal: string;
    } {
        let total = 0;
        let idTestingTotal = 0;

        for (const req of sampleRequirements) {
            const qty = parseInt(req.qtyForFullTesting, 10);
            const qtyIdTesting = parseInt(req.qtyForIdTesting, 10);
            if (!isNaN(qty)) {
                total += qty;
            }
            if (!isNaN(qtyIdTesting)) {
                idTestingTotal += qtyIdTesting;
            }
        }

        return {
            total: total > 0 ? `${total}` : 'N/A',
            idTestingTotal: idTestingTotal > 0 ? `${idTestingTotal}` : 'N/A',
        };
    }

    /**
     * Generate PDF from HTML using Puppeteer
     */
    async generatePdfFromHtml(html: string): Promise<Buffer> {
        let browser;

        try {
            browser = await puppeteer.launch({
                headless: true,
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
            });

            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: 'networkidle0' });

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '20mm',
                    right: '15mm',
                    bottom: '20mm',
                    left: '15mm',
                },
            });

            return pdfBuffer;
        } catch (error) {
            this.logger.error('Error generating PDF:', error);
            throw error;
        } finally {
            if (browser) {
                await browser.close();
            }
        }
    }
}
