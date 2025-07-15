import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

export interface ChangeControlFormsResponseDto {
    id: string;
    productId: string;
    changeControlNumber: string;
    changeDescription: string;
    changeJustification: string;
    changeType: string;
    changeCategory: string;
    changeImpactAssessment: string;
    requesterName: string;
    requesterDepartment: string;
    requestDate: Date;
    targetImplementationDate: Date;
    actualImplementationDate: Date;
    approvalStatus: string;
    approverName: string;
    approvalDate: Date;
    implementationNotes: string;
    additionalDocuments: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateChangeControlFormsRequestDto {
    productId: string;
    changeControlNumber?: string;
    changeDescription?: string;
    changeJustification?: string;
    changeType?: string;
    changeCategory?: string;
    changeImpactAssessment?: string;
    requesterName?: string;
    requesterDepartment?: string;
    requestDate?: Date;
    targetImplementationDate?: Date;
    actualImplementationDate?: Date;
    approvalStatus?: string;
    approverName?: string;
    approvalDate?: Date;
    implementationNotes?: string;
    additionalDocuments?: string;
}

export interface UpdateChangeControlFormsRequestDto {
    changeControlNumber?: string;
    changeDescription?: string;
    changeJustification?: string;
    changeType?: string;
    changeCategory?: string;
    changeImpactAssessment?: string;
    requesterName?: string;
    requesterDepartment?: string;
    requestDate?: Date;
    targetImplementationDate?: Date;
    actualImplementationDate?: Date;
    approvalStatus?: string;
    approverName?: string;
    approvalDate?: Date;
    implementationNotes?: string;
    additionalDocuments?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ChangeControlFormsService extends ApiService {
    protected get basePath(): string {
        return '/products/change-control-forms';
    }

    getByProductId(productId: string): Observable<ChangeControlFormsResponseDto[]> {
        return this.getPaginated<ChangeControlFormsResponseDto>(`/products/${productId}/change-control-forms`).pipe(
            map((response) => response.data)
        );
    }

    create(data: CreateChangeControlFormsRequestDto): Observable<ChangeControlFormsResponseDto> {
        return this.post<ChangeControlFormsResponseDto>('', data).pipe(
            map((response) => response.data)
        );
    }

    update(id: string, data: UpdateChangeControlFormsRequestDto): Observable<ChangeControlFormsResponseDto> {
        return this.put<ChangeControlFormsResponseDto>(`${id}`, data).pipe(
            map((response) => response.data)
        );
    }

    deleteById(id: string): Observable<void> {
        return this.deleteVoid(id);
    }

    getAll(): Observable<ChangeControlFormsResponseDto[]> {
        return this.getPaginated<ChangeControlFormsResponseDto>('').pipe(
            map((response) => response.data)
        );
    }

    getById(id: string): Observable<ChangeControlFormsResponseDto> {
        return this.get<ChangeControlFormsResponseDto>(id).pipe(
            map((response) => response.data)
        );
    }
} 