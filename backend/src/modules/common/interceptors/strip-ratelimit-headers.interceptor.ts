import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class StripRateLimitHeadersInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        return next.handle().pipe(
            tap(() => {
                const response = context.switchToHttp().getResponse();
                response.removeHeader('x-ratelimit-limit');
                response.removeHeader('x-ratelimit-remaining');
                response.removeHeader('x-ratelimit-reset');
                response.removeHeader('retry-after');
            }),
        );
    }
}
