import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, Subscription, timer } from 'rxjs';
import { ChallengeStorageService } from './challenge-storage.service';

@Injectable({
    providedIn: 'root',
})
export class ChallengeTimerService {
    readonly #challengeStorageService = inject(ChallengeStorageService);

    private timeRemaining$ = new BehaviorSubject<number | null>(null);
    private timerSubscription: Subscription | null = null;

    /**
     * Starts the challenge token countdown timer
     * @returns Observable that emits the remaining time in seconds
     */
    startTimer(): Observable<number | null> {
        this.stopTimer();

        const token = this.#challengeStorageService.getAuthChallengeToken();
        if (!token) {
            this.timeRemaining$.next(null);
            return this.timeRemaining$.asObservable();
        }

        try {
            const payload = this.parseJwt(token);
            if (!payload || !payload.exp) {
                this.timeRemaining$.next(null);
                return this.timeRemaining$.asObservable();
            }

            const updateTimer = () => {
                const currentTime = Math.floor(Date.now() / 1000);
                const timeLeft = payload.exp - currentTime;

                if (timeLeft <= 0) {
                    this.timeRemaining$.next(0);
                    this.handleExpiration();
                } else {
                    this.timeRemaining$.next(timeLeft);
                }
            };

            updateTimer();
            this.timerSubscription = timer(0, 1000).subscribe(() => {
                updateTimer();
            });
        } catch (e) {
            this.timeRemaining$.next(null);
        }

        return this.timeRemaining$.asObservable();
    }

    /**
     * Stops the countdown timer
     */
    stopTimer(): void {
        if (this.timerSubscription) {
            this.timerSubscription.unsubscribe();
            this.timerSubscription = null;
        }
    }

    /**
     * Resets the timer when a challenge is verified
     */
    resetTimer(): void {
        this.startTimer();
    }

    /**
     * Formats the time remaining into MM:SS
     * @param seconds Time in seconds
     * @returns Formatted time string
     */
    formatTimeRemaining(seconds: number | null): string {
        if (seconds === null) return '--:--';

        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.floor(seconds % 60);

        return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    /**
     * Handle token expiration
     */
    private handleExpiration(): void {
        this.stopTimer();
        this.#challengeStorageService.clearChallenge();
        window.location.reload();
    }

    /**
     * Parse JWT token
     */
    private parseJwt(token: string): any {
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(
                atob(base64)
                    .split('')
                    .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join(''),
            );
            return JSON.parse(jsonPayload);
        } catch (e) {
            return null;
        }
    }
}
