import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiService } from './api.service';

export interface ContactResponseDto {
    id: string;
    fullName: string;
    positionTitle?: string;
    email?: string;
    phone?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ContactService extends ApiService {
    protected override get basePath(): string {
        return '/contacts';
    }

    getContactById(contactId: string): Observable<ContactResponseDto> {
        return this.get<ContactResponseDto>(`/${contactId}`).pipe(
            map((response: any) => response.data.data || response.data),
        );
    }
}
