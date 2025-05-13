import { SingleResponse } from '@/app/shared/types';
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

    initMfaMethod(request: ChallengeInitMFARequestDto): SingleResponse<ChallengeInitMFAResponseDto> {
        return this.post('init-mfa', request);
    }

    verifyMfaOtp(request: ChallengeVerifyMFARequestDto): SingleResponse<ChallengeBaseResponseDto> {
        return this.post('verify-otp', request);
    }

    verifyDevice(request: ChallengeDeviceVerifyRequestDto): SingleResponse<ChallengeBaseResponseDto> {
        return this.post('verify-device', request);
    }
}
