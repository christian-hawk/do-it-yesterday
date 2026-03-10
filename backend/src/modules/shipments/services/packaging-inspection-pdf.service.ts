import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import puppeteer from 'puppeteer';
import { ProductEntity } from '@qc/modules/products/entities/product.entity';
import { ShipmentDocumentEntity } from '../entities/shipment-document.entity';
import { DocumentParsedFieldEntity } from '../entities/document-parsed-field.entity';
import { DocumentTableEntity } from '../entities/document-table.entity';
import { SignatureDataForPdfDto } from '@qc/modules/users/dto/user-signature.dto';
import { PdfGeneratorService } from './pdf-generator.service';

interface PackagingInspectionFormData {
    // Section 1: Receiving
    receivingDate?: string;
    receivingNumber?: string;
    brandProductNameStrength?: string;
    itemCode?: string;
    quantityReceived?: string;
    damages?: string;
    sampleIncludingRetains?: string;
    quantityAvailableForDisposition?: string;

    // Section 2: Product Inspection (container fields)
    dinNpnPrimary?: string;
    dinNpnSecondary?: string;
    dinNpnInsert?: string;
    dinNpnFrenchInsert?: string;
    lotNumberPrimary?: string;
    lotNumberSecondary?: string;
    lotNumberInsert?: string;
    lotNumberFrenchInsert?: string;
    expiryDatePrimary?: string;
    expiryDateSecondary?: string;
    expiryDateInsert?: string;
    expiryDateFrenchInsert?: string;

    // Section 2: Product Inspection
    productVisualInspectionAcceptable?: string;
    comments?: string;
    inspectedBy?: string;
    inspectionDate?: string;

    // Section 3: Packaging Component
    primaryFrontLabelCode?: string;
    primaryBackLabelCode?: string;
    secondaryCartonCode?: string;
    insertCodeOnInsert?: string;
    insertCodeOnFrenchInsert?: string;
    otherComponentCodes?: string;
    packagingInspectedBy?: string;
    packagingInspectionDate?: string;

    // Section 4: QCO Approvals
    meetsPackagingInspection?: string;
    meetsUniqueIdentifierCertificate?: string;
    physicalUicConfirmed?: string;
    deviationNumber?: string;
    approvedBy?: string;
    signatureReason?: string;
    recordApprovalDate?: string;

    inspectedByUserId?: string;
    packagingInspectedByUserId?: string;
    approvedByUserId?: string;
}

type PackagingInspectionSignatures = {
    inspectedBy?: SignatureDataForPdfDto | null;
    packagingInspectedBy?: SignatureDataForPdfDto | null;
    approvedBy?: SignatureDataForPdfDto | null;
};

@Injectable()
export class PackagingInspectionPdfService {
    private readonly logger = new Logger(PackagingInspectionPdfService.name);

    constructor(
        @InjectRepository(ProductEntity)
        private readonly productRepository: Repository<ProductEntity>,
        @InjectRepository(ShipmentDocumentEntity)
        private readonly shipmentDocumentsRepository: Repository<ShipmentDocumentEntity>,
        @InjectRepository(DocumentParsedFieldEntity)
        private readonly documentParsedFieldsRepository: Repository<DocumentParsedFieldEntity>,
        private readonly pdfGeneratorService: PdfGeneratorService,
    ) { }

