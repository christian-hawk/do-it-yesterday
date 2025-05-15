import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { UserResponseDto } from '@qc/shared/dto';

@Injectable({ providedIn: 'root' })
export class UserService extends ApiService {
    protected get basePath(): string {
        return '/users';
    }

    getProfile() {
        return this.get<UserResponseDto>('me');
    }

    register(email: string, password: string): Observable<void> {
        return this.postVoid('register', { email, password });
    }

    verifyEmail(token: string): Observable<void> {
        return this.getVoid(`register/verify-email/${token}`);
    }

    resendVerification(email: string): Observable<void> {
        return this.postVoid('register/resend-verification', { email });
    }
}
