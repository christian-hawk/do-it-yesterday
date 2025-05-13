import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { ApiService } from './api.service';

import {
    LoginRequestDto,
    LoginResponseDto,
    RefreshTokenRequestDto,
    RefreshTokenResponseDto,
    PasswordRemindRequestDto,
    PasswordResetRequestDto,
    ChallengeDto,
} from '@qc/shared/dto';

interface AuthState {
    isLoggedIn: boolean;
    accessToken: string | null;
    refreshToken: string | null;
    authChallengeToken: string | null;
    challenge: ChallengeDto | null;
}

const initialState: AuthState = {
    isLoggedIn: false,
    accessToken: null,
    refreshToken: null,
    authChallengeToken: null,
    challenge: null,
};

@Injectable({ providedIn: 'root' })
export class AuthService extends ApiService {
    readonly #router = inject(Router);
    readonly #authState = signal<AuthState>(this.loadState());

    protected get basePath(): string {
        return '/auth';
    }

    getAccessToken(): string | null {
        return this.#authState().accessToken;
    }

    isAuthenticated(): boolean {
        return this.#authState().isLoggedIn && !!this.#authState().accessToken;
    }

    login(credentials: LoginRequestDto): Observable<LoginResponseDto> {
        return this.post<LoginResponseDto>('login', credentials).pipe(
            map((response) => response.data),
            tap((data) => {
                this.updateState({
                    isLoggedIn: !!data.accessToken,
                    accessToken: data.accessToken,
                    refreshToken: data.refreshToken,
                });

                if (data.authChallengeToken) {
                    this.updateChallenge(data.authChallengeToken, data.challenge);
                }
            }),
        );
    }

    completeLogin(): Observable<LoginResponseDto> {
        return this.post<LoginResponseDto>('login/complete').pipe(
            map((response) => response.data),
            tap((data) => {
                this.updateState({
                    isLoggedIn: !!data.accessToken,
                    accessToken: data.accessToken,
                    refreshToken: data.refreshToken,
                });

                console.log('data', data)

                this.clearChallengeToken();
            }),
        );
    }

    logout(): Observable<void> {
        const logoutRequest = this.post<void>('logout').pipe(
            tap(() => {
                this.clearState();
                this.#router.navigate(['/auth/login']);
            }),
        );

        return new Observable<void>((observer) => {
            logoutRequest.subscribe({
                next: () => {
                    observer.next();
                    observer.complete();
                },
                error: () => {
                    this.clearState();
                    this.#router.navigate(['/auth/login']);
                    observer.next();
                    observer.complete();
                },
            });
        });
    }

    refreshToken(): Observable<RefreshTokenResponseDto> {
        const refreshToken = this.#authState().refreshToken;

        if (!refreshToken) {
            this.clearState();
            this.#router.navigate(['/auth/login']);
            throw new Error('No refresh token available');
        }

        const request: RefreshTokenRequestDto = { refreshToken };

        return this.post<RefreshTokenResponseDto>('refresh', request).pipe(
            map((response) => response.data),
            tap((data) => {
                this.updateState({
                    isLoggedIn: !!data.accessToken,
                    accessToken: data.accessToken,
                    refreshToken: data.refreshToken,
                });
            }),
        );
    }

    forgotPassword(request: PasswordRemindRequestDto): Observable<void> {
        return this.postVoid('password/request', request);
    }

    resetPassword(request: PasswordResetRequestDto): Observable<void> {
        return this.postVoid('password/reset', request);
    }

    changePassword(currentPassword: string, newPassword: string): Observable<void> {
        return this.postVoid('password/change', { currentPassword, newPassword });
    }

    getCurrentChallenge(): ChallengeDto | null {
        return this.#authState().challenge;
    }

    getAuthChallengeToken(): string | null {
        return this.#authState().authChallengeToken;
    }

    updateChallenge(token: string, challenge: ChallengeDto | null = null): void {
        this.updateState({
            authChallengeToken: token,
            challenge,
        });

        localStorage.setItem('auth_challenge_token', token);
    }

    clearChallengeToken(): void {
        this.updateState({
            authChallengeToken: null,
            challenge: null,
        });
        localStorage.removeItem('auth_challenge_token');
    }

    private updateState(newState: Partial<AuthState>): void {
        this.#authState.update((state) => ({
            ...state,
            ...newState,
        }));

        this.saveState();
    }

    private clearState(): void {
        this.#authState.set(initialState);
        localStorage.removeItem('auth_state');
        localStorage.removeItem('auth_challenge_token');
    }

    private saveState(): void {
        localStorage.setItem(
            'auth_state',
            JSON.stringify({
                isLoggedIn: this.#authState().isLoggedIn,
                accessToken: this.#authState().accessToken,
                refreshToken: this.#authState().refreshToken,
                authChallengeToken: this.#authState().authChallengeToken,
            }),
        );
    }

    private loadState(): AuthState {
        const savedState = localStorage.getItem('auth_state');
        const savedChallengeToken = localStorage.getItem('auth_challenge_token');

        let state = initialState;

        if (savedState) {
            try {
                const parsedState = JSON.parse(savedState);
                state = {
                    ...initialState,
                    ...parsedState,
                };
            } catch {
                state = initialState;
            }
        }

        if (savedChallengeToken) {
            state.authChallengeToken = savedChallengeToken;
        }

        return state;
    }
}
