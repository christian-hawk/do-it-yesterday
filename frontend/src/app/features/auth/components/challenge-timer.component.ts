import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChallengeTimerService } from '@/app/core/services/challenge-timer.service';

@Component({
    selector: 'app-challenge-timer',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="mb-12 text-sm text-center">
            <ng-container *ngIf="remainingTime !== null">
                <span [class.text-amber-500]="remainingTime <= 120" [class.text-rose-500]="remainingTime <= 60">
                    <span class="opacity-50 mr-1">Session expires in:</span
                    ><strong [class.opacity-50]="remainingTime > 120">{{ formattedTime }}</strong>
                </span>
            </ng-container>
        </div>
    `,
})
export class ChallengeTimerComponent implements OnInit {
    readonly #timerService = inject(ChallengeTimerService);
    readonly #destroyRef = inject(DestroyRef);

    public remainingTime: number | null = null;
    public formattedTime: string = '--:--';

    ngOnInit(): void {
        this.#timerService
            .startTimer()
            .pipe(takeUntilDestroyed(this.#destroyRef))
            .subscribe((time) => {
                this.remainingTime = time?.timeRemaining || null;
                this.formattedTime = this.#timerService.formatTimeRemaining(this.remainingTime);
            });
    }
}
