import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import { firstValueFrom } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class ShipmentService extends ApiService {
    protected get basePath(): string {
        return '/shipments';
    }

    async getSampleRequestFormData(shipmentId: string): Promise<any> {
        return await firstValueFrom(
            this.http.get(`${this.apiUrl}/shipments/${shipmentId}/sample-request-form/data`, {
                withCredentials: true,
            }),
        );
    }

    async generateSampleRequestPdfWithEditedData(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            approvedByUserId?: string | null;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForTesting?: string;
                qtyForIdTesting?: string;
                qtyForQc?: string;
                qtyForRetains?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
        },
    ): Promise<Blob> {
        try {
            const blob = await this.http
                .post(`${this.apiUrl}/shipments/${shipmentId}/sample-request-form/generate-pdf`, body, {
                    responseType: 'blob',
                    withCredentials: true,
                })
                .toPromise();

            if (!blob) {
                throw new Error('No PDF returned from server');
            }

            return blob;
        } catch (error: any) {
            if (error?.error instanceof Blob) {
                try {
                    const text = await error.error.text();
                    const errorJson = JSON.parse(text);
                    if (errorJson?.message) {
                        throw new Error(errorJson.message);
                    }
                } catch (e) {
                    console.error('Failed to parse error response:', e);
                }
            } else if (error?.error?.message) {
                throw new Error(error.error.message);
            }
            throw error;
        }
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
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `test-request-${productId}-${Date.now()}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (error: any) {
            if (error?.error instanceof Blob) {
                try {
                    const text = await error.error.text();
                    const errorJson = JSON.parse(text);
                    if (errorJson?.message) {
                        throw new Error(errorJson.message);
                    }
                } catch (e) {
                    console.error('Failed to parse error response:', e);
                }
            } else if (error?.error?.message) {
                throw new Error(error.error.message);
            }
            throw error;
        }
    }
}
