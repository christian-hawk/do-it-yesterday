import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Store } from '@ngrx/store';
import { AuthActions, AuthSelectors } from '@/app/+state/auth';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [CommonModule, RouterOutlet],
    template: `
        <div class="min-h-screen bg-gray-50">
            <router-outlet></router-outlet>
        </div>
    `,
})
export class AppComponent implements OnInit {
    readonly #store = inject(Store);
    user$ = this.#store.select(AuthSelectors.selectUser);

    ngOnInit(): void {
        this.#store.dispatch(AuthActions.initAuthFromStorage());
        this.user$.subscribe((user) => {
            if (!user) {
                this.#store.dispatch(AuthActions.loadUserProfile());
            }
        });
    }
}
