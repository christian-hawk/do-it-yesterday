import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class NullByteSanitizerInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const request = context.switchToHttp().getRequest();

        if (request.body) {
            request.body = this.sanitize(request.body);
        }
        if (request.query) {
            request.query = this.sanitize(request.query);
        }
        if (request.params) {
            request.params = this.sanitize(request.params);
        }

        return next.handle();
    }

    private sanitize(obj: any): any {
        if (typeof obj === 'string') {
            return obj.replace(/\0/g, '');
        }
        if (Array.isArray(obj)) {
            return obj.map((item) => this.sanitize(item));
        }
        if (obj && typeof obj === 'object') {
            const sanitized: Record<string, any> = {};
            for (const [key, value] of Object.entries(obj)) {
                sanitized[key] = this.sanitize(value);
            }
            return sanitized;
        }
        return obj;
    }
}
