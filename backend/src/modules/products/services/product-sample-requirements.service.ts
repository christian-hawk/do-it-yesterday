import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductSampleRequirementsRepository } from '../repositories';
import { ProductSampleRequirementsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import * as puppeteer from 'puppeteer';

@Injectable()
export class ProductSampleRequirementsService {
    private readonly logger = new Logger(ProductSampleRequirementsService.name);

    constructor(private readonly productSampleRequirementsRepository: ProductSampleRequirementsRepository) {}

    async create(data: Partial<ProductSampleRequirementsEntity>): Promise<ProductSampleRequirementsEntity> {
        const sampleRequirement = this.productSampleRequirementsRepository.create(data);
        return await this.productSampleRequirementsRepository.save(sampleRequirement);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductSampleRequirementsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.productSampleRequirementsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
        });

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    async findOne(id: string): Promise<ProductSampleRequirementsEntity> {
        const sampleRequirement = await this.productSampleRequirementsRepository.findOneExtended({
            where: { id },
        });

        if (!sampleRequirement) {
            throw new NotFoundException(`Product sample requirement with ID "${id}" not found`);
        }

        return sampleRequirement;
    }

    async findByProductId(productId: string): Promise<ProductSampleRequirementsEntity[]> {
        return await this.productSampleRequirementsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async update(id: string, data: Partial<ProductSampleRequirementsEntity>): Promise<ProductSampleRequirementsEntity> {
        const sampleRequirement = await this.findOne(id);
        Object.assign(sampleRequirement, data);
        return await this.productSampleRequirementsRepository.save(sampleRequirement);
    }

    async remove(id: string): Promise<void> {
        const sampleRequirement = await this.findOne(id);
        await this.productSampleRequirementsRepository.remove(sampleRequirement);
    }

    async generatePDF(data: any[], generatedDate: string): Promise<Buffer> {
        try {
            const browser = await puppeteer.launch({
                headless: true,
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium-browser',
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
            });

            const page = await browser.newPage();

            // Generate HTML from template
            const html = this.generateHTML(data, generatedDate);

            await page.setContent(html, { waitUntil: 'networkidle0' });

            // Generate PDF
            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '0',
                    right: '0',
                    bottom: '0',
                    left: '0',
                },
            });

            await browser.close();

            return Buffer.from(pdfBuffer);
        } catch (error) {
            this.logger.error('Error generating PDF:', error);
            throw error;
        }
    }

    private generateHTML(data: any[], generatedDate: string): string {
        const formattedDate = this.formatDate(generatedDate);

        const tableRows = data
            .map((item) => {
                if (!item.sampleRequirements || item.sampleRequirements.length === 0) {
                    return '';
                }

                return item.sampleRequirements
                    .map((req: any, index: number) => {
                        const isFirstRow = index === 0;
                        const rowspan = isFirstRow ? `rowspan="${item.sampleRequirements.length}"` : '';
                        const productCodeCell = isFirstRow
                            ? `<td class="border-r-2 border-black p-2 text-sm" ${rowspan}>${item.product?.productCode || 'N/A'}</td>`
                            : '';

                        return `
                            <tr class="border-b border-black" ${index === item.sampleRequirements.length - 1 ? 'style="border-bottom: 2px solid black;"' : ''}>
                                ${productCodeCell}
                                <td class="border-r-2 border-black p-2 text-sm">${item.product?.productName || 'N/A'}</td>
                                <td class="border-r-2 border-black p-2 text-sm">${req?.packageSize || 'N/A'}</td>
                                <td class="border-r-2 border-black p-2 text-center text-sm">${req?.qtyForTesting || 'N/A'}</td>
                                <td class="border-r-2 border-black p-2 text-center text-sm">${req?.qtyForQc || 'N/A'}</td>
                                <td class="border-r-2 border-black p-2 text-center text-sm">${req?.qtyForRetains || 'N/A'}</td>
                                <td class="p-2 text-center text-sm">${req?.qtyForOtherSamples || 'N/A'}</td>
                            </tr>
                        `;
                    })
                    .join('');
            })
            .join('');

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
                        padding: 32px;
                        background: white;
                    }
                    .header {
                        border: 2px solid black;
                        margin-bottom: 24px;
                    }
                    .header-row {
                        display: flex;
                    }
                    .header-section {
                        padding: 16px;
                        border-right: 2px solid black;
                    }
                    .header-section:last-child {
                        border-right: none;
                    }
                    .logo-section {
                        width: 25%;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                    }
                    .title-section {
                        width: 50%;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    .qr-section {
                        width: 25%;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    .logo-text {
                        color: #16a34a;
                        font-weight: bold;
                        font-size: 24px;
                        margin-bottom: 8px;
                    }
                    .title-main {
                        text-align: center;
                    }
                    .title-label {
                        font-weight: bold;
                        font-size: 14px;
                        margin-bottom: 8px;
                    }
                    .title-text {
                        font-weight: bold;
                        font-size: 20px;
                    }
                    .qr-code {
                        font-weight: bold;
                        font-size: 18px;
                    }
                    .receiving-section {
                        border: 2px solid black;
                        margin-bottom: 24px;
                    }
                    .receiving-row {
                        display: flex;
                    }
                    .receiving-left {
                        width: 60%;
                        padding: 12px;
                        border-right: 2px solid black;
                    }
                    .receiving-right {
                        width: 40%;
                        padding: 12px;
                    }
                    .table-section {
                        border: 2px solid black;
                        margin-bottom: 24px;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                    }
                    th {
                        border-right: 2px solid black;
                        border-bottom: 2px solid black;
                        padding: 8px;
                        text-align: left;
                        font-size: 12px;
                        font-weight: bold;
                    }
                    th:last-child {
                        border-right: none;
                    }
                    th.text-center {
                        text-align: center;
                    }
                    td {
                        border-right: 2px solid black;
                        padding: 8px;
                        font-size: 12px;
                    }
                    td:last-child {
                        border-right: none;
                    }
                    .text-center {
                        text-align: center;
                    }
                    .instructions-section {
                        border: 2px solid black;
                        margin-bottom: 24px;
                    }
                    .instructions-header {
                        border-bottom: 2px solid black;
                        padding: 12px;
                        font-weight: bold;
                        font-size: 12px;
                    }
                    .instructions-item {
                        border-bottom: 1px solid black;
                        padding: 12px;
                        font-size: 12px;
                        font-style: italic;
                    }
                    .instructions-address {
                        padding: 12px;
                        font-size: 12px;
                    }
                    .instructions-footer {
                        border-top: 1px solid black;
                        padding: 8px;
                        font-size: 10px;
                        color: #666;
                    }
                    .signature-section {
                        margin-top: 32px;
                    }
                    .signature-label {
                        font-weight: bold;
                        font-size: 12px;
                        margin-bottom: 16px;
                    }
                    .signature-box {
                        border: 2px solid black;
                        padding: 16px;
                        min-height: 120px;
                    }
                    .signature-placeholder {
                        font-size: 12px;
                        color: #666;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <!-- Header -->
                    <div class="header">
                        <div class="header-row">
                            <div class="header-section logo-section">
                                <div class="logo-text">Q&C SERVICES</div>
                                <div style="text-align: center; font-size: 10px;">
                                    <div style="font-weight: 600;">MCP McCaughey</div>
                                    <div>Consumer Products</div>
                                </div>
                            </div>
                            <div class="header-section title-section">
                                <div class="title-main">
                                    <div class="title-label">QUALITY RECORD</div>
                                    <div class="title-text">Sample Request Form</div>
                                </div>
                            </div>
                            <div class="header-section qr-section">
                                <div class="qr-code">QR-036-2</div>
                            </div>
                        </div>
                    </div>

                    <!-- Receiving Report Section -->
                    <div class="receiving-section">
                        <div class="receiving-row">
                            <div class="receiving-left">
                                <span style="font-weight: bold;">Receiving Report # PO # PSD18949-18056 (DRS)</span>
                            </div>
                            <div class="receiving-right">
                                <span style="font-weight: bold;">Date Received: ${formattedDate}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Products Table -->
                    <div class="table-section">
                        <table>
                            <thead>
                                <tr>
                                    <th>Product Code</th>
                                    <th>Product Name</th>
                                    <th>Lot #</th>
                                    <th class="text-center">*QTY for Testing (units)</th>
                                    <th class="text-center">**QTY for Q&C (units)</th>
                                    <th class="text-center">***QTY for Retains (units)</th>
                                    <th class="text-center">****QTY for Other samples (units)</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows || '<tr><td colspan="7" style="padding: 16px; text-align: center; color: #666;">No data available</td></tr>'}
                            </tbody>
                        </table>
                    </div>

                    <!-- Special Instructions Section -->
                    <div class="instructions-section">
                        <div class="instructions-header">
                            Special Instructions (include shipping and handling details as applicable):
                        </div>
                        <div class="instructions-item">
                            * Quantity to be sent to Testing Laboratory
                        </div>
                        <div class="instructions-item">
                            ** Quantity to be sent to Quality Control Officer (Q&C)
                        </div>
                        <div class="instructions-address">
                            <div style="font-weight: bold; margin-bottom: 8px;">Quality & Compliance Services Inc.</div>
                            <div>2000 Argentia Road, Plaza 2, Suite 220</div>
                            <div>Mississauga, ON</div>
                            <div>L5N 1V8</div>
                        </div>
                        <div class="instructions-item" style="border-top: 1px solid black;">
                            *** Quantity to be stored at the warehouse as retention sample
                        </div>
                        <div class="instructions-item" style="border-top: 1px solid black;">
                            ****Quantity requested as Other samples (specify if requested by Client, Health Canada etc.)
                        </div>
                        <div class="instructions-footer">
                            (add or adjust rows as needed)
                        </div>
                    </div>

                    <!-- Signature Section -->
                    <div class="signature-section">
                        <div class="signature-label">Prepared by:</div>
                        <div class="signature-box">
                            <div class="signature-placeholder">Signed by:</div>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    private formatDate(dateString: string): string {
        if (!dateString) {
            return new Date()
                .toLocaleDateString('en-US', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                })
                .toUpperCase();
        }
        return new Date(dateString)
            .toLocaleDateString('en-US', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            })
            .toUpperCase();
    }
}
