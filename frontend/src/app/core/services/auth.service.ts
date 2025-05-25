import { Injectable } from '@angular/core';
import { ApiService } from './api.service';

import {
    LoginRequestDto,
    LoginResponseDto,
    RefreshTokenRequestDto,
    RefreshTokenResponseDto,
    PasswordRemindRequestDto,
    PasswordResetRequestDto,
    ChallengeBaseResponseDto,
} from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class AuthService extends ApiService {
    protected get basePath(): string {
        return '/auth';
    }

    login(credentials: LoginRequestDto) {
        return this.post<LoginResponseDto>('login', credentials);
    }

    completeLogin() {
        return this.post<LoginResponseDto>('login/complete');
    }

    logout() {
        return this.postVoid('logout');
    }

    refreshToken(refreshToken: string) {
        const request: RefreshTokenRequestDto = { refreshToken };
        return this.post<RefreshTokenResponseDto>('refresh', request);
    }

    forgotPassword(request: PasswordRemindRequestDto) {
        return this.postVoid('password/request', request);
    }

    resetPassword(request: PasswordResetRequestDto) {
        return this.post<ChallengeBaseResponseDto>('password/reset', request);
    }

    changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
    }: {
        currentPassword: string;
        newPassword: string;
        confirmPassword: string;
    }) {
        return this.post<LoginResponseDto>('password/change', { currentPassword, newPassword, confirmPassword });
    }
}
