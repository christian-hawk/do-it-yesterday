import { Injectable, Logger } from '@nestjs/common';
import puppeteer from 'puppeteer';

@Injectable()
export class PdfGeneratorService {
    private readonly logger = new Logger(PdfGeneratorService.name);

    /**
     * Generate PDF buffer from HTML content using puppeteer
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
                    top: '0',
                    right: '0',
                    bottom: '0',
                    left: '0',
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

    /**
     * Generate HTML for sample request form
     */
    generateSampleRequestHTML(
        data: any[],
        generatedDate: string,
        documentNumber: string,
        lotNumber: string,
        signatureUrl?: string | null,
    ): string {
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
                            ? `<td class="border-r-2 border-black p-2 text-sm" ${rowspan}>${item.product?.clientProductNumber || 'N/A'}</td>`
                            : '';

                        return `
                            <tr class="border-b border-black" ${index === item.sampleRequirements.length - 1 ? 'style="border-bottom: 2px solid black;"' : ''}>
                                ${productCodeCell}
                                <td class="border-r-2 border-black p-2 text-sm">${item.product?.productName || 'N/A'}</td>
                                <td class="border-r-2 border-black p-2 text-sm">${lotNumber || 'N/A'}</td>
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

        // Collect notes for each category
        const notesForTesting = data
            .flatMap((item: any) => item.sampleRequirements || [])
            .filter((req: any) => req.noteForTesting && req.noteForTesting.trim())
            .map((req: any) => req.noteForTesting.trim());

        const notesForQc = data
            .flatMap((item: any) => item.sampleRequirements || [])
            .filter((req: any) => req.noteForQc && req.noteForQc.trim())
            .map((req: any) => req.noteForQc.trim());

        const notesForRetains = data
            .flatMap((item: any) => item.sampleRequirements || [])
            .filter((req: any) => req.noteForRetains && req.noteForRetains.trim())
            .map((req: any) => req.noteForRetains.trim());

        const notesForOtherSamples = data
            .flatMap((item: any) => item.sampleRequirements || [])
            .filter((req: any) => req.noteForOtherSamples && req.noteForOtherSamples.trim())
            .map((req: any) => req.noteForOtherSamples.trim());

        // Build special instructions with notes
        const notesHtml = this.buildSpecialInstructionsHtml(
            notesForTesting,
            notesForQc,
            notesForRetains,
            notesForOtherSamples,
        );

        return this.buildHtmlTemplate(tableRows, notesHtml, formattedDate, documentNumber, signatureUrl);
    }

    /**
     * Build special instructions HTML section
     */
    private buildSpecialInstructionsHtml(
        notesForTesting: string[],
        notesForQc: string[],
        notesForRetains: string[],
        notesForOtherSamples: string[],
    ): string {
        let notesHtml = '';

        if (notesForTesting.length > 0) {
            notesHtml += `<div class="instructions-item">* Quantity to be sent to Testing Laboratory<br/>${notesForTesting.join('<br/>')}</div>`;
        } else {
            notesHtml += `<div class="instructions-item">* Quantity to be sent to Testing Laboratory</div>`;
        }

        if (notesForQc.length > 0) {
            notesHtml += `<div class="instructions-item">** Quantity to be sent to Quality Control Officer (Q&C)<br/>${notesForQc.join('<br/>')}</div>`;
        } else {
            notesHtml += `<div class="instructions-item">** Quantity to be sent to Quality Control Officer (Q&C)</div>`;
        }

        notesHtml += `<div class="instructions-address">
               <div style="font-weight: bold; margin-bottom: 8px;">Quality & Compliance Services Inc.</div>
               <div>2000 Argentia Road, Plaza 2, Suite 220</div>
               <div>Mississauga, ON</div>
               <div>L5N 1V8</div>
           </div>`;

        if (notesForRetains.length > 0) {
            notesHtml += `<div class="instructions-item" style="border-top: 1px solid black;">*** Quantity to be stored at the warehouse as retention sample<br/>${notesForRetains.join('<br/>')}</div>`;
        } else {
            notesHtml += `<div class="instructions-item" style="border-top: 1px solid black;">*** Quantity to be stored at the warehouse as retention sample</div>`;
        }

        if (notesForOtherSamples.length > 0) {
            notesHtml += `<div class="instructions-item" style="border-top: 1px solid black;">**** Quantity requested as Other samples (specify if requested by Client, Health Canada etc.)<br/>${notesForOtherSamples.join('<br/>')}</div>`;
        } else {
            notesHtml += `<div class="instructions-item" style="border-top: 1px solid black;">**** Quantity requested as Other samples (specify if requested by Client, Health Canada etc.)</div>`;
        }

        return notesHtml;
    }

    /**
     * Build complete HTML template
     */
    private buildHtmlTemplate(
        tableRows: string,
        notesHtml: string,
        formattedDate: string,
        documentNumber: string,
        signatureUrl: string | undefined | null
    ): string {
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
                        display: flex;
                        flex-direction: column;
                        gap: 10px;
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
                        display: flex;
                        align-items: center;
                        gap: 10px;
                    }
                    .signature-placeholder {
                        font-size: 12px;
                        color: #666;
                        margin-right: 5px;
                    }
                    .signature-image {
                        max-height: 60px;
                        max-width: 200px;
                        display: block;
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
                                <span style="font-weight: bold;">Receiving Report # PO # ${documentNumber}</span>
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
                        ${notesHtml}
                        <div class="instructions-footer">
                            (add or adjust rows as needed)
                        </div>
                    </div>

                    <!-- Signature Section -->
                    <div class="signature-section">
                    <div class="signature-label">Prepared by:</div>
                    
                    <div class="signature-box">
                        <span class="signature-placeholder">Signed by:</span>

                        ${signatureUrl
                ? `<img src="${signatureUrl}" alt="Signature" class="signature-image" />`
                : `<span class="signature-placeholder">__________</span>`
            }
                    </div>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    /**
     * Generate HTML for overview PDF
     */
    generateOverviewHTML(shipmentId: string, overviewData: any): string {
        const currentDate = new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });

        const generateSection = (title: string, fields: Record<string, any>) => {
            const rows = Object.entries(fields)
                .map(
                    ([label, value]) => `
                <tr>
                    <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: 500; width: 40%;">${label}</td>
                    <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${value || 'N/A'}</td>
                </tr>
            `,
                )
                .join('');

            return `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 18px; font-weight: 600; margin-bottom: 12px; color: #1f2937; border-bottom: 2px solid #10b981; padding-bottom: 8px;">
                    ${title}
                </h2>
                <table style="width: 100%; border-collapse: collapse;">
                    ${rows}
                </table>
            </div>
        `;
        };

        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body {
                    font-family: Arial, sans-serif;
                    margin: 0;
                    padding: 20px;
                    color: #374151;
                }
                .header {
                    text-align: center;
                    margin-bottom: 32px;
                    padding-bottom: 16px;
                    border-bottom: 3px solid #10b981;
                }
                .header h1 {
                    margin: 0;
                    font-size: 24px;
                    color: #1f2937;
                }
                .header p {
                    margin: 8px 0 0 0;
                    color: #6b7280;
                    font-size: 14px;
                }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>Shipment Overview Summary</h1>
                <p>Shipment ID: ${shipmentId}</p>
                <p>Generated: ${currentDate}</p>
            </div>

            ${generateSection('Shipment Information', overviewData.shipmentInfo)}
            ${generateSection('Quality Control Officer (QCO) Review', overviewData.qcoReview)}
            ${generateSection('Documents Provided - Available and Acceptable', overviewData.documentsProvided)}
            ${generateSection('Testing Requirements', overviewData.testingRequirements)}
            ${generateSection('Disposition', overviewData.disposition)}
        </body>
        </html>
        `;
    }

    /**
     * Generate overview PDF buffer
     */
    async generateOverviewPDF(shipmentId: string, overviewData: any): Promise<Buffer> {
        const html = this.generateOverviewHTML(shipmentId, overviewData);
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
            this.logger.error('Error generating overview PDF:', error);
            throw error;
        } finally {
            if (browser) {
                await browser.close();
            }
        }
    }

    /**
     * Format date for PDF display
     */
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
