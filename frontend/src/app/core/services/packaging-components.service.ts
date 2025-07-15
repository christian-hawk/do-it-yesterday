import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

export interface PackagingComponentsResponseDto {
    id: string;
    productId: string;
    componentType: string;
    componentName: string;
    componentDescription: string;
    componentSpecification: string;
    supplierId: string;
    supplierName: string;
    supplierPartNumber: string;
    materialType: string;
    qualityRequirements: string;
    testingRequirements: string;
    storageRequirements: string;
    leadTime: string;
    additionalNotes: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreatePackagingComponentsRequestDto {
    productId: string;
    componentType?: string;
    componentName?: string;
    componentDescription?: string;
    componentSpecification?: string;
    supplierId?: string;
    supplierName?: string;
    supplierPartNumber?: string;
    materialType?: string;
    qualityRequirements?: string;
    testingRequirements?: string;
    storageRequirements?: string;
    leadTime?: string;
    additionalNotes?: string;
}

export interface UpdatePackagingComponentsRequestDto {
    componentType?: string;
    componentName?: string;
    componentDescription?: string;
    componentSpecification?: string;
    supplierId?: string;
    supplierName?: string;
    supplierPartNumber?: string;
    materialType?: string;
    qualityRequirements?: string;
    testingRequirements?: string;
    storageRequirements?: string;
    leadTime?: string;
    additionalNotes?: string;
}

@Injectable({
    providedIn: 'root',
})
export class PackagingComponentsService extends ApiService {
    protected get basePath(): string {
        return '/products/packaging-components';
    }

    getByProductId(productId: string): Observable<PackagingComponentsResponseDto[]> {
        return this.getPaginated<PackagingComponentsResponseDto>(`/products/${productId}/packaging-components`).pipe(
            map((response) => response.data)
        );
    }

    create(data: CreatePackagingComponentsRequestDto): Observable<PackagingComponentsResponseDto> {
        return this.post<PackagingComponentsResponseDto>('', data).pipe(
            map((response) => response.data)
        );
    }

    update(id: string, data: UpdatePackagingComponentsRequestDto): Observable<PackagingComponentsResponseDto> {
        return this.put<PackagingComponentsResponseDto>(`${id}`, data).pipe(
            map((response) => response.data)
        );
    }

    deleteById(id: string): Observable<void> {
        return this.deleteVoid(id);
    }

    getAll(): Observable<PackagingComponentsResponseDto[]> {
        return this.getPaginated<PackagingComponentsResponseDto>('').pipe(
            map((response) => response.data)
        );
    }

    getById(id: string): Observable<PackagingComponentsResponseDto> {
        return this.get<PackagingComponentsResponseDto>(id).pipe(
            map((response) => response.data)
        );
    }
} 