import { Injectable } from '@angular/core';
import { ApiService } from './api.service';

@Injectable({
    providedIn: 'root',
})
export class ShipmentService extends ApiService {
    protected get basePath(): string {
        return '/shipments';
    }

    /**
     * Generate Test Request PDF for a product in a shipment with all testing laboratories
     */
    async generateTestRequestPdf(
        shipmentId: string,
        productId: string,
        batchNumber: string,
        testingOrganizationId: string,
        testingType: string,
    ): Promise<void> {
        const blob = await this.http
            .post(
                `${this.apiUrl}/shipments/${shipmentId}/products/${productId}/generate-test-request-pdf`,
                {
                    batchNumber,
                    testingOrganizationId,
                    testingType,
                },
                { responseType: 'blob' },
            )
            .toPromise();

        if (blob) {
            // Create a download link and trigger download
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `test-request-${productId}.pdf`;
            link.click();
            window.URL.revokeObjectURL(url);
        }
    }

    /**
     * Generate Test Request PDF using customer-specific template (v2)
     */
    async generateTestRequestPdfV2(
        shipmentId: string,
        productId: string,
        formData: Record<string, any>,
    ): Promise<void> {
        try {
            const blob = await this.http
                .post(
                    `${this.apiUrl}/shipments/${shipmentId}/products/${productId}/generate-test-request-pdf-v2`,
                    formData,
                    { responseType: 'blob' },
                )
                .toPromise();

            if (blob) {
                // Create a download link and trigger download
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `test-request-${productId}-${Date.now()}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (error: any) {
            // When responseType is 'blob', errors come back as blobs and need to be parsed
            if (error?.error instanceof Blob) {
                try {
                    const text = await error.error.text();
                    const errorJson = JSON.parse(text);
                    if (errorJson?.message) {
                        throw new Error(errorJson.message);
                    }
                } catch (e) {
                    // If parsing fails, fall through to default error
                }
            } else if (error?.error?.message) {
                throw new Error(error.error.message);
            }
            throw error;
        }
    }
}
