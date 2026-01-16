import { ContextNavigationComponent, HeaderComponent } from '@/app/shared/components';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { RouterModule } from '@angular/router';

import { Store } from '@ngrx/store';
import { AuthActions } from '@/app/+state/auth';

@Component({
    selector: 'qc-settings',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, RouterModule, HeaderComponent, ContextNavigationComponent],
    template: `
        <qc-header title="Settings">
            <p-button type="button" label="Logout" size="small" (click)="logout()" />
        </qc-header>
        <div class="flex flex-grow min-h-dvh overflow-auto ">
            <qc-context-navigation [menuItems]="menuItems" />
            <div class="flex-grow">
                <div class="p-10">
                    <router-outlet />
                </div>
            </div>
        </div>
    `,
})
export class SettingsComponent {
    readonly #store = inject(Store);
    readonly menuItems = [
        {
            title: 'Profile',
            link: ['/settings'],
            hasPermission: true,
            exactLink: true,
        },
        {
            title: 'Manage Devices',
            link: ['devices'],
            hasPermission: true,
            exactLink: true,
        },
        {
            title: 'Change Password',
            link: ['change-password'],
            hasPermission: true,
        },
        {
            title: 'MFA Methods',
            link: ['mfa-methods'],
            hasPermission: true,
        },
        {
            title: 'Signatures',
            link: ['signatures'],
            hasPermission: true,
        },
    ];

    logout() {
        this.#store.dispatch(AuthActions.logout());
    }
}
