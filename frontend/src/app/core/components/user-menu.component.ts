import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';

@Component({
    selector: 'qc-user-menu',
    standalone: true,
    imports: [AsyncPipe, RouterLink],
    template: `
        <a routerLink="/settings">
            <div class="flex gap-3 text-white items-center overflow-hidden">
                <div class="w-10 h-10 rounded-full bg-black/20 flex shrink-0 items-center justify-center">
                    {{ ((user$ | async)?.email || '').charAt(0).toUpperCase() }}
                </div>
                <div class="flex flex-col grow-1 min-w-0">
                    <strong class="block text-ellipsis overflow-hidden whitespace-nowrap">{{
                        (user$ | async)?.email
                    }}</strong>
                    <small class="opacity-50 text-ellipsis overflow-hidden whitespace-nowrap">{{
                        (user$ | async)?.email
                    }}</small>
                </div>
            </div>
        </a>
    `,
})
export class UserMenuComponent {
    readonly #store = inject(Store);
    public readonly user$ = this.#store.select(AuthSelectors.selectUser);
}
