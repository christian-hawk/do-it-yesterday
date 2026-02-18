import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export interface User {
    id: string;
    email: string;
    role: string;
    status: string;
    createdAt: string;
    updatedAt: string;
}

@Injectable({
    providedIn: 'root',
})
export class UsersService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/admin/users`;

    getAllUsers(): Observable<User[]> {
        const params = new HttpParams().set('limit', '100');
        return this.http.get<{ data: User[] }>(this.apiUrl, { params }).pipe(
            map(response => response.data || []),
            catchError(error => {
                console.error('Error fetching users:', error);
                return of([]);
            })
        );
    }

    searchUsers(searchTerm: string = '', page: number = 1, limit: number = 50): Observable<{ items: User[]; meta: any }> {
        const params = new HttpParams()
            .set('page', page.toString())
            .set('limit', limit.toString())
            .set('search', searchTerm);

        return this.http.get<{ data: User[]; meta: any }>(this.apiUrl, { params }).pipe(
            map(response => ({
                items: response.data || [],
                meta: response.meta || { totalCount: 0, totalPages: 0, currentPage: page, limit }
            })),
            catchError(error => {
                console.error('Error searching users:', error);
                return of({ items: [], meta: { totalCount: 0, totalPages: 0, currentPage: page, limit } });
            })
        );
    }

    getUser(id: string): Observable<User> {
        return this.http.get<{ data: User }>(`${this.apiUrl}/${id}`).pipe(
            map(response => response.data),
            catchError(error => {
                console.error('Error fetching user:', error);
                throw error;
            })
        );
    }
}
