import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { SingleResponse } from '@/app/shared/types';

export interface UserSignature {
    id: string;
    userId: string;
    version: number;
    storageUri: string;
    originalFilename: string;
    mimeType: string;
    fileSize: number;
    createdAt: string;
    updatedAt: string;
    signedUrl?: string;
}

@Injectable({
    providedIn: 'root',
})
export class UserSignatureService extends ApiService {
    protected get basePath(): string {
        return '/users';
    }

    /**
     * Get user signature (only one per user)
     */
    getUserSignature(userId: string): SingleResponse<UserSignature | null> {
        return this.get<UserSignature | null>(`${userId}/signature`);
    }

    /**
     * Create or update user signature
     */
    createOrUpdateSignature(userId: string, file: File): SingleResponse<UserSignature> {
        const formData = new FormData();
        formData.append('file', file);

        return this.post<UserSignature>(`${userId}/signature`, formData);
    }

    /**
     * Delete user signature
     */
    deleteSignature(userId: string): Observable<void> {
        return this.deleteVoid(`${userId}/signature`);
    }
}
