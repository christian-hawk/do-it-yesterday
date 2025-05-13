import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { UserResponseDto } from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class AdminUserService extends ApiService {
    protected get basePath(): string {
        return '/admin/users';
    }

    getUsers(
        page = 1,
        limit = 10,
    ): Observable<{
        users: UserResponseDto[];
        totalCount: number;
        totalPages: number;
    }> {
        return this.getPaginated<UserResponseDto>('', { page, limit }).pipe(
            map((response) => ({
                users: response.data,
                totalCount: response.meta.totalCount,
                totalPages: response.meta.totalPages,
            })),
        );
    }

    getUserDetails(userId: string): Observable<UserResponseDto> {
        return this.get<UserResponseDto>(userId).pipe(map((response) => response.data));
    }
}
