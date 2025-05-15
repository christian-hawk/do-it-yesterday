import { ChallengeState } from '@/app/shared/interfaces';
import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { ChallengeDto } from '@qc/shared';
import { ChallengeType, ChallengeDelivery, ChallengeReason, MfaType } from '@qc/shared/enums';
import { of, EMPTY, Observable } from 'rxjs';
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

    private handleAuthError(
        error: any,
        failureActionCreator: (props: { error: string }) => Action,
        notificationTitle: string,
        defaultErrorMessage: string,
        customErrorHandler?: (error: HttpErrorResponse) => void,
    ): Observable<Action> {
        let errorMessage = defaultErrorMessage;
        if (error instanceof HttpErrorResponse) {
            errorMessage = error.error?.message || defaultErrorMessage;
            if (customErrorHandler) {
                customErrorHandler(error);
            }
        } else if (error instanceof Error) {
            errorMessage = error.message;
        } else if (typeof error === 'string') {
            errorMessage = error;
        }
        try {
            this.#notificationService.showError(notificationTitle, errorMessage);
        } catch (e) {
            console.error('Failed to show notification', e);
        }
        return of(failureActionCreator({ error: errorMessage }));
    }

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
                    catchError((error: HttpErrorResponse) =>
                        this.handleAuthError(
                            error,
                            AuthActions.loginFailure,
                            'Login Failed',
                            'Invalid email or password',
                        ),
                    ),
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
                        this.#challengeStorage.clearChallenge();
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
                        catchError((error: HttpErrorResponse) =>
                            this.handleAuthError(
                                error,
                                AuthActions.initiateMfaSetupFailure,
                                'MFA Setup Failed',
                                'Could not set up MFA',
                                (httpError) => {
                                    if (httpError.status === 401) {
                                        this.#router.navigate(['/auth/login']);
                                    }
                                },
                            ),
                        ),
                    ),
            ),
        ),
    );

    verifyMfaCode$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.verifyMfaCode),
            exhaustMap((action) =>
                this.#authChallengeService
                    .verifyOtp({
                        code: action.code,
                    })
                    .pipe(
                        map(({ data: { authChallengeToken, challenge } }) =>
                            AuthActions.verifyMfaCodeSuccess({
                                authChallengeToken,
                                challenge,
                            }),
                        ),
                        catchError((error: HttpErrorResponse) =>
                            this.handleAuthError(
                                error,
                                AuthActions.verifyMfaCodeFailure,
                                'MFA Verification Failed',
                                'Invalid verification code',
                                (httpError) => {
                                    if (httpError.status === 401) {
                                        this.#router.navigate(['/auth/login']);
                                    }
                                },
                            ),
                        ),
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

    changeMfaMethod$ = createEffect(() =>
        this.#actions$.pipe(
            ofType(AuthActions.changeMfaMethod),
            exhaustMap((action) =>
                this.#authChallengeService
                    .changeMfa({
                        mfaMethodId: action.mfaMethodId,
                    })
                    .pipe(
                        map(({ data: { authChallengeToken, challenge } }) =>
                            AuthActions.changeMfaMethodSuccess({
                                authChallengeToken,
                                challenge,
                            }),
                        ),
                        catchError((error: HttpErrorResponse) =>
                            this.handleAuthError(
                                error,
                                AuthActions.changeMfaMethodFailure,
                                'Change MFA Method Failed',
                                'Could not change MFA method',
                                (httpError) => {
                                    if (httpError.status === 401) {
                                        this.#router.navigate(['/auth/login']);
                                    }
                                },
                            ),
                        ),
                    ),
            ),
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
                        catchError((error) =>
                            this.handleAuthError(
                                error,
                                AuthActions.verifyDeviceFailure,
                                'Device Verification Failed',
                                'Invalid verification code',
                                (httpError) => {
                                    if (httpError.status === 401) {
                                        this.#router.navigate(['/auth/login']);
                                    }
                                },
                            ),
                        ),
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
                    catchError((error) =>
                        this.handleAuthError(
                            error,
                            AuthActions.completeLoginFailure,
                            'Login Completion Failed',
                            'Failed to complete login process',
                        ),
                    ),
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
                        this.#challengeStorage.clearChallenge();
                        this.#tokenStorage.saveTokens(accessToken, refreshToken);
                    }
                    this.#router.navigate(['/']);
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
                    catchError((error) =>
                        this.handleAuthError(
                            error,
                            AuthActions.loadUserProfileFailure,
                            'Profile Load Failed',
                            'Could not load your profile',
                        ),
                    ),
                ),
            ),
        ),
    );

    loadUserProfileSuccess$ = createEffect(
        () =>
            this.#actions$.pipe(
                ofType(AuthActions.loadUserProfileSuccess),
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
                    catchError((error) =>
                        this.handleAuthError(
                            error,
                            AuthActions.refreshTokenFailure,
                            'Session Refresh Failed',
                            'Please login again',
                        ),
                    ),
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