    private escapeHtml(value: string): string {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Get packaging inspection form data (prefill)
     */
    async getPackagingInspectionFormData(shipmentId: string, productId: string): Promise<Record<string, any>> {
        const product = await this.productRepository.findOne({
            where: { id: productId },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${productId}" not found`);
        }

        const checklistDoc = await this.shipmentDocumentsRepository.findOne({
            where: {
                shipmentId,
                type: 'PhysicalInspectionChecklist',
            } as any,
        });

        const receivingInspectionDoc = await this.shipmentDocumentsRepository.findOne({
            where: {
                shipmentId,
                type: 'ReceivingInspectionForm',
            } as any,
        });

        let quantityReceived = 'N/A';
        let receivingNumber = 'N/A';
        if (receivingInspectionDoc) {
            const receivingParsedFields = await this.documentParsedFieldsRepository.find({
                where: { documentId: receivingInspectionDoc.id },
            });

            const quantityField = receivingParsedFields.find(
                (f) => f.fieldKey === 'product_and_package_details.quantity_received',
            );
            quantityReceived = quantityField?.valueText || 'N/A';

            const receivingNumberField = receivingParsedFields.find(
                (f) => f.fieldKey === 'report_metadata.document_number',
            );
            receivingNumber = receivingNumberField?.valueText || 'N/A';
        }

        // If Physical Inspection Checklist (QR-014) exists and has parsed fields, prefer it.
        if (checklistDoc) {
            const checklistFields = await this.documentParsedFieldsRepository.find({
                where: { documentId: checklistDoc.id } as any,
            });

            if (!Array.isArray(checklistFields) || checklistFields.length === 0) {
                const today = new Date().toISOString().split('T')[0];

                // Checklist exists but is not parsed yet; return minimal defaults rather than failing.
                return this.buildTemplateData(
                    product,
                    {
                        receivingDate: today,
                        receivingNumber,
                        quantityReceived,
                        damages: '0',
                        sampleIncludingRetains: '0',
                        dinNpnPrimary: 'N/A',
                        lotNumberPrimary: 'N/A',
                        expiryDatePrimary: 'N/A',
                        primaryFrontLabelCode: 'N/A',
                        primaryBackLabelCode: 'N/A',
                        otherComponentCodes: 'N/A',
                        meetsPackagingInspection: 'Yes',
                        physicalUicConfirmed: '',
                    },
                    {
                        quantityReceived,
                        dinNpn: 'N/A',
                        lotNumber: 'N/A',
                        expiryDate: 'N/A',
                        labelCode: 'N/A',
                        receivingNumber,
                    },
                );
            }

            if (Array.isArray(checklistFields) && checklistFields.length > 0) {
                const getText = (key: string): string | null => {
                    const f = checklistFields.find((x) => (x as any).fieldKey === key);
                    return (f as any)?.acceptedValueText || (f as any)?.valueText || null;
                };
                const getNumber = (key: string): string | null => {
                    const f = checklistFields.find((x) => (x as any).fieldKey === key);
                    const num = (f as any)?.acceptedValueNumber ?? (f as any)?.valueNumber;
                    return num === null || num === undefined ? null : String(num);
                };
                const getBoolean = (key: string): boolean | null => {
                    const f = checklistFields.find((x) => (x as any).fieldKey === key);
                    const b = (f as any)?.acceptedValueBoolean ?? (f as any)?.valueBoolean;
                    return b === null || b === undefined ? null : Boolean(b);
                };
                const getDateText = (key: string): string | null => {
                    const f = checklistFields.find((x) => (x as any).fieldKey === key);
                    return (f as any)?.acceptedValueDate || (f as any)?.valueDate || (f as any)?.acceptedValueText || (f as any)?.valueText || null;
                };

                // inspection_details is stored as a table via storeArraysAsTables() with table name "inspection_details"
                // We use it to prefill Primary/Secondary/Insert/French Insert fields.
                const tablesRepo = this.shipmentDocumentsRepository.manager.getRepository(DocumentTableEntity);
                const inspectionDetailsTable = await tablesRepo.findOne({
                    where: { documentId: checklistDoc.id, name: 'inspection_details' } as any,
                });

                const inspectionRows = Array.isArray(inspectionDetailsTable?.rows) ? inspectionDetailsTable.rows : [];

                const byContainerType = (containerType: string): any | null => {
                    const row = inspectionRows.find((r: any) => String(r?.container_type || '').toLowerCase() === containerType.toLowerCase());
                    return row || null;
                };

                const primaryRow = byContainerType('Primary');
                const secondaryRow = byContainerType('Secondary');
                const insertRow = byContainerType('Insert');
                const frenchInsertRow = byContainerType('French Insert');

                const visualOk = getBoolean('section_2_product_inspection.visual_inspection_acceptable');

                const today = new Date().toISOString().split('T')[0];

                const templateData = this.buildTemplateData(
                    product,
                    {
                        receivingDate: getDateText('section_1_receiving.receiving_date') || today,
                        receivingNumber: getText('section_1_receiving.receiving_number') || receivingNumber,
                        quantityReceived: getNumber('section_1_receiving.quantity_received') || quantityReceived,
                        damages: getNumber('section_1_receiving.damages') || '0',
                        sampleIncludingRetains: getNumber('section_1_receiving.retains_samples') || '0',

                        productVisualInspectionAcceptable:
                            visualOk === null || visualOk === undefined ? 'Yes' : visualOk ? 'Yes' : 'No',
                        comments: getText('section_2_product_inspection.comments') || '',
                        inspectedBy: getText('section_2_product_inspection.inspected_by') || '',
                        inspectionDate: getDateText('section_2_product_inspection.inspection_date') || '',

                        // Section 2 container fields
                        dinNpnPrimary: primaryRow?.din_npn || 'N/A',
                        dinNpnSecondary: secondaryRow?.din_npn || 'N/A',
                        dinNpnInsert: insertRow?.din_npn || 'N/A',
                        dinNpnFrenchInsert: frenchInsertRow?.din_npn || 'N/A',

                        lotNumberPrimary: primaryRow?.lot_number_shown || 'N/A',
                        lotNumberSecondary: secondaryRow?.lot_number_shown || 'N/A',
                        lotNumberInsert: insertRow?.lot_number_shown || 'N/A',
                        lotNumberFrenchInsert: frenchInsertRow?.lot_number_shown || 'N/A',

                        expiryDatePrimary: primaryRow?.expiry_date_shown || 'N/A',
                        expiryDateSecondary: secondaryRow?.expiry_date_shown || 'N/A',
                        expiryDateInsert: insertRow?.expiry_date_shown || 'N/A',
                        expiryDateFrenchInsert: frenchInsertRow?.expiry_date_shown || 'N/A',

                        // Section 3 codes
                        primaryFrontLabelCode: getText('section_3_packaging_component_codes.primary_front_label_code') || 'N/A',
                        primaryBackLabelCode: getText('section_3_packaging_component_codes.primary_back_label_code') || 'N/A',
                        secondaryCartonCode: getText('section_3_packaging_component_codes.secondary_carton_code') || 'N/A',
                        insertCodeOnInsert: getText('section_3_packaging_component_codes.insert_code') || 'N/A',
                        insertCodeOnFrenchInsert: getText('section_3_packaging_component_codes.french_insert_code') || 'N/A',
                        otherComponentCodes: getText('section_3_packaging_component_codes.other_component_codes') || 'N/A',
                        packagingInspectedBy: getText('section_3_packaging_component_codes.inspected_by') || '',
                        packagingInspectionDate: getDateText('section_3_packaging_component_codes.inspection_date') || '',

                        // Section 4 approvals
                        meetsPackagingInspection:
                            getBoolean('section_4_approvals.meets_packaging_inspection') === false ? 'No' : 'Yes',
                        meetsUniqueIdentifierCertificate:
                            getBoolean('section_4_approvals.meets_unique_identifier_certificate') === false ? 'No' : 'Yes',
                        physicalUicConfirmed: (() => {
                            const b = getBoolean('section_4_approvals.physical_uic_confirmed');
                            if (b === null || b === undefined) return '';
                            return b ? 'Yes' : 'No';
                        })(),
                        deviationNumber: getText('section_4_approvals.deviation_number') || '',
                        approvedBy: getText('section_4_approvals.approved_by') || '',
                        recordApprovalDate: getText('section_4_approvals.approval_date_time') || '',
                    },
                    {
                        // keep these parsedData fallbacks around for any missing template keys
                        quantityReceived,
                        dinNpn: 'N/A',
                        lotNumber: 'N/A',
                        expiryDate: 'N/A',
                        labelCode: 'N/A',
                        receivingNumber,
                    },
                );

                return templateData;
            }
        }

        const physicalInspectionDocs = await this.shipmentDocumentsRepository
            .createQueryBuilder('doc')
            .where('doc.shipmentId = :shipmentId', { shipmentId })
            .andWhere('doc.type = :type', { type: 'PhysicalInspectionPhoto' })
            .andWhere('doc.mimeType = :groupType', { groupType: 'image/group' })
            .getMany();

        const shipmentDocs = await this.shipmentDocumentsRepository.find({
            where: { shipmentId } as any,
        });
        const shipmentDocIds = shipmentDocs.map((doc) => doc.id);
        const shipmentParsedFields = await this.documentParsedFieldsRepository.find({
            where: shipmentDocIds.map((id) => ({ documentId: id })),
        });
        const lotNumberFields = shipmentParsedFields.filter(
            (f) =>
                (f.fieldKey === 'metadata.batch_lot_number' || f.fieldKey === 'product_and_package_details.batch_lot_number' || f.fieldKey === 'product_information.batch_lot_number') &&
                (f.acceptedValueText || f.valueText),
        );
        const lotNumbers = [...new Set(lotNumberFields.map((f) => f.acceptedValueText || f.valueText))].filter(Boolean);
        const lotNumber = lotNumbers.length > 0 ? lotNumbers.join(', ') : 'N/A';

        if (physicalInspectionDocs.length === 0) {
            const today = new Date().toISOString().split('T')[0];

            // No checklist and no photos available; allow manual entry with safe defaults.
            return this.buildTemplateData(
                product,
                {
                    receivingDate: today,
                    receivingNumber,
                    quantityReceived,
                    damages: '0',
                    sampleIncludingRetains: '0',
                    dinNpnPrimary: 'N/A',
                    lotNumberPrimary: lotNumber,
                    expiryDatePrimary: 'N/A',
                    primaryFrontLabelCode: 'N/A',
                    primaryBackLabelCode: 'N/A',
                    otherComponentCodes: 'N/A',
                    meetsPackagingInspection: 'Yes',
                    physicalUicConfirmed: '',
                },
                {
                    quantityReceived,
                    dinNpn: 'N/A',
                    lotNumber: lotNumber,
                    expiryDate: 'N/A',
                    labelCode: 'N/A',
                    receivingNumber,
                },
            );
        }

        const documentIds = physicalInspectionDocs.map((doc) => doc.id);
        const parsedFields = await this.documentParsedFieldsRepository.find({
            where: documentIds.map((id) => ({ documentId: id })),
        });


        const dinField = parsedFields.find((f) => f.fieldKey === 'din');
        const npnField = parsedFields.find((f) => f.fieldKey === 'npn');
        const dinNpn = dinField?.valueText || npnField?.valueText || 'N/A';

        const expiryDateField = parsedFields.find((f) => f.fieldKey === 'expiry_date');
        const expiryDate = expiryDateField?.valueText || expiryDateField?.valueDate?.toString() || 'N/A';

        const labelCodeField = parsedFields.find((f) => f.fieldKey === 'label_code');
        const labelCode = labelCodeField?.valueText || 'N/A';

        const today = new Date().toISOString().split('T')[0];

        const templateData = this.buildTemplateData(
            product,
            {
                receivingDate: today,
                quantityReceived,
                damages: '0',
                sampleIncludingRetains: '0',
                dinNpnPrimary: dinNpn,
                lotNumberPrimary: lotNumber,
                expiryDatePrimary: expiryDate,
                primaryFrontLabelCode: labelCode,
                primaryBackLabelCode: labelCode,
                otherComponentCodes: 'N/A',
                meetsPackagingInspection: 'Yes',
                physicalUicConfirmed: '',
            },
            {
                quantityReceived,
                dinNpn,
                lotNumber,
                expiryDate,
                labelCode,
                receivingNumber
            },
        );

        return templateData;
    }

    /**
     * Generate packaging inspection HTML
     */
    async generatePackagingInspectionHTML(
        shipmentId: string,
        productId: string,
        formData: PackagingInspectionFormData,
        signatures: PackagingInspectionSignatures | null = null,
        clientName?: string | null,
    ): Promise<string> {
        // Fetch product details
        const product = await this.productRepository.findOne({
            where: { id: productId },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${productId}" not found`);
        }

        const receivingInspectionDoc = await this.shipmentDocumentsRepository.findOne({
            where: {
                shipmentId,
                type: 'ReceivingInspectionForm',
            } as any,
        });

        let quantityReceived = 'N/A';
        let receivingNumber = 'N/A';

        if (receivingInspectionDoc) {
            const receivingParsedFields = await this.documentParsedFieldsRepository.find({
                where: { documentId: receivingInspectionDoc.id },
            });

            const quantityField = receivingParsedFields.find(
                (f) => f.fieldKey === 'product_and_package_details.quantity_received',
            );
            quantityReceived = quantityField?.valueText || 'N/A';

            const receivingNumberField = receivingParsedFields.find(
                (f) => f.fieldKey === 'report_metadata.document_number',
            );
            receivingNumber = receivingNumberField?.valueText || 'N/A';
        }

        const physicalInspectionDocs = await this.shipmentDocumentsRepository
            .createQueryBuilder('doc')
            .where('doc.shipmentId = :shipmentId', { shipmentId })
            .andWhere('doc.type = :type', { type: 'PhysicalInspectionPhoto' })
            .andWhere('doc.mimeType = :groupType', { groupType: 'image/group' })
            .getMany();

        const documentIds = physicalInspectionDocs.map((doc) => doc.id);
        if (documentIds.length > 0) {
            this.logger.log('documentIds:', documentIds);
        }
        const parsedFields = documentIds.length
            ? await this.documentParsedFieldsRepository.find({
                where: documentIds.map((id) => ({ documentId: id })),
            })
            : [];

        const shipmentDocs = await this.shipmentDocumentsRepository.find({
            where: { shipmentId } as any,
        });
        const shipmentDocIds = shipmentDocs.map((doc) => doc.id);
        const shipmentParsedFields = await this.documentParsedFieldsRepository.find({
            where: shipmentDocIds.map((id) => ({ documentId: id })),
        });

        const dinField = parsedFields.find((f) => f.fieldKey === 'din');
        const npnField = parsedFields.find((f) => f.fieldKey === 'npn');
        const dinNpn = dinField?.valueText || npnField?.valueText || 'N/A';

        const lotNumberFields = shipmentParsedFields.filter(
            (f) =>
                (f.fieldKey === 'metadata.batch_lot_number' || f.fieldKey === 'product_and_package_details.batch_lot_number' || f.fieldKey === 'product_information.batch_lot_number') &&
                (f.acceptedValueText || f.valueText),
        );
        const lotNumbers = [...new Set(lotNumberFields.map((f) => f.acceptedValueText || f.valueText))].filter(Boolean);
        const lotNumber = lotNumbers.length > 0 ? lotNumbers.join(', ') : 'N/A';

        const expiryDateField = parsedFields.find((f) => f.fieldKey === 'expiry_date');
        const expiryDate = expiryDateField?.valueText || expiryDateField?.valueDate?.toString() || 'N/A';

        // Extract Label Code from parsed fields
        const labelCodeField = parsedFields.find((f) => f.fieldKey === 'label_code');
        const labelCode = labelCodeField?.valueText || 'N/A';

        const inspectedBySignatureHtml = this.pdfGeneratorService.buildSignatureBlockHtml(signatures?.inspectedBy || null);
        const packagingInspectedBySignatureHtml = this.pdfGeneratorService.buildSignatureBlockHtml(
            signatures?.packagingInspectedBy || null,
        );
        const approvedBySignatureHtml = this.pdfGeneratorService.buildSignatureBlockHtml(signatures?.approvedBy || null);

        // Build template data
        const templateData = this.buildTemplateData(product, formData, {
            quantityReceived,
            dinNpn,
            lotNumber,
            expiryDate,
            labelCode,
            receivingNumber,
        });

        // Build HTML template
        const html = this.buildHtmlTemplate(
            templateData,
            inspectedBySignatureHtml,
            packagingInspectedBySignatureHtml,
            approvedBySignatureHtml,
            clientName,
        );

        return html;
    }

    /**
     * Build template data object
     */
    private buildTemplateData(
        product: ProductEntity,
        formData: PackagingInspectionFormData,
        parsedData: {
            quantityReceived: string;
            dinNpn: string;
            lotNumber: string;
            expiryDate: string;
            labelCode: string;
            receivingNumber?: string;
        },
    ): Record<string, any> {
        const productName = product.productName || 'N/A';
        const sizeWithUnit = product.size || 'N/A';
        const strength = product.dosageStrength || 'N/A';
        const brandProductNameStrength = formData.brandProductNameStrength || `${productName}, ${sizeWithUnit}, ${strength}`;

        const itemCode = formData.itemCode || product.clientProductNumber || 'N/A';

        const quantityReceivedValue = formData.quantityReceived || parsedData.quantityReceived;
        const damagesValue = formData.damages ?? '0';
        const sampleIncludingRetainsValue = formData.sampleIncludingRetains ?? '0';
        const quantityReceivedNum = Number.parseFloat(quantityReceivedValue) || 0;
        const damagesNum = Number.parseFloat(damagesValue) || 0;
        const samplesNum = Number.parseFloat(sampleIncludingRetainsValue) || 0;
        const quantityAvailableForDisposition =
            formData.quantityAvailableForDisposition ?? (quantityReceivedNum - (damagesNum + samplesNum)).toString();

        return {
            receivingDate: formData.receivingDate || new Date().toISOString().split('T')[0],
            receivingNumber: formData.receivingNumber || parsedData.receivingNumber || 'N/A',
            quantityReceived: quantityReceivedValue,
            damages: damagesValue,
            sampleIncludingRetains: sampleIncludingRetainsValue,
            quantityAvailableForDisposition,
            brandProductNameStrength,
            itemCode,

            // Section 2: Product Inspection (from form with defaults)
            productVisualInspectionAcceptable: formData.productVisualInspectionAcceptable || 'Yes',
            productVisualInspectionYes: (formData.productVisualInspectionAcceptable || 'Yes') === 'Yes' ? 'x' : '',
            productVisualInspectionNo: formData.productVisualInspectionAcceptable === 'No' ? 'x' : '',
            inspectedBy: formData.inspectedBy || 'N/A',
            inspectionDate: formData.inspectionDate || 'N/A',

            // Section 2: Product Inspection (from database)
            dinNpnPrimary: formData.dinNpnPrimary || parsedData.dinNpn,
            dinNpnSecondary: formData.dinNpnSecondary || 'N/A',
            dinNpnInsert: formData.dinNpnInsert || 'N/A',
            dinNpnFrenchInsert: formData.dinNpnFrenchInsert || 'N/A',
            lotNumberPrimary: formData.lotNumberPrimary || parsedData.lotNumber,
            lotNumberSecondary: formData.lotNumberSecondary || 'N/A',
            lotNumberInsert: formData.lotNumberInsert || 'N/A',
            lotNumberFrenchInsert: formData.lotNumberFrenchInsert || 'N/A',
            expiryDatePrimary: formData.expiryDatePrimary || parsedData.expiryDate,
            expiryDateSecondary: formData.expiryDateSecondary || 'N/A',
            expiryDateInsert: formData.expiryDateInsert || 'N/A',
            expiryDateFrenchInsert: formData.expiryDateFrenchInsert || 'N/A',

            // Section 3: Packaging Component (from database and form with defaults)
            primaryFrontLabelCode: formData.primaryFrontLabelCode || parsedData.labelCode,
            primaryBackLabelCode: formData.primaryBackLabelCode || parsedData.labelCode,
            secondaryCartonCode: formData.secondaryCartonCode || 'N/A',
            insertCodeOnInsert: formData.insertCodeOnInsert || 'N/A',
            insertCodeOnFrenchInsert: formData.insertCodeOnFrenchInsert || 'N/A',
            otherComponentCodes: formData.otherComponentCodes || 'N/A',
            packagingInspectedBy: formData.packagingInspectedBy || 'N/A',
            packagingInspectionDate: formData.packagingInspectionDate || 'N/A',

            // Section 4: QCO Approvals (from form with defaults)
            meetsPackagingInspection: formData.meetsPackagingInspection || 'Yes',
            meetsPackagingInspectionYes: (formData.meetsPackagingInspection || 'Yes') === 'Yes' ? 'x' : '',
            meetsPackagingInspectionNo: formData.meetsPackagingInspection === 'No' ? 'x' : '',
            deviationNumber: formData.deviationNumber || '',
            meetsUniqueIdentifierCertificate: formData.meetsUniqueIdentifierCertificate || 'Yes',
            meetsUniqueIdentifierCertificateYes:
                (formData.meetsUniqueIdentifierCertificate || 'Yes') === 'Yes' ? 'x' : '',
            meetsUniqueIdentifierCertificateNo: formData.meetsUniqueIdentifierCertificate === 'No' ? 'x' : '',
            physicalUicConfirmed: formData.physicalUicConfirmed || '',
            physicalUicConfirmedYes: formData.physicalUicConfirmed === 'Yes' ? 'x' : '',
            physicalUicConfirmedNo: formData.physicalUicConfirmed === 'No' ? 'x' : '',
            approvedBy: formData.approvedBy || 'N/A',
            signatureReason: formData.signatureReason || 'N/A',
            recordApprovalDate:
                formData.recordApprovalDate || this.pdfGeneratorService.formatSigningDateTime(new Date()) || 'N/A',

            // Metadata
            generatedDate: new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
            }),
            documentId: `PI-${Date.now()}`,
        };
    }

    /**
     * Build HTML template
     */
    private buildHtmlTemplate(
        data: Record<string, any>,
        inspectedBySignatureHtml: string,
        packagingInspectedBySignatureHtml: string,
        approvedBySignatureHtml: string,
        clientName?: string | null,
    ): string {
        const displayClientName = (clientName || '').trim() || 'GEA Farm Technologies, Inc.';
        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        @page {
            size: A4;
            margin: 15mm;
        }
        body {
            font-family: Arial, sans-serif;
            font-size: 9pt;
            line-height: 1.2;
            color: #000;
        }
        .document-header {
            display: table;
            width: 100%;
            border: 2px solid #000;
            margin-bottom: 5px;
        }
        .header-row {
            display: table-row;
        }
        .header-cell {
            display: table-cell;
            border: 1px solid #000;
            padding: 8px;
            vertical-align: middle;
        }
        .logo-cell {
            width: 30%;
            text-align: center;
        }
        .title-cell {
            width: 50%;
            text-align: center;
        }
        .code-cell {
            width: 20%;
            text-align: center;
        }
        .company-name {
            font-size: 8pt;
            margin-bottom: 5px;
        }
        .quality-record {
            font-weight: bold;
            font-size: 11pt;
            margin-bottom: 5px;
        }
        .doc-title {
            font-size: 12pt;
            font-weight: bold;
        }
        .doc-code {
            font-weight: bold;
            font-size: 10pt;
        }
        .section-header {
            background-color: #e0e0e0;
            border: 1px solid #000;
            padding: 4px 8px;
            font-weight: bold;
            text-align: center;
            margin-top: 3px;
        }
        .field-row {
            border: 1px solid #000;
            border-top: none;
            padding: 4px 8px;
            min-height: 25px;
        }
        .field-label {
            font-weight: normal;
            display: inline;
        }
        .field-value {
            display: inline;
            margin-left: 5px;
        }
        .two-col {
            display: table;
            width: 100%;
        }
        .col-left {
            display: table-cell;
            width: 50%;
            border-right: 1px solid #000;
            padding-right: 8px;
        }
        .col-right {
            display: table-cell;
            width: 50%;
            padding-left: 8px;
        }
        .checkbox-row {
            border: 1px solid #000;
            border-top: none;
            padding: 8px;
        }
        .checkbox {
            display: inline-block;
            width: 14px;
            height: 14px;
            border: 2px solid #000;
            margin: 0 5px 0 15px;
            vertical-align: middle;
            text-align: center;
            line-height: 14px;
            font-size: 12px;
        }
        .checkbox.checked::before {
            content: "☒";
            font-weight: bold;
        }
        table.inspection-table {
            width: 100%;
            border-collapse: collapse;
            margin: 0;
        }
        table.inspection-table th,
        table.inspection-table td {
            border: 1px solid #000;
            padding: 6px;
            text-align: left;
            font-size: 9pt;
        }
        table.inspection-table th {
            background-color: #f5f5f5;
            font-weight: bold;
        }
        .comments-box {
            border: 1px solid #000;
            border-top: none;
            padding: 8px;
            min-height: 40px;
        }
        .signature-section {
            display: table;
            width: 100%;
        }
        .sig-left {
            display: table-cell;
            width: 60%;
            border: 1px solid #000;
            border-top: none;
            padding: 8px;
        }
        .sig-right {
            display: table-cell;
            width: 40%;
            border: 1px solid #000;
            border-top: none;
            border-left: none;
            padding: 8px;
        }
        .approval-row {
            border: 1px solid #000;
            border-top: none;
            margin: 0;
            padding: 4px 8px;
            line-height: 1.15;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .approval-label {
            display: inline-block;
            width: auto;
            flex: 1 1 auto;
        }
        .approval-checkboxes {
            display: inline-block;
            white-space: nowrap;
        }
        .approval-deviation {
            margin-left: auto;
            white-space: nowrap;
        }
    </style>
</head>
<body>
    <!-- Document Header -->
    <div class="document-header">
        <div class="header-row">
            <div class="header-cell logo-cell">
                <div class="company-name">${this.escapeHtml(displayClientName)}</div>
            </div>
            <div class="header-cell title-cell">
                <div class="quality-record">QUALITY RECORD</div>
                <div class="doc-title">Packaging Inspection Checklist</div>
            </div>
            <div class="header-cell code-cell">
                <div class="doc-code">QR-014-5</div>
            </div>
        </div>
    </div>

    <!-- Section 1 - Receiving -->
    <div class="section-header" style="margin-top: 20px;">Section 1 - Receiving</div>
    <div class="field-row">
        <span class="field-label">Receiving Date:</span>
        <span class="field-value">${data.receivingDate || ''}</span>
        <span style="margin-left: 100px;" class="field-label">Receiving #:</span>
        <span class="field-value">${data.receivingNumber || ''}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Brand, Product Name, Strength/Size:</span>
        <span class="field-value">${data.brandProductNameStrength || ''}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Item # Code:</span>
        <span class="field-value">${data.itemCode || ''}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Lot #:</span>
        <span class="field-value">${data.lotNumberPrimary || ''}</span>
    </div>
    <div class="field-row">
        <div class="two-col">
            <div class="col-left">
        <span class="field-label">Quantity Received:</span>
        <span class="field-value">${data.quantityReceived || ''}</span>
            </div>
            <div class="col-right">
                <span class="field-label">Damages:</span>
                <span class="field-value">${data.damages}</span>
            </div>
        </div>
    </div>
    <div class="field-row">
        <div class="two-col">
            <div class="col-left">
                <span class="field-label">Samples (Incl. Retains):</span>
                <span class="field-value">${data.sampleIncludingRetains || '0'}</span>
            </div>
            <div class="col-right">
                <span class="field-label">Quantity available for Disposition:</span>
                <span class="field-value">${data.quantityAvailableForDisposition || ''}</span>
            </div>
        </div>
    </div>

    <!-- Section 2 - Product Inspection -->
    <div class="section-header" style="margin-top: 20px;">Section 2 - Product Inspection</div>
    <div class="checkbox-row">
        <span class="field-label">Product Visual Inspection Found to be Acceptable</span><br>
        <span style="font-size: 8pt;">(i.e. no visible defects (e.g., missing cap, missing labels, cracked primary packaging))</span>
        <span class="checkbox ${data.productVisualInspectionAcceptable === 'Yes' ? 'checked' : ''}"></span> Yes
        <span class="checkbox ${data.productVisualInspectionAcceptable === 'No' ? 'checked' : ''}"></span> No (if no, describe in comments below)
    </div>
    
    <table class="inspection-table" style="border-top: none;">
        <thead>
            <tr>
                <th style="width: 20%;"></th>
                <th style="width: 20%;">On Primary Container</th>
                <th style="width: 20%;">On Secondary Container</th>
                <th style="width: 20%;">On Insert</th>
                <th style="width: 20%;">On French Insert</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>DIN / NPN # As Shown:</td>
                <td>${data.dinNpnPrimary || ''}</td>
                <td>${data.dinNpnSecondary || 'N/A'}</td>
                <td>${data.dinNpnInsert || 'N/A'}</td>
                <td>${data.dinNpnFrenchInsert || 'N/A'}</td>
            </tr>
            <tr>
                <td>Lot # As Shown:</td>
                <td>${data.lotNumberPrimary || ''}</td>
                <td>${data.lotNumberSecondary || 'N/A'}</td>
                <td>${data.lotNumberInsert || 'N/A'}</td>
                <td>${data.lotNumberFrenchInsert || 'N/A'}</td>
            </tr>
            <tr>
                <td>Expiry Date As Shown:</td>
                <td>${data.expiryDatePrimary || ''}</td>
                <td>${data.expiryDateSecondary || 'N/A'}</td>
                <td>${data.expiryDateInsert || 'N/A'}</td>
                <td>${data.expiryDateFrenchInsert || 'N/A'}</td>
            </tr>
        </tbody>
    </table>
    
    <div class="signature-section" >
        <div class="sig-left">
            <span class="field-label">Inspected by:</span>
            <span class="field-value">${data.inspectedBy || ''}</span>
            ${inspectedBySignatureHtml ? `<div style="margin-top: 8px;">${inspectedBySignatureHtml}</div>` : ''}
        </div>
        <div class="sig-right">
            <span class="field-label">Date:</span>
            <span class="field-value">${data.inspectionDate || ''}</span>
        </div>
    </div>

    <!-- Section 3 - Packaging Component Codes -->
    <div class="section-header" style="margin-top: 20px;">Section 3 - Packaging Component Codes</div>
    <div class="field-row">
        <span class="field-label">Primary Front Label Code:</span>
        <span class="field-value">${data.primaryFrontLabelCode || ''}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Primary Back Label Code:</span>
        <span class="field-value">${data.primaryBackLabelCode || ''}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Secondary Carton Code:</span>
        <span class="field-value">${data.secondaryCartonCode || 'N/A'}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Insert Code on Insert:</span>
        <span class="field-value">${data.insertCodeOnInsert || 'N/A'}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Insert Code on French Insert:</span>
        <span class="field-value">${data.insertCodeOnFrenchInsert || 'N/A'}</span>
    </div>
    <div class="field-row">
        <span class="field-label">Other component codes:</span>
        <span class="field-value">${data.otherComponentCodes || 'N/A'}</span>
    </div>
    <div class="signature-section">
        <div class="sig-left">
            <span class="field-label">Inspected by:</span>
            <span class="field-value">${data.packagingInspectedBy || ''}</span>
            ${packagingInspectedBySignatureHtml ? `<div style="margin-top: 8px;">${packagingInspectedBySignatureHtml}</div>` : ''}
        </div>
        <div class="sig-right">
            <span class="field-label">Date:</span>
            <span class="field-value">${data.packagingInspectionDate || ''}</span>
        </div>
    </div>

    <!-- Section 4 - QCO Packaging Component Approvals -->
    <div class="section-header" style="margin-top: 20px;">Section 4 - QCO Packaging Component Approvals</div>
    <div class="approval-row">
        <span class="approval-label">Meets Packaging Inspection:</span>
        <span class="approval-checkboxes">
            <span class="checkbox ${data.meetsPackagingInspectionYes ? 'checked' : ''}"></span> Yes
            <span class="checkbox ${data.meetsPackagingInspectionNo ? 'checked' : ''}"></span> No
        </span>
        <span class="approval-deviation"><span class="field-label">Deviation #:</span> <span class="field-value">${data.deviationNumber || ''}</span></span>
    </div>
    <div class="approval-row">
        <span class="approval-label">Meets Unique Identifier Certificate (as per QR-018):</span>
        <span class="approval-checkboxes">
            <span class="checkbox ${data.meetsUniqueIdentifierCertificateYes ? 'checked' : ''}"></span> Yes
            <span class="checkbox ${data.meetsUniqueIdentifierCertificateNo ? 'checked' : ''}"></span> No
        </span>
    </div>
    <div class="approval-row">
        <span class="approval-label">Physical UIC confirmed(e.g. through pictures), if applicable:</span>
        <span class="approval-checkboxes">
            <span class="checkbox ${data.physicalUicConfirmedYes ? 'checked' : ''}"></span> Yes
            <span class="checkbox ${data.physicalUicConfirmedNo ? 'checked' : ''}"></span> No
        </span>
    </div>
    <div class="signature-section">
        <div class="sig-left">
            <span class="field-label">Approved by:</span>
            <span class="field-value">${data.approvedBy || ''}</span>
            ${approvedBySignatureHtml ? `<div style="margin-top: 8px;">${approvedBySignatureHtml}</div>` : ''}
        </div>
        <div class="sig-right">
            <span class="field-label">Date:</span>
            <span class="field-value">${data.recordApprovalDate || ''}</span>
        </div>
    </div>

</body>
</html>
        `;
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

            await browser.close();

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
