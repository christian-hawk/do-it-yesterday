import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { MfaSetupRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto } from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class MfaService extends ApiService {
    protected get basePath(): string {
        return '/auth/mfa-methods';
    }

    getMfaMethods(): Observable<unknown[]> {
        return this.get<unknown[]>('').pipe(map((response) => response.data));
    }

    setupMfaMethod(request: MfaSetupRequestDto): Observable<MfaSetupResponseDto> {
        return this.post<MfaSetupResponseDto>('', request).pipe(map((response) => response.data));
    }

    verifyMfaMethod(mfaMethodId: string, request: MfaVerifyRequestDto): Observable<void> {
        return this.postVoid(`${mfaMethodId}/verify`, request);
    }
}
