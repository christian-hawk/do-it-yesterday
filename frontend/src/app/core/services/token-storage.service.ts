import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface AuthTokens {
    accessToken: string | null;
    refreshToken: string | null;
}

@Injectable({
    providedIn: 'root',
})
export class TokenStorageService {
    private readonly ACCESS_TOKEN_KEY = 'accessToken';
    private readonly REFRESH_TOKEN_KEY = 'refreshToken';
    
    private tokensSubject = new BehaviorSubject<AuthTokens>({
        accessToken: this.getAccessToken(),
        refreshToken: this.getRefreshToken(),
    });

    tokens$: Observable<AuthTokens> = this.tokensSubject.asObservable();

    constructor() {
        this.loadTokensFromStorage();
    }

    getAccessToken(): string | null {
        return localStorage.getItem(this.ACCESS_TOKEN_KEY);
    }

    getRefreshToken(): string | null {
        return localStorage.getItem(this.REFRESH_TOKEN_KEY);
    }

    saveTokens(accessToken: string | null, refreshToken: string | null): void {
        if (accessToken) {
            localStorage.setItem(this.ACCESS_TOKEN_KEY, accessToken);
        } else {
            localStorage.removeItem(this.ACCESS_TOKEN_KEY);
        }

        if (refreshToken) {
            localStorage.setItem(this.REFRESH_TOKEN_KEY, refreshToken);
        } else {
            localStorage.removeItem(this.REFRESH_TOKEN_KEY);
        }

        this.tokensSubject.next({
            accessToken,
            refreshToken,
        });
    }

    clearTokens(): void {
        localStorage.removeItem(this.ACCESS_TOKEN_KEY);
        localStorage.removeItem(this.REFRESH_TOKEN_KEY);
        
        this.tokensSubject.next({
            accessToken: null,
            refreshToken: null,
        });
    }

    private loadTokensFromStorage(): void {
        const accessToken = localStorage.getItem(this.ACCESS_TOKEN_KEY);
        const refreshToken = localStorage.getItem(this.REFRESH_TOKEN_KEY);
        
        this.tokensSubject.next({
            accessToken,
            refreshToken,
        });
    }
} 