import { TestBed } from '@angular/core/testing';
import { TokenStorageService } from './token-storage.service';

describe('TokenStorageService', () => {
    let service: TokenStorageService;

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();

        TestBed.configureTestingModule({
            providers: [TokenStorageService],
        });
        service = TestBed.inject(TokenStorageService);
    });

    afterEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('saveTokens and getAccessToken/getRefreshToken', () => {
        it('should store tokens in sessionStorage when rememberMe is false', () => {
            service.saveTokens('at-123', 'rt-456', false);

            expect(sessionStorage.getItem('accessToken')).toBe('at-123');
            expect(sessionStorage.getItem('refreshToken')).toBe('rt-456');
            expect(localStorage.getItem('accessToken')).toBeNull();
        });

        it('should store tokens in localStorage when rememberMe is true', () => {
            service.saveTokens('at-123', 'rt-456', true);

            expect(localStorage.getItem('accessToken')).toBe('at-123');
            expect(localStorage.getItem('refreshToken')).toBe('rt-456');
            expect(sessionStorage.getItem('accessToken')).toBeNull();
        });

        it('should return access token from storage', () => {
            service.saveTokens('at-123', 'rt-456');
            expect(service.getAccessToken()).toBe('at-123');
        });

        it('should return refresh token from storage', () => {
            service.saveTokens('at-123', 'rt-456');
            expect(service.getRefreshToken()).toBe('rt-456');
        });

        it('should return null when no tokens stored', () => {
            expect(service.getAccessToken()).toBeNull();
            expect(service.getRefreshToken()).toBeNull();
        });

        it('should not store null accessToken', () => {
            service.saveTokens(null, 'rt-456');
            expect(sessionStorage.getItem('accessToken')).toBeNull();
            expect(sessionStorage.getItem('refreshToken')).toBe('rt-456');
        });

        it('should not store null refreshToken', () => {
            service.saveTokens('at-123', null);
            expect(sessionStorage.getItem('accessToken')).toBe('at-123');
            expect(sessionStorage.getItem('refreshToken')).toBeNull();
        });

        it('should store rememberMe preference', () => {
            service.saveTokens('at', 'rt', true);
            expect(localStorage.getItem('rememberMe')).toBe('true');
        });
    });

    describe('clearTokens', () => {
        it('should clear tokens from both storages', () => {
            localStorage.setItem('accessToken', 'at');
            sessionStorage.setItem('refreshToken', 'rt');

            service.clearTokens();

            expect(localStorage.getItem('accessToken')).toBeNull();
            expect(localStorage.getItem('refreshToken')).toBeNull();
            expect(sessionStorage.getItem('accessToken')).toBeNull();
            expect(sessionStorage.getItem('refreshToken')).toBeNull();
        });

        it('should clear rememberMe from both storages', () => {
            localStorage.setItem('rememberMe', 'true');
            sessionStorage.setItem('rememberMe', 'false');

            service.clearTokens();

            expect(localStorage.getItem('rememberMe')).toBeNull();
            expect(sessionStorage.getItem('rememberMe')).toBeNull();
        });

        it('should not clear remembered email', () => {
            localStorage.setItem('rememberedEmail', 'test@test.com');
            service.clearTokens();
            expect(localStorage.getItem('rememberedEmail')).toBe('test@test.com');
        });
    });

    describe('tokens$ observable', () => {
        it('should emit current tokens', (done: DoneFn) => {
            service.saveTokens('at', 'rt');
            service.tokens$.subscribe((tokens) => {
                expect(tokens.accessToken).toBe('at');
                expect(tokens.refreshToken).toBe('rt');
                done();
            });
        });

        it('should emit null tokens after clear', (done: DoneFn) => {
            service.saveTokens('at', 'rt');
            service.clearTokens();
            service.tokens$.subscribe((tokens) => {
                expect(tokens.accessToken).toBeNull();
                expect(tokens.refreshToken).toBeNull();
                done();
            });
        });
    });

    describe('remembered email', () => {
        it('should save and retrieve remembered email', () => {
            service.saveRememberedEmail('test@test.com');
            expect(service.getRememberedEmail()).toBe('test@test.com');
        });

        it('should return null when no email remembered', () => {
            expect(service.getRememberedEmail()).toBeNull();
        });

        it('should clear remembered email', () => {
            service.saveRememberedEmail('test@test.com');
            service.clearRememberedEmail();
            expect(service.getRememberedEmail()).toBeNull();
        });
    });

    describe('backward compatibility', () => {
        it('should find access token in localStorage even when rememberMe is false', () => {
            localStorage.setItem('accessToken', 'legacy-at');
            expect(service.getAccessToken()).toBe('legacy-at');
        });

        it('should find refresh token in sessionStorage', () => {
            sessionStorage.setItem('refreshToken', 'session-rt');
            expect(service.getRefreshToken()).toBe('session-rt');
        });
    });
});
