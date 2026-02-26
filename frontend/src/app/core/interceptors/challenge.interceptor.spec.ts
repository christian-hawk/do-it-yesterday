import { TestBed } from '@angular/core/testing';
import { HttpRequest, HttpHandler, HttpResponse } from '@angular/common/http';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { ChallengeInterceptor } from './challenge.interceptor';
import { ChallengeStorageService } from '@/app/core/services';
import { initialAuthState } from '@/app/+state/auth/auth.state';
import { createMockJwt, createMockChallenge } from '@/app/+state/auth/testing/auth-test-helpers';
import { of } from 'rxjs';

describe('ChallengeInterceptor', () => {
    let interceptor: ChallengeInterceptor;
    let store: MockStore;
    let challengeStorage: jasmine.SpyObj<ChallengeStorageService>;
    let handler: jasmine.SpyObj<HttpHandler>;

    beforeEach(() => {
        challengeStorage = jasmine.createSpyObj('ChallengeStorageService', [
            'getAuthChallengeToken',
            'isTokenExpired',
            'clearChallenge',
        ]);

        handler = jasmine.createSpyObj('HttpHandler', ['handle']);
        handler.handle.and.returnValue(of(new HttpResponse({ status: 200 })));

        TestBed.configureTestingModule({
            providers: [
                ChallengeInterceptor,
                provideMockStore({
                    initialState: { auth: initialAuthState },
                }),
                { provide: ChallengeStorageService, useValue: challengeStorage },
            ],
        });

        interceptor = TestBed.inject(ChallengeInterceptor);
        store = TestBed.inject(MockStore);
    });

    it('should be created', () => {
        expect(interceptor).toBeTruthy();
    });

    it('should add Authorization header when challenge token is in store', (done: DoneFn) => {
        const token = createMockJwt();
        store.setState({
            auth: {
                ...initialAuthState,
                challenge: createMockChallenge({ authChallengeToken: token }),
            },
        });

        const request = new HttpRequest('POST', '/api/challenge/verify', null);

        interceptor.intercept(request, handler).subscribe(() => {
            const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(passedRequest.headers.get('Authorization')).toBe(`Bearer ${token}`);
            done();
        });
    });

    it('should fall back to storage when no token in store', (done: DoneFn) => {
        store.setState({ auth: initialAuthState });

        const token = 'storage-token';
        challengeStorage.getAuthChallengeToken.and.returnValue(token);
        challengeStorage.isTokenExpired.and.returnValue(false);

        const request = new HttpRequest('POST', '/api/challenge/verify', null);

        interceptor.intercept(request, handler).subscribe(() => {
            const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(passedRequest.headers.get('Authorization')).toBe(`Bearer ${token}`);
            done();
        });
    });

    it('should clear expired storage token and not add header', (done: DoneFn) => {
        store.setState({ auth: initialAuthState });

        challengeStorage.getAuthChallengeToken.and.returnValue('expired-token');
        challengeStorage.isTokenExpired.and.returnValue(true);

        const request = new HttpRequest('POST', '/api/test', null);

        interceptor.intercept(request, handler).subscribe(() => {
            expect(challengeStorage.clearChallenge).toHaveBeenCalledTimes(1);
            const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(passedRequest.headers.has('Authorization')).toBe(false);
            done();
        });
    });

    it('should pass request without auth header when no token available', (done: DoneFn) => {
        store.setState({ auth: initialAuthState });
        challengeStorage.getAuthChallengeToken.and.returnValue(null);

        const request = new HttpRequest('GET', '/api/data');

        interceptor.intercept(request, handler).subscribe(() => {
            const passedRequest = handler.handle.calls.first().args[0] as HttpRequest<any>;
            expect(passedRequest.headers.has('Authorization')).toBe(false);
            done();
        });
    });
});
