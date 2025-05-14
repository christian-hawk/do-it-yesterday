import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import {
    ChallengeBaseResponseDto,
    ChallengeDeviceVerifyRequestDto,
    ChallengeInitMFARequestDto,
    ChallengeInitMFAResponseDto,
    ChallengeVerifyMFARequestDto,
} from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class AuthChallengeService extends ApiService {
    protected get basePath(): string {
        return '/auth/challenge';
    }

    initMfaMethod(request: ChallengeInitMFARequestDto) {
        return this.post<ChallengeInitMFAResponseDto>('init-mfa', request);
    }

    verifyMfaOtp(request: ChallengeVerifyMFARequestDto) {
        return this.post<ChallengeBaseResponseDto>('verify-otp', request);
    }

    verifyDevice(request: ChallengeDeviceVerifyRequestDto) {
        return this.post<ChallengeBaseResponseDto>('verify-device', request);
    }
}
