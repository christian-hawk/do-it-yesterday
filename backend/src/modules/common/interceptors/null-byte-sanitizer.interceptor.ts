import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class NullByteSanitizerInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const request = context.switchToHttp().getRequest();

        if (request.body) {
            this.sanitizeInPlace(request.body);
        }
        if (request.query) {
            this.sanitizeInPlace(request.query);
        }
        if (request.params) {
            this.sanitizeInPlace(request.params);
        }

        return next.handle();
    }

    private sanitizeInPlace(obj: any): void {
        if (!obj || typeof obj !== 'object') {
            return;
        }

        for (const key of Object.keys(obj)) {
            const value = obj[key];
            if (typeof value === 'string') {
                obj[key] = value.replace(/\0/g, '');
            } else if (value && typeof value === 'object') {
                this.sanitizeInPlace(value);
            }
        }
    }

}
