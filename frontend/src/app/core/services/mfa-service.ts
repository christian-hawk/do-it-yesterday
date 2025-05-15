import { Injectable } from '@angular/core';
import { map } from 'rxjs';
import { ApiService } from './api.service';
import { MfaSetupRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto, MfaMethodResponseDto } from '@qc/shared/dto';
import { HttpHeaders } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class MfaService extends ApiService {
    protected get basePath(): string {
        return '/auth/mfa-methods';
    }

    getMfaMethods() {
        return this.getPaginated<MfaMethodResponseDto>('').pipe(map((response) => response.data));
    }

    setupMfaMethod(request: MfaSetupRequestDto) {
        return this.post<MfaSetupResponseDto>('', request).pipe(map((response) => response.data));
    }

    verifyOtp(mfaMethodId: string, request: MfaVerifyRequestDto) {
        return this.postVoid(`${mfaMethodId}/verify-otp`, request);
    }

    requestOtp(mfaMethodId: string) {
        return this.postVoid(`${mfaMethodId}/request-otp`);
    }

    deleteMfaMethod(mfaMethodId: string, request: { code: string; mfaMethodId: string }) {
        // Use postVoid with a custom header to make it act like a DELETE
        return this.http
            .request(
                'DELETE',
                `${this.apiUrl}/${this.basePath.replace(/^\/|\/$/g, '')}/${mfaMethodId.replace(/^\/|\/$/g, '')}`,
                {
                    body: request,
                    withCredentials: true,
                },
            )
            .pipe(map(() => undefined));
    }
}
