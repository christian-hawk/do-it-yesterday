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

    async finalizeSampleRequestPdfForDownload(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            approvedByUserId?: string | null;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForFullTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
        },
    ): Promise<Blob> {
        const blob = await this.http
            .post(`${this.apiUrl}/shipments/${shipmentId}/sample-request-form/download`, body, {
                responseType: 'blob',
                withCredentials: true,
            })
            .toPromise();

        if (!blob) {
            throw new Error('No PDF returned from server');
        }

        return blob;
    }

    async finalizeSampleRequestPdfForEmail(
        shipmentId: string,
        body: {
            lotNumber?: string;
            qcAddress?: string;
            approvedByUserId?: string | null;
            receiverEmail?: string;
            receiverEmails?: string[];
            subject?: string;
            messageBody?: string;
            rows: Array<{
                productId: string;
                sampleRequirementId: string;
                qtyForFullTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
                noteForQc?: string;
                noteForRetains?: string;
                noteForOtherSamples?: string;
            }>;
        },
    ): Promise<any> {
        return await firstValueFrom(
            this.http.post(`${this.apiUrl}/shipments/${shipmentId}/sample-request-form/email`, body, {
                withCredentials: true,
            }),
        );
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
                qtyForFullTesting?: string;
                qtyForIdTesting?: string;
                qtyForPackagingId?: string;
                qtyForLabTesting?: string;
                qtyForQc?: string;
                qtyForRetainsFull?: string;
                qtyForRetainsId?: string;
                qtyForRetainsLab?: string;
                qtyForOtherSamples?: string;
                noteForTesting?: string;
                noteForIdTesting?: string;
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


    async previewTestRequestPdf(
        shipmentId: string,
        productId: string,
        body: { batchNumber: string; testingOrganizationId: string; testingType: string },
    ): Promise<Blob> {
        const blob = await this.http
            .post(`${this.apiUrl}/shipments/${shipmentId}/products/${productId}/generate-test-request-pdf`, body, {
                responseType: 'blob',
                withCredentials: true,
            })
            .toPromise();

        if (!blob) {
            throw new Error('No PDF returned from server');
        }

        return blob;
    }

    async finalizeTestRequestPdfForDownload(
        shipmentId: string,
        productId: string,
        body: { batchNumber: string; testingOrganizationId: string; testingType: string },
    ): Promise<Blob> {
        const blob = await this.http
            .post(`${this.apiUrl}/shipments/${shipmentId}/products/${productId}/test-request-form/download`, body, {
                responseType: 'blob',
                withCredentials: true,
            })
            .toPromise();

        if (!blob) {
            throw new Error('No PDF returned from server');
        }

        return blob;
    }

    async finalizeTestRequestPdfForEmail(
        shipmentId: string,
        productId: string,
        body: {
            batchNumber: string;
            testingOrganizationId: string;
            testingType: string;
            receiverEmail?: string;
            receiverEmails?: string[];
            subject?: string;
            messageBody?: string;
        },
    ): Promise<any> {
        return await firstValueFrom(
            this.http.post(`${this.apiUrl}/shipments/${shipmentId}/products/${productId}/test-request-form/email`, body, {
                withCredentials: true,
            }),
        );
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
                    `${this.apiUrl}/shipments/${shipmentId}/products/${productId}/generate-test-request-pdf`,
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
