import { ChallengeState } from '@/app/shared/interfaces';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { ChallengeDto } from '@qc/shared';
import { ChallengeType, ChallengeDelivery, ChallengeReason, MfaType } from '@qc/shared/enums';
import { of, EMPTY } from 'rxjs';
import { map, exhaustMap, catchError, tap, withLatestFrom, switchMap } from 'rxjs/operators';
import { Action, Store } from '@ngrx/store';

import * as AuthActions from './auth.actions';
import {
    AuthService,
    AuthChallengeService,
    UserService,
    NotificationService,
    TokenStorageService,
    ChallengeStorageService,
} from '@/app/core/services';
import { selectRefreshToken } from './auth.selectors';

interface ActionWithStoragePayload extends Action {
    accessToken?: string | null;
    refreshToken?: string | null;
    authChallengeToken?: string | null;
    challenge?: ChallengeDto;
    otpAuthUri?: string | null;
    secretKey?: string | null;
}

@Injectable()
export class AuthEffects {
    readonly #actions$ = inject(Actions);
    readonly #authService = inject(AuthService);
    readonly #authChallengeService = inject(AuthChallengeService);
    readonly #userService = inject(UserService);
    readonly #notificationService = inject(NotificationService);
    readonly #tokenStorage = inject(TokenStorageService);
    readonly #challengeStorage = inject(ChallengeStorageService);
    readonly #router = inject(Router);
    readonly #store = inject(Store);

