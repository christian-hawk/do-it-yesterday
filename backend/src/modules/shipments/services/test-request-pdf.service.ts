import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import puppeteer from 'puppeteer';
import { ProductEntity } from '@qc/modules/products/entities/product.entity';
import { ProductTestingRequirementsEntity } from '@qc/modules/products/entities/product-testing-requirements.entity';
import { ProductSampleRequirementsEntity } from '@qc/modules/products/entities/product-sample-requirements.entity';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { ProductOrganizationRoleService } from '@qc/modules/products/services/product-organization-role.service';
import { TESTER_ORGANIZATION_TYPES } from '@qc/shared/enums';

@Injectable()
export class TestRequestPdfService {
    private readonly logger = new Logger(TestRequestPdfService.name);

    constructor(
        @InjectRepository(ProductEntity)
        private readonly productRepository: Repository<ProductEntity>,
        @InjectRepository(ProductTestingRequirementsEntity)
        private readonly testingRequirementsRepository: Repository<ProductTestingRequirementsEntity>,
        @InjectRepository(ProductSampleRequirementsEntity)
        private readonly sampleRequirementsRepository: Repository<ProductSampleRequirementsEntity>,
        @InjectRepository(OrganizationEntity)
        private readonly organizationRepository: Repository<OrganizationEntity>,
        private readonly productOrganizationRoleService: ProductOrganizationRoleService,
    ) { }

