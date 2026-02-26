import { TestBed } from '@angular/core/testing';
import { ChallengeStorageService } from './challenge-storage.service';
import { createMockJwt, createExpiredJwt, createMockChallenge } from '@/app/+state/auth/testing/auth-test-helpers';

describe('ChallengeStorageService', () => {
    let service: ChallengeStorageService;

    beforeEach(() => {
        sessionStorage.clear();

        TestBed.configureTestingModule({
            providers: [ChallengeStorageService],
        });
        service = TestBed.inject(ChallengeStorageService);
    });

    afterEach(() => {
        sessionStorage.clear();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('saveChallenge and getAuthChallengeToken', () => {
        it('should save challenge token to sessionStorage', () => {
            const challenge = createMockChallenge({ authChallengeToken: 'ct-123' });
            service.saveChallenge(challenge);
            expect(service.getAuthChallengeToken()).toBe('ct-123');
        });

        it('should save challenge data separately from token', () => {
            const challenge = createMockChallenge({
                authChallengeToken: 'ct-123',
                challengeType: 'mfa',
                challengeReason: 'setup',
            });
            service.saveChallenge(challenge);

            const data = service.getChallengeData();
            expect(data).toBeTruthy();
            expect(data!.challengeType).toBe('mfa');
            // authChallengeToken should not be in challenge data (it's stored separately)
            expect((data as any).authChallengeToken).toBeUndefined();
        });

        it('should clear challenge when saving null', () => {
            const challenge = createMockChallenge({ authChallengeToken: 'ct-123' });
            service.saveChallenge(challenge);
            service.saveChallenge(null);
            expect(service.getAuthChallengeToken()).toBeNull();
        });

        it('should clear challenge when saving without authChallengeToken', () => {
            const challenge = createMockChallenge({ authChallengeToken: 'ct-123' });
            service.saveChallenge(challenge);
            service.saveChallenge({ challengeType: 'mfa' });
            expect(service.getAuthChallengeToken()).toBeNull();
        });
    });

    describe('clearChallenge', () => {
        it('should remove challenge data from sessionStorage', () => {
            service.saveChallenge(createMockChallenge({ authChallengeToken: 'ct' }));
            service.clearChallenge();
            expect(service.getAuthChallengeToken()).toBeNull();
            expect(service.getChallengeData()).toBeNull();
        });
    });

    describe('getChallengeData', () => {
        it('should return null when no challenge data stored', () => {
            expect(service.getChallengeData()).toBeNull();
        });

        it('should parse stored JSON data', () => {
            service.saveChallenge(
                createMockChallenge({ authChallengeToken: 'ct', challengeDelivery: 'sms' }),
            );
            const data = service.getChallengeData();
            expect(data!.challengeDelivery).toBe('sms');
        });
    });

    describe('isTokenExpired', () => {
        it('should return true when no token exists', () => {
            expect(service.isTokenExpired()).toBe(true);
        });

        it('should return true for expired JWT', () => {
            sessionStorage.setItem('authChallengeToken', createExpiredJwt());
            expect(service.isTokenExpired()).toBe(true);
        });

        it('should return false for valid JWT', () => {
            sessionStorage.setItem('authChallengeToken', createMockJwt());
            expect(service.isTokenExpired()).toBe(false);
        });

        it('should return true for invalid token format', () => {
            sessionStorage.setItem('authChallengeToken', 'not-a-jwt');
            expect(service.isTokenExpired()).toBe(true);
        });
    });

    describe('getChallengeFromStorage', () => {
        it('should return null when no token', () => {
            expect(service.getChallengeFromStorage()).toBeNull();
        });

        it('should return null when token is expired', () => {
            sessionStorage.setItem('authChallengeToken', createExpiredJwt());
            sessionStorage.setItem('challengeData', JSON.stringify({ challengeType: 'mfa' }));
            expect(service.getChallengeFromStorage()).toBeNull();
        });

        it('should return combined challenge when token is valid', () => {
            const validToken = createMockJwt();
            sessionStorage.setItem('authChallengeToken', validToken);
            sessionStorage.setItem('challengeData', JSON.stringify({ challengeType: 'mfa', challengeReason: 'setup' }));

            const result = service.getChallengeFromStorage();
            expect(result).toBeTruthy();
            expect(result!.authChallengeToken).toBe(validToken);
            expect(result!.challengeType).toBe('mfa');
        });

        it('should clear expired tokens on access', () => {
            sessionStorage.setItem('authChallengeToken', createExpiredJwt());
            sessionStorage.setItem('challengeData', JSON.stringify({ challengeType: 'mfa' }));
            service.getChallengeFromStorage();
            expect(sessionStorage.getItem('authChallengeToken')).toBeNull();
        });

        it('should return null when token valid but no data', () => {
            sessionStorage.setItem('authChallengeToken', createMockJwt());
            // No challenge data stored
            expect(service.getChallengeFromStorage()).toBeNull();
        });
    });
});
