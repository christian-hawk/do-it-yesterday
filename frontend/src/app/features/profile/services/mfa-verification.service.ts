import { Injectable, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MfaService } from '@/app/core/services/mfa-service';
import { MfaMethodResponseDto, MfaVerifyRequestDto } from '@qc/shared/dto';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class MfaVerificationService {
    #mfaService = inject(MfaService);
    #formBuilder = inject(FormBuilder);
    
    createOtpForm(): FormGroup {
        return this.#formBuilder.group({
            code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
        });
    }
    
    requestOtp(methodId: string): Observable<void> {
        return this.#mfaService.requestOtp(methodId);
    }
    
    verifyOtp(setupId: string, request: MfaVerifyRequestDto): Observable<any> {
        return this.#mfaService.verifyOtp(setupId, request);
    }
    
    deleteMfaMethod(methodId: string, deleteRequest: { code: string, mfaMethodId: string }): Observable<any> {
        return this.#mfaService.deleteMfaMethod(methodId, deleteRequest);
    }
} 