    /**
     * Generate HTML for test request form
     */
    async generateTestRequestHTML(
        productId: string,
        batchNumber: string,
        testingOrganizationId: string,
        testingType: string,
        signatureData?: any | null,
    ): Promise<string> {
        // Fetch product details
        const product = await this.productRepository.findOne({
            where: { id: productId },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${productId}" not found`);
        }

        const perUnitSize = product?.size ? `${product.size} ${product?.sizeUnit || ''}` : '';

        // Fetch all TESTER organizations for this product
        const testerRolesArrays = await Promise.all(
            TESTER_ORGANIZATION_TYPES.map((testerType) =>
                this.productOrganizationRoleService.findByProductIdAndRoleType(productId, testerType)
            )
        );
        const testerRoles = testerRolesArrays.flat();

        // Fetch organization details for each tester
        const testingOrganizations = await Promise.all(
            testerRoles.map(async (role) => {
                const org = await this.organizationRepository.findOne({
                    where: { id: role.organizationId },
                });
                return org;
            }),
        );

        // Filter out null organizations
        const validTestingOrganizations = testingOrganizations.filter((org) => org !== null);

        // Fetch testing requirements for this product
        const testingRequirements = await this.testingRequirementsRepository.find({
            where: { productId },
        });

        // Fetch sample requirements for this product
        const sampleRequirements = await this.sampleRequirementsRepository.find({
            where: { productId },
        });

        // Calculate total samples
        const { total, idTestingTotal } = this.calculateTotalSamples(sampleRequirements);

        return this.buildTestRequestHtml(
            product,
            validTestingOrganizations,
            testingRequirements,
            batchNumber,
            total,
            idTestingTotal,
            perUnitSize,
            testingOrganizationId,
            testingType,
            signatureData,
        );
    }


    /**
     * Calculate total samples from sample requirements
     */
    private calculateTotalSamples(sampleRequirements: ProductSampleRequirementsEntity[]): { total: string, idTestingTotal: string } {
        let total = 0;
        let idTestingTotal = 0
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
        return { total: total > 0 ? `${total}` : 'N/A', idTestingTotal: idTestingTotal > 0 ? `${idTestingTotal}` : 'N/A' }
    }

    /**
     * Build HTML template for test request form
     */
    private buildTestRequestHtml(
        product: ProductEntity,
        testingOrganizations: OrganizationEntity[],
        testingRequirements: ProductTestingRequirementsEntity[],
        batchNumber: string,
        totalSamples: string,
        idTestingTotal: string,
        perUnitSize: string,
        testingOrganizationId: string,
        testingType: string,
        signatureData?: any | null,
    ): string {
        // Build testing laboratories HTML
        const testingLabsHtml = this.buildTestingLaboratoriesTable(testingOrganizations, testingOrganizationId);

        const signatureHtml = this.buildSignatureHtml(signatureData);

        return `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    * {
                        margin: 0;
                        padding: 0;
                        box-sizing: border-box;
                    }
                    body {
                        font-family: Arial, sans-serif;
                        background: white;
                        color: black;
                    }
                    .container {
                        width: 210mm;
                        min-height: 297mm;
                        margin: 0 auto;
                        padding: 20px;
                        background: white;
                    }
                    .header {
                        border: 2px solid black;
                        margin-bottom: 20px;
                    }
                    .header-row {
                        display: flex;
                    }
                    .header-row:first-child {
                        border-bottom: 2px solid black;
                    }
                    .header-section {
                        padding: 12px;
                        border-right: 2px solid black;
                        flex: 1;
                    }
                    .header-section:last-child {
                        border-right: none;
                    }
                    .logo-section {
                        font-weight: bold;
                        font-size: 14px;
                    }
                    .form-label {
                        font-weight: bold;
                        font-size: 12px;
                    }
                    .form-value {
                        font-size: 12px;
                    }
                    .title {
                        font-size: 18px;
                        font-weight: bold;
                        text-align: center;
                        margin: 20px 0;
                    }
                    .subtitle {
                        font-size: 14px;
                        font-weight: bold;
                        text-align: center;
                        background-color: #e0e0e0;
                        padding: 8px;
                        margin-bottom: 15px;
                    }
                    .info-table {
                        width: 100%;
                        border: 2px solid black;
                        border-collapse: collapse;
                        margin-bottom: 20px;
                    }
                    .info-table td {
                        border: 1px solid black;
                        padding: 12px;
                    }
                    .info-label {
                        font-weight: bold;
                        width: 30%;
                    }
                    .testing-table {
                        width: 100%;
                        border: 2px solid black;
                        border-collapse: collapse;
                        margin-bottom: 15px;
                    }
                    .testing-table th {
                        border: 1px solid black;
                        padding: 8px;
                        background-color: #f0f0f0;
                        font-weight: bold;
                        text-align: left;
                        font-size: 13px;
                    }
                    .testing-table td {
                        border: 1px solid black;
                        padding: 8px;
                        font-size: 12px;
                    }
                    .border-cell {
                        border: 1px solid black;
                    }
                    .text-center {
                        text-align: center;
                    }
                    .note {
                        font-size: 10px;
                        font-weight: small;
                        margin-bottom: 15px;
                    }
                    .samples-section-table {
                        width: 100%;
                        border: 2px solid black;
                        border-collapse: collapse;
                        margin-bottom: 20px;
                    }
                    .samples-section-table th {
                        border: 1px solid black;
                        padding: 10px;
                        font-size: 14px;
                        font-weight: bold;
                        background-color: #e0e0e0;
                        text-align: left;
                        position: relative;
                    }
                    .samples-section-table td {
                        border: 1px solid black;
                        padding: 10px;
                        font-size: 12px;
                    }
                    .checkbox {
                        width: 18px;
                        height: 18px;
                        border: 2px solid black;
                        display: inline-block;
                        vertical-align: middle;
                        margin-left: 10px;
                    }
                    .checkbox.checked::after {
                        content: 'X';
                        display: block;
                        text-align: center;
                        font-size: 14px;
                        font-weight: bold;
                        line-height: 18px;
                    }
                    .samples-box {
                        clear: both;
                        margin-top: 10px;
                    }
                    .signature-section {
                        margin-top: 40px;
                        display: flex;
                        gap: 40px;
                    }
                    .signature-line {
                        flex: 1;
                    }
                    .signature-line-text {
                        border-bottom: 1px solid black;
                        height: 30px;
                        margin-bottom: 5px;
                        position: relative;
                    }
                    .signature-label {
                        font-size: 11px;
                        font-weight: bold;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <!-- Header Section -->
                    <div class="header">
                        <div class="header-row">
                            <div class="header-section logo-section">
                                Jazz Pharmaceuticals
                            </div>
                            <div class="header-section" style="flex-grow: 1; text-align: center;">
                                <div class="form-label">FORM</div>
                            </div>
                        </div>
                        <div class="header-row">
                            <div class="header-section">
                                <div class="form-label">Document Number</div>
                                <div class="form-value">JV-QDOC-XXXXX</div>
                            </div>
                            <div class="header-section">
                                <div class="form-label">Name</div>
                                <div class="form-value">Test Request Form for additional Testing after Importation of ${product.productName} to Canada</div>
                            </div>
                            <div class="header-section">
                                <div class="form-label">Version</div>
                                <div class="form-value">1.0</div>
                            </div>
                        </div>
                    </div>

                    <!-- Title -->
                    <div class="title">Test Request Form for additional Testing after Importation of ${product.productName} to Canada</div>

                    <!-- Subtitle -->
                    <div class="subtitle">TEST REQUEST FORM FOR TESTING AFTER IMPORTATION TO CANADA</div>
                    
                    <!-- Info Table -->
                    <table class="info-table">
                        <tr>
                            <td class="info-label">Product: ${product.productName || 'N/A'}</td>
                            <td class="info-label">Batch Number: ${batchNumber}</td>
                        </tr>
                    </table>
                    
                    <!-- Testing Laboratories Section -->
                    ${testingLabsHtml}
                    
                    <!-- Testing Table -->
                    <table class="testing-table">
                        <thead>
                            <tr>
                                <th>Tests required</th>
                                <th class="text-center">Y/N</th>
                                <th>Tests required</th>
                                <th class="text-center">Y/N</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${this.buildTestingTableRows(testingRequirements)}
                        </tbody>
                    </table>
                    
                    <!-- Note -->
                    <div class="note">Mark only applicable tests</div>

                    <!-- Samples Section (ID Testing and Confirmatory Testing) -->
                    <table class="samples-section-table">
                        <thead>
                            <tr>
                                <th style="width: 50%;">
                                    ID Testing
                                    <span class="checkbox ${testingType === 'ID_TESTING' ? 'checked' : ''}"></span>
                                </th>
                                <th style="width: 50%;">
                                    Confirmatory Testing
                                    <span class="checkbox ${testingType === 'CONFIRMATORY_TESTING' ? 'checked' : ''}"></span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Samples:</strong> ${idTestingTotal} (${perUnitSize})</td>
                                <td><strong>Samples:</strong> ${totalSamples} (${perUnitSize})</td>
                            </tr>
                            <tr>
                                <td><strong>Contingency:</strong> N/A</td>
                                <td><strong>Contingency:</strong> N/A</td>
                            </tr>
                            <tr>
                                <td><strong>Total Number of Samples:</strong> ${idTestingTotal}</td>
                                <td><strong>Total Number of Samples:</strong> ${totalSamples}</td>
                            </tr>
                        </tbody>
                    </table>

                    <!-- Signature Section -->
                    <div class="samples-box"></div>
                    <div class="signature-section">
                        <div class="signature-line">
                            <div class="signature-line-text">${signatureHtml.signature}</div>
                            <div class="signature-label">Signature</div>
                        </div>
                        <div class="signature-line">
                            <div class="signature-line-text">${signatureHtml.date}</div>
                            <div class="signature-label">Date</div>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    private buildSignatureHtml(signatureData?: any | null): { signature: string; date: string } {
        if (!signatureData) {
            return { signature: '', date: '' };
        }

        const signatureUrl = signatureData?.signatureUrl;
        const signingTime = signatureData?.signingTime ? new Date(signatureData.signingTime) : null;

        return {
            signature: signatureUrl
                ? `<img src="${signatureUrl}" style="position:absolute; left:0; top:-10px; height:40px; object-fit:contain;" />`
                : '',
            date: signingTime ? `<div style="position:absolute; left:0; top:6px; font-size:12px;">${this.formatDate(signingTime)}</div>` : '',
        };
    }

    private formatDate(date: Date): string {
        try {
            return date.toISOString().split('T')[0];
        } catch {
            return '';
        }
    }

    /**
     * Build testing table rows in 2-column format
     */
    private buildTestingTableRows(testingRequirements: ProductTestingRequirementsEntity[]): string {
        const rows: string[] = [];

        for (let i = 0; i < testingRequirements.length; i += 2) {
            const req1 = testingRequirements[i];
            const req2 = testingRequirements[i + 1];

            const isRequired1 = req1.isRequired ? 'Y' : '';
            const isRequired2 = req2 ? (req2.isRequired ? 'Y' : '') : '';

            const testType1 = req1.testMethod || '';
            const testType2 = req2 ? (req2.testMethod || '') : '';

            rows.push(`
                <tr>
                    <td class="border-cell">${testType1}</td>
                    <td class="border-cell text-center">${isRequired1}</td>
                    <td class="border-cell">${testType2}</td>
                    <td class="border-cell text-center">${isRequired2}</td>
                </tr>
            `);
        }

        return rows.join('');
    }

    /**
     * Build testing laboratories table with checkboxes (2-column layout)
     */
    private buildTestingLaboratoriesTable(organizations: OrganizationEntity[], selectedOrgId: string): string {
        if (!organizations || organizations.length === 0) {
            return `
                <div style="margin-bottom: 20px; padding: 12px; border: 2px solid #f0f0f0; background-color: #fafafa;">
                    <p style="font-size: 12px; color: #666;">No testing laboratories found for this product.</p>
                </div>
            `;
        }

        // Split organizations into two columns
        const midpoint = Math.ceil(organizations.length / 2);
        const leftColumn = organizations.slice(0, midpoint);
        const rightColumn = organizations.slice(midpoint);

        // Build rows
        const rows: string[] = [];
        const maxRows = Math.max(leftColumn.length, rightColumn.length);

        for (let i = 0; i < maxRows; i++) {
            const leftOrg = leftColumn[i];
            const rightOrg = rightColumn[i];

            const leftCell = leftOrg
                ? `
                    <td style="border: 1px solid black; padding: 12px; vertical-align: top;">
                        <div style="display: flex; align-items: flex-start; gap: 8px;">
                            <div style="width: 16px; height: 16px; border: 2px solid black; flex-shrink: 0; margin-top: 2px; position: relative;">
                                ${leftOrg.id === selectedOrgId ? '<div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); font-size: 14px; font-weight: bold; line-height: 1;">X</div>' : ''}
                            </div>
                            <div style="flex: 1;">
                                <div style="font-size: 11px; color: #666; margin-bottom: 4px;">Testing Laboratory</div>
                                <div style="font-weight: bold; font-size: 12px; margin-bottom: 4px;">${leftOrg.organizationName || 'N/A'}</div>
                                ${leftOrg.address ? `<div style="font-size: 11px; color: #333;">${leftOrg.address}</div>` : ''}
                                ${leftOrg.country ? `<div style="font-size: 11px; color: #333;">${leftOrg.country}</div>` : ''}
                            </div>
                        </div>
                    </td>
                `
                : '<td style="border: 1px solid black;"></td>';

            const rightCell = rightOrg
                ? `
                    <td style="border: 1px solid black; padding: 12px; vertical-align: top;">
                        <div style="display: flex; align-items: flex-start; gap: 8px;">
                            <div style="width: 16px; height: 16px; border: 2px solid black; flex-shrink: 0; margin-top: 2px; position: relative;">
                                ${rightOrg.id === selectedOrgId ? '<div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); font-size: 14px; font-weight: bold; line-height: 1;">X</div>' : ''}
                            </div>
                            <div style="flex: 1;">
                                <div style="font-size: 11px; color: #666; margin-bottom: 4px;">Testing Laboratory</div>
                                <div style="font-weight: bold; font-size: 12px; margin-bottom: 4px;">${rightOrg.organizationName || 'N/A'}</div>
                                ${rightOrg.address ? `<div style="font-size: 11px; color: #333;">${rightOrg.address}</div>` : ''}
                                ${rightOrg.country ? `<div style="font-size: 11px; color: #333;">${rightOrg.country}</div>` : ''}
                            </div>
                        </div>
                    </td>
                `
                : '<td style="border: 1px solid black;"></td>';

            rows.push(`<tr>${leftCell}${rightCell}</tr>`);
        }

        return `
            <table style="width: 100%; border: 2px solid black; border-collapse: collapse; margin-bottom: 20px;">
                ${rows.join('')}
            </table>
        `;
    }

    /**
     * Format organization address
     */
    private formatAddress(organization: OrganizationEntity): string {
        const parts: string[] = [];

        if (organization.address) {
            parts.push(organization.address);
        }

        if (organization.country) {
            parts.push(organization.country);
        }

        return parts.join('<br/>') || 'N/A';
    }

    /**
     * Generate PDF buffer from HTML content using puppeteer
     */
    async generatePdfFromHtml(html: string): Promise<Buffer> {
        let browser;

        try {
            browser = await puppeteer.launch({
                headless: true,
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                ],
            });

            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: 'networkidle0' });

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '20px',
                    right: '20px',
                    bottom: '20px',
                    left: '20px',
                },
            });

            return Buffer.from(pdfBuffer);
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
