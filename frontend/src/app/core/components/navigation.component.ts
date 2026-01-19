import { User } from '@/app/shared/interfaces';
import { Component, Output, EventEmitter } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIf } from '@angular/common';
import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';
import { SvgIconComponent } from 'angular-svg-icon';
import { UserRole } from '@qc/shared';

interface LinkItem {
    icon?: string;
    title: string;
    link: string[];
    exactLink?: boolean;
    hasPermission?: boolean;
    children?: LinkItem[];
}

@Component({
    selector: 'qc-navigation',
    standalone: true,
    imports: [SvgIconComponent, RouterLink, RouterLinkActive, NgIf],
    template: `
        <nav class="flex flex-col mt-8">
            <ul class="text-white" *ngIf="user">
                @for (menuItem of menuItems; track menuItem) {
                    <li class="py-1" *ngIf="menuItem.hasPermission === undefined || menuItem.hasPermission">
                        <a
                            class="flex content-center gap-3 px-8 py-3 border-s-4 border-transparent opacity-60 hover:opacity-100 transition-opacity"
                            [routerLink]="menuItem.link"
                            routerLinkActive="border-white opacity-100"
                            [routerLinkActiveOptions]="{
                                exact: menuItem?.exactLink || false,
                            }"
                            (click)="onMenuItemClick()"
                            #rla="routerLinkActive"
                        >
                            <svg-icon [src]="'icons/' + menuItem.icon + '.svg'"></svg-icon>
                            <span>{{ menuItem.title }}</span>
                        </a>
                        <ul
                            class="ms-18 me-5 mb-4 "
                            *ngIf="menuItem.children && menuItem.children.length && rla.isActive"
                        >
                            @for (menuItemChildren of menuItem.children; track menuItemChildren) {
                                <li
                                    *ngIf="
                                        menuItemChildren.hasPermission === undefined || menuItemChildren.hasPermission
                                    "
                                >
                                    <a
                                        class="flex items-center gap-2 py-1.5 opacity-60 hover:opacity-100 transition-opacity"
                                        [routerLink]="menuItemChildren.link"
                                        routerLinkActive="opacity-100"
                                        [routerLinkActiveOptions]="{
                                            exact: menuItemChildren?.exactLink || false,
                                        }"
                                        (click)="onMenuItemClick()"
                                    >
                                        <i *ngIf="menuItemChildren.icon" [class]="menuItemChildren.icon"></i>
                                        <span>{{ menuItemChildren.title }}</span>
                                    </a>
                                </li>
                            }
                        </ul>
                    </li>
                }
            </ul>
        </nav>
    `,
})
export class NavigationComponent {
    @Output() closeMenu = new EventEmitter<void>();

    public menuItems: LinkItem[] = [];
    public user: User | null = null;

    constructor(private store: Store) {
        this.store
            .select(AuthSelectors.selectUser)
            .pipe(takeUntilDestroyed())
            .subscribe((user) => {
                if (user === null) return;
                this.user = user;
                this.initMenuItems();
            });
    }

    initMenuItems() {
        if (!this.user) {
            return;
        }
        this.menuItems = [
            {
                icon: 'home',
                title: 'Dashboard',
                link: [''],
                hasPermission: true,
                exactLink: true,
            },
            {
                icon: 'archive',
                title: 'Projects',
                link: ['projects'],
                hasPermission: true,
            },
            {
                icon: 'archive',
                title: 'Dispositions',
                link: ['release'],
                hasPermission: true,
            },
            {
                icon: 'briefcase',
                title: 'Clients',
                link: ['clients'],
                hasPermission: true,
                children: [
                    {
                        title: 'Client Information Records',
                        link: ['clients/records'],
                        hasPermission: true,
                    },
                    {
                        title: 'Client Profiles',
                        link: ['clients/profiles'],
                        hasPermission: true,
                    },
                    {
                        title: 'Import & Export',
                        link: ['clients/import-export'],
                        hasPermission: true,
                    },
                    {
                        title: 'Access Control',
                        link: ['clients/access-control'],
                        hasPermission: true,
                    },
                    {
                        title: 'Settings & Configuration',
                        link: ['clients/settings'],
                        hasPermission: true,
                    },
                    {
                        title: 'Analytics & Reports',
                        link: ['clients/analytics'],
                        hasPermission: true,
                    },
                ],
            },
            {
                icon: 'mpd',
                title: 'MPD',
                link: ['mpd'],
                hasPermission: true,
                children: [
                    {
                        title: 'Products',
                        link: ['mpd/products'],
                        hasPermission: true,
                    },
                    {
                        title: 'Organizations',
                        link: ['mpd/organizations'],
                        hasPermission: true,
                    },
                ],
            },
            {
                icon: 'clipboard',
                title: 'Reports',
                link: ['reports'],
                hasPermission: true,
                children: [
                    {
                        title: 'Shipment Dashboard',
                        link: ['reports/shipments/status-dashboard'],
                        hasPermission: true,
                    },
                    {
                        title: 'Document Completeness',
                        link: ['reports/shipments/document-completeness'],
                        hasPermission: true,
                    },
                    {
                        title: 'Product Database',
                        link: ['reports/products/master-database'],
                        hasPermission: true,
                    },
                    {
                        title: 'Audit Logs',
                        link: ['reports/audit/system-logs'],
                        hasPermission: this.user?.role === UserRole.SYSTEM_ADMIN || this.user?.role === UserRole.AUDITOR,
                    },
                    {
                        title: 'Confirmatory Testing',
                        link: ['reports/confirmatory-testing'],
                        hasPermission: true,
                    },
                ],
            },
            {
                icon: 'annotation',
                title: 'Collaboration',
                link: ['collaboration'],
                hasPermission: true,
            },
            {
                icon: 'check-square',
                title: 'Compliance',
                link: ['compliance'],
                hasPermission: true,
                children: [
                    {
                        title: 'Document Comparison & Audit',
                        icon: 'pi pi-clone',
                        link: ['compliance/document-comparison'],
                        hasPermission: true,
                    },
                ],
            },
            {
                icon: 'bell',
                title: 'Notifications',
                link: ['notifications'],
                hasPermission: true,
                children: [
                    {
                        title: 'Security',
                        icon: 'pi pi-shield',
                        link: ['notifications/security'],
                        hasPermission: true,
                    },
                    {
                        title: 'Preferences',
                        icon: 'pi pi-cog',
                        link: ['notifications/preferences'],
                        hasPermission: true,
                    },
                ],
            },
            {
                icon: 'briefcase',
                title: 'Users Management',
                link: ['admin/users'],
                hasPermission: this.user?.role === UserRole.SYSTEM_ADMIN,
            },
        ];
    }

    onMenuItemClick() {
        this.closeMenu.emit();
    }
}
