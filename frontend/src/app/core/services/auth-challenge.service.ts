import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import {
    ChallengeBaseResponseDto,
    ChallengeDeviceVerifyRequestDto,
    ChallengeInitMFARequestDto,
    ChallengeInitMFAResponseDto,
    ChallengeVerifyOTPRequestDto,
    ChallengeChangeMFARequestDto,
} from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class AuthChallengeService extends ApiService {
    protected get basePath(): string {
        return '/auth/challenge';
    }

    initMfaMethod(request: ChallengeInitMFARequestDto) {
        return this.post<ChallengeInitMFAResponseDto>('init-mfa', request);
    }

    verifyOtp(request: ChallengeVerifyOTPRequestDto) {
        return this.post<ChallengeBaseResponseDto>('verify-otp', request);
    }

    changeMfa(request: ChallengeChangeMFARequestDto) {
        return this.post<ChallengeBaseResponseDto>('change-mfa', request);
    }

    verifyDevice(request: ChallengeDeviceVerifyRequestDto) {
        return this.post<ChallengeBaseResponseDto>('verify-device', request);
    }
}
