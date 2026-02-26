import { TestBed } from '@angular/core/testing';
import { HttpRequest, HttpHandler, HttpResponse } from '@angular/common/http';
import { FingerprintInterceptor } from './fingerprint.interceptor';
import { FingerprintService } from '@/app/core/services';
import { of } from 'rxjs';

describe('FingerprintInterceptor', () => {
    let interceptor: FingerprintInterceptor;
    let fingerprintService: jasmine.SpyObj<FingerprintService>;
    let handler: jasmine.SpyObj<HttpHandler>;

    beforeEach(() => {
        fingerprintService = jasmine.createSpyObj('FingerprintService', ['getFingerprint']);
        handler = jasmine.createSpyObj('HttpHandler', ['handle']);
        handler.handle.and.returnValue(of(new HttpResponse({ status: 200 })));

        TestBed.configureTestingModule({
            providers: [
                FingerprintInterceptor,
                { provide: FingerprintService, useValue: fingerprintService },
            ],
        });

        interceptor = TestBed.inject(FingerprintInterceptor);
    });

    it('should be created', () => {
        expect(interceptor).toBeTruthy();
    });

    it('should add x-device-fingerprint header when fingerprint is available', (done: DoneFn) => {
        fingerprintService.getFingerprint.and.returnValue(of('fp-abc123'));
        const request = new HttpRequest('GET', '/api/test');

        interceptor.intercept(request, handler).subscribe(() => {
            const clonedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(clonedRequest.headers.get('x-device-fingerprint')).toBe('fp-abc123');
            done();
        });
    });

    it('should not add header when fingerprint is null', (done: DoneFn) => {
        fingerprintService.getFingerprint.and.returnValue(of(null));
        const request = new HttpRequest('GET', '/api/test');

        interceptor.intercept(request, handler).subscribe(() => {
            const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(passedRequest.headers.has('x-device-fingerprint')).toBe(false);
            done();
        });
    });

    it('should pass the original request URL through', (done: DoneFn) => {
        fingerprintService.getFingerprint.and.returnValue(of('fp'));
        const request = new HttpRequest<{ key: string }>('POST', '/api/data', { key: 'value' });

        interceptor.intercept(request, handler).subscribe(() => {
            const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(passedRequest.url).toBe('/api/data');
            done();
        });
    });
});
