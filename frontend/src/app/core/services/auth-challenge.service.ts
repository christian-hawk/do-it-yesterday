import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import {
    ChallengeBaseResponseDto,
    ChallengeDeviceVerifyRequestDto,
    ChallengeChangePasswordRequestDto,
    ChallengeInitMfaRequestDto,
    ChallengeInitMfaResponseDto,
    ChallengeVerifyOtpRequestDto,
    ChallengeChangeMfaRequestDto,
} from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class AuthChallengeService extends ApiService {
    protected get basePath(): string {
        return '/auth/challenge';
    }

    initMfaMethod(request: ChallengeInitMfaRequestDto) {
        return this.post<ChallengeInitMfaResponseDto>('init-mfa', request);
    }

    verifyOtp(request: ChallengeVerifyOtpRequestDto) {
        return this.post<ChallengeBaseResponseDto>('verify-otp', request);
    }

    resendOtp() {
        return this.post<ChallengeBaseResponseDto>('resend-otp');
    }

    changeMfa(request: ChallengeChangeMfaRequestDto) {
        return this.post<ChallengeBaseResponseDto>('change-mfa', request);
    }

    verifyDevice(request: ChallengeDeviceVerifyRequestDto) {
        return this.post<ChallengeBaseResponseDto>('verify-device', request);
    }

    changePassword(request: ChallengeChangePasswordRequestDto) {
        return this.post<ChallengeBaseResponseDto>('change-password', request);
    }
}
