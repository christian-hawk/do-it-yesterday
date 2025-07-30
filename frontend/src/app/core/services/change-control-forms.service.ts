import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_CONFIG } from '@environments/environment';

export interface ChangeControlFormsResponseDto {
    id: string;
    productId: string;
    ccfNumber: string;
    description: string;
    status: string;
    dateOpened: Date;
    dateClosed: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateChangeControlFormsRequestDto {
    productId: string;
    ccfNumber?: string;
    description?: string;
    status?: string;
    dateOpened?: Date;
    dateClosed?: Date;
}

export interface UpdateChangeControlFormsRequestDto {
    ccfNumber?: string;
    description?: string;
    status?: string;
    dateOpened?: Date;
    dateClosed?: Date;
}

@Injectable({
    providedIn: 'root',
})
export class ChangeControlFormsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<ChangeControlFormsResponseDto[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/change-control-forms`)
            .pipe(map((response) => response.data || response));
    }

    create(data: CreateChangeControlFormsRequestDto): Observable<ChangeControlFormsResponseDto> {
        return this.http
            .post<any>(`${this.apiUrl}/${data.productId}/change-control-forms`, data)
            .pipe(map((response) => response.data || response));
    }

    update(
        productId: string,
        id: string,
        data: UpdateChangeControlFormsRequestDto,
    ): Observable<ChangeControlFormsResponseDto> {
        return this.http
            .patch<any>(`${this.apiUrl}/${productId}/change-control-forms/${id}`, data)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/change-control-forms/${id}`);
    }

    getAll(): Observable<ChangeControlFormsResponseDto[]> {
        return this.http
            .get<any>(`${APP_CONFIG.apiUrl}/change-control-forms`)
            .pipe(map((response) => response.data || response));
    }

    getById(id: string): Observable<ChangeControlFormsResponseDto> {
        return this.http
            .get<any>(`${APP_CONFIG.apiUrl}/change-control-forms/${id}`)
            .pipe(map((response) => response.data || response));
    }
}