    login$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.login),
            exhaustMap((action) =>
                this.#authService.login(action.credentials).pipe(
                    map(({ data: { accessToken, refreshToken, authChallengeToken, challenge } }) =>
                        AuthActions.loginSuccess({
                            accessToken,
                            refreshToken,
                            authChallengeToken,
                            challenge,
                        }),
                    ),
                    catchError((error) => {
                        try {
                            let errorMessage = 'Invalid credentials';

                            if (error.status === 401) {
                                errorMessage = error.error?.message || 'Invalid email or password';
                            } else if (error.status === 429) {
                                errorMessage = 'Too many login attempts. Please try again later.';
                            } else if (error.status === 403) {
                                errorMessage = 'Your account has been locked. Please contact support.';
                            } else if (error.error?.message) {
                                errorMessage = error.error.message;
                            }

                            this.#notificationService.showError('Login Failed', errorMessage);
                        } catch (e) {
                            console.error('Failed to show notification', e);
                        }

                        return of(
                            AuthActions.loginFailure({
                                error: error.error?.message || 'Invalid email or password',
                            }),
                        );
                    }),
                ),
            ),
        ),
    );

    loginSuccess$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.loginSuccess),
                tap(({ accessToken, refreshToken, authChallengeToken, challenge }) => {
                    if (accessToken && refreshToken) {
                        this.#tokenStorage.saveTokens(accessToken, refreshToken);
                    }
                    if (challenge && authChallengeToken) {
                        switch (challenge.type) {
                            case 'MFA':
                                this.#router.navigate(['/auth/mfa-verify']);
                                break;
                            case 'MFAConfig':
                                this.#router.navigate(['/auth/mfa-setup']);
                                break;
                            case 'DeviceVerification':
                                this.#router.navigate(['/auth/device-verify']);
                                break;
                            default:
                                this.#router.navigate(['/profile']);
                        }
                    } else {
                        this.#router.navigate(['/profile']);
                    }
                }),
            ),
        { dispatch: false },
    );

    initiateMfaSetup$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.initiateMfaSetup),
            exhaustMap(({ mfaType, identifier }) =>
                this.#authChallengeService
                    .initMfaMethod({
                        type: mfaType as MfaType,
                        identifier,
                    })
                    .pipe(
                        map(({ data: { authChallengeToken, challenge, otpAuthUri, secretKey } }) =>
                            AuthActions.initiateMfaSetupSuccess({
                                authChallengeToken,
                                challenge,
                                otpAuthUri,
                                secretKey,
                            }),
                        ),
                        catchError((error) => {
                            this.#notificationService.showError(
                                'MFA Setup Failed',
                                error.error?.message || 'Could not set up MFA',
                            );
                            if (error.status === 401) {
                                this.#router.navigate(['/auth/login']);
                            }
                            return of(
                                AuthActions.initiateMfaSetupFailure({
                                    error: error.error?.message || 'MFA setup failed',
                                }),
                            );
                        }),
                    ),
            ),
        ),
    );

    verifyMfaCode$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.verifyMfaCode),
            exhaustMap((action) =>
                this.#authChallengeService
                    .verifyMfaOtp({
                        code: action.code,
                    })
                    .pipe(
                        map(({ data: { authChallengeToken, challenge } }) =>
                            AuthActions.verifyMfaCodeSuccess({
                                authChallengeToken,
                                challenge,
                            }),
                        ),
                        catchError((error) => {
                            this.#notificationService.showError(
                                'MFA Verification Failed',
                                error.error?.message || 'Invalid verification code',
                            );
                            if (error.status === 401) {
                                this.#router.navigate(['/auth/login']);
                            }
                            return of(
                                AuthActions.verifyMfaCodeFailure({
                                    error: error.error?.message || 'MFA verification failed',
                                }),
                            );
                        }),
                    ),
            ),
        ),
    );

    verifyMfaCodeSuccess$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.verifyMfaCodeSuccess),
            switchMap(({ challenge }) => {
                if (challenge && challenge.type === 'DeviceVerification') {
                    this.#router.navigate(['/auth/device-verify']);
                    return EMPTY;
                } else {
                    return of(AuthActions.completeLogin());
                }
            }),
        ),
    );

    verifyDevice$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.verifyDevice),
            exhaustMap((action) =>
                this.#authChallengeService
                    .verifyDevice({
                        code: action.code,
                    })
                    .pipe(
                        map(({ data: { authChallengeToken, challenge } }) =>
                            AuthActions.verifyDeviceSuccess({
                                authChallengeToken,
                                challenge,
                            }),
                        ),
                        catchError((error) => {
                            this.#notificationService.showError(
                                'Device Verification Failed',
                                error.error?.message || 'Invalid verification code',
                            );
                            if (error.status === 401) {
                                this.#router.navigate(['/auth/login']);
                            }
                            return of(
                                AuthActions.verifyDeviceFailure({
                                    error: error.error?.message || 'Device verification failed',
                                }),
                            );
                        }),
                    ),
            ),
        ),
    );

    verifyDeviceSuccess$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.verifyDeviceSuccess),
            map(() => AuthActions.completeLogin()),
        ),
    );

    completeLogin$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.completeLogin),
            exhaustMap(() =>
                this.#authService.completeLogin().pipe(
                    map(({ data: { authChallengeToken, challenge, accessToken, refreshToken } }) =>
                        AuthActions.completeLoginSuccess({
                            accessToken,
                            refreshToken,
                            authChallengeToken,
                            challenge,
                        }),
                    ),
                    catchError((error) => {
                        this.#notificationService.showError(
                            'Login Completion Failed',
                            error.error?.message || 'Failed to complete login process',
                        );
                        return of(
                            AuthActions.completeLoginFailure({
                                error: error.error?.message || 'Failed to complete login',
                            }),
                        );
                    }),
                ),
            ),
        ),
    );

    completeLoginSuccess$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.completeLoginSuccess),
                tap(({ accessToken, refreshToken }) => {
                    if (accessToken && refreshToken) {
                        this.#tokenStorage.saveTokens(accessToken, refreshToken);
                        this.#challengeStorage.clearChallenge();
                    }
                    this.#router.navigate(['/profile']);
                }),
            ),
        { dispatch: false },
    );

    loadUserProfile$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.loadUserProfile),
            exhaustMap(() =>
                this.#userService.getProfile().pipe(
                    map(({ data }) => AuthActions.loadUserProfileSuccess({ user: data })),
                    catchError((error) => {
                        this.#notificationService.showError(
                            'Profile Load Failed',
                            error.error?.message || 'Could not load your profile',
                        );
                        return of(
                            AuthActions.loadUserProfileFailure({
                                error: error.error?.message || 'Failed to load user profile',
                            }),
                        );
                    }),
                ),
            ),
        ),
    );

    loadUserProfileSuccess$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.loadUserProfileSuccess),
                tap(() => this.#router.navigate(['/profile'])),
            ),
        { dispatch: false },
    );

    refreshToken$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.refreshToken),
            withLatestFrom(this.#store.select(selectRefreshToken)),
            exhaustMap(([_, refreshToken]) => {
                const storedRefreshToken = refreshToken || this.#tokenStorage.getRefreshToken();

                if (!storedRefreshToken) {
                    this.#tokenStorage.clearTokens();
                    return EMPTY;
                }

                return this.#authService.refreshToken(storedRefreshToken).pipe(
                    map(({ data: { accessToken, refreshToken } }) =>
                        AuthActions.refreshTokenSuccess({
                            accessToken,
                            refreshToken,
                        }),
                    ),
                    catchError((error) => {
                        this.#notificationService.showError('Session Refresh Failed', 'Please login again');
                        return of(
                            AuthActions.refreshTokenFailure({
                                error: error.error?.message || 'Token refresh failed',
                            }),
                        );
                    }),
                );
            }),
        ),
    );

    refreshTokenSuccess$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.refreshTokenSuccess),
                tap(({ accessToken, refreshToken }) => {
                    if (accessToken && refreshToken) {
                        this.#tokenStorage.saveTokens(accessToken, refreshToken);
                    }
                }),
            ),
        { dispatch: false },
    );

    logout$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.logout),
            exhaustMap(() =>
                this.#authService.logout().pipe(
                    map(() => AuthActions.logoutSuccess()),
                    catchError(() => of(AuthActions.logoutSuccess())),
                ),
            ),
        ),
    );

    logoutSuccess$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.logoutSuccess),
                tap(() => {
                    this.#tokenStorage.clearTokens();
                    this.#challengeStorage.clearChallenge();
                    this.#router.navigate(['/auth/login']);
                }),
            ),
        { dispatch: false },
    );

    initAuthFromStorage$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.initAuthFromStorage),
            switchMap(() => {
                const accessToken = this.#tokenStorage.getAccessToken();
                const refreshToken = this.#tokenStorage.getRefreshToken();
                const challenge = this.#challengeStorage.getChallengeFromStorage();

                if (accessToken && refreshToken) {
                    return of(AuthActions.refreshTokenSuccess({ accessToken, refreshToken }));
                } else if (challenge) {
                    return of(
                        AuthActions.restoreChallengeState({
                            authChallengeToken: challenge.authChallengeToken!,
                            challenge: {
                                type: challenge.challengeType! as ChallengeType,
                                reason: challenge.challengeReason! as ChallengeReason,
                                delivery: challenge.challengeDelivery! as ChallengeDelivery,
                            },
                        }),
                    );
                } else {
                    return EMPTY;
                }
            }),
        ),
    );

    restoreChallengeState$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.restoreChallengeState),
                tap(({ challenge }) => {
                    if (challenge) {
                        switch (challenge.type) {
                            case 'MFA':
                                this.#router.navigate(['/auth/mfa-verify']);
                                break;
                            case 'MFAConfig':
                                this.#router.navigate(['/auth/mfa-setup']);
                                break;
                            case 'DeviceVerification':
                                this.#router.navigate(['/auth/device-verify']);
                                break;
                            default:
                                this.#router.navigate(['/auth/login']);
                        }
                    }
                }),
            ),
        { dispatch: false },
    );

    saveAuthDataToStorage$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(
                    AuthActions.loginSuccess,
                    AuthActions.initiateMfaSetupSuccess,
                    AuthActions.verifyMfaCodeSuccess,
                    AuthActions.verifyDeviceSuccess,
                    AuthActions.completeLoginSuccess,
                    AuthActions.refreshTokenSuccess,
                ),
                tap((action: ActionWithStoragePayload) => {
                    if (action.accessToken && action.refreshToken) {
                        this.#tokenStorage.saveTokens(action.accessToken, action.refreshToken);
                    }

                    if (action.authChallengeToken && action.challenge) {
                        const challengeStateToSave: ChallengeState = {
                            authChallengeToken: action.authChallengeToken,
                            challengeType: action.challenge.type || null,
                            challengeReason: action.challenge.reason || null,
                            challengeDelivery: action.challenge.delivery || null,
                        };
                        if (action.otpAuthUri) {
                            challengeStateToSave.otpAuthUri = action.otpAuthUri;
                        }
                        if (action.secretKey) {
                            challengeStateToSave.secretKey = action.secretKey;
                        }
                        this.#challengeStorage.saveChallenge(challengeStateToSave);
                    }

                    if (action.type === AuthActions.completeLoginSuccess.type) {
                        if (action.accessToken && action.refreshToken) {
                            this.#challengeStorage.clearChallenge();
                        }
                    }
                }),
            ),
        { dispatch: false },
    );
}
