import { HeaderComponent } from '@/app/shared/components';
import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ClientRecordsService } from '../../../core/services/client-records.service';

interface ClientStatistics {
    overview: {
        totalRecords: number;
        totalProducts: number;
        totalOrganizations: number;
        totalContacts: number;
    };
    recentActivity: Array<{
        type: string;
        clientName: string;
        timestamp: string;
        documentNumber: string;
    }>;
}

@Component({
    selector: 'qc-clients',
    standalone: true,
    imports: [HeaderComponent, CommonModule],
    template: `
        <qc-header title="Client Management" />

        <div class="p-10">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <!-- Client Information Records -->
                <button
                    (click)="navigateTo('/clients/records')"
                    class="cursor-pointer border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc hover:shadow-xl/5 transition-all duration-200 hover:border-lime-300 text-left w-full"
                >
                    <div class="p-6">
                        <div class="flex items-center mb-4">
                            <div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4">
                                <span class="material-symbols-outlined text-lime-500 text-2xl">description</span>
                            </div>
                            <h3 class="text-xl font-bold">Client Information Records</h3>
                        </div>
                        <p class="opacity-50 ">
                            Comprehensive client documentation including products, organizations, contacts, and process
                            configurations (QR-043-5).
                        </p>
                    </div>
                </button>

                <!-- Client Profiles -->
                <button
                    (click)="comingSoon('Client Profiles')"
                    class="cursor-pointer border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc hover:shadow-xl/5 transition-all duration-200 hover:border-lime-300 text-left w-full"
                >
                    <div class="p-6">
                        <div class="flex items-center mb-4">
                            <div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4">
                                <span class="material-symbols-outlined text-blue-500 text-2xl">business</span>
                            </div>
                            <h3 class="text-xl font-bold">Client Profiles</h3>
                        </div>
                        <p class="opacity-50 ">
                            Basic client profile management with company details, branding, and custom fields for
                            industry-specific classification.
                        </p>
                    </div>
                </button>

                <!-- Import & Export -->
                <button
                    (click)="comingSoon('Import & Export')"
                    class="cursor-pointer border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc hover:shadow-xl/5 transition-all duration-200 hover:border-lime-300 text-left w-full"
                >
                    <div class="p-6">
                        <div class="flex items-center mb-4">
                            <div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4">
                                <span class="material-symbols-outlined text-orange-500 text-2xl">import_export</span>
                            </div>
                            <h3 class="text-xl font-bold">Import & Export</h3>
                        </div>
                        <p class="opacity-50 ">
                            Bulk import client data from CSV/Excel files, export reports, and synchronize data with
                            external systems.
                        </p>
                    </div>
                </button>

                <!-- Access Control -->
                <button
                    (click)="comingSoon('Access Control')"
                    class="cursor-pointer border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc hover:shadow-xl/5 transition-all duration-200 hover:border-lime-300 text-left w-full"
                >
                    <div class="p-6">
                        <div class="flex items-center mb-4">
                            <div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4">
                                <span class="material-symbols-outlined text-red-500 text-2xl">lock</span>
                            </div>
                            <h3 class="text-xl font-bold">Access Control</h3>
                        </div>
                        <p class="opacity-50 ">
                            Client-based permissions, user assignments, role definitions, and team assignments with
                            audit logging.
                        </p>
                    </div>
                </button>

                <!-- Settings & Configuration -->
                <button
                    (click)="comingSoon('Settings & Configuration')"
                    class="cursor-pointer border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc hover:shadow-xl/5 transition-all duration-200 hover:border-lime-300 text-left w-full"
                >
                    <div class="p-6">
                        <div class="flex items-center mb-4">
                            <div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4">
                                <span class="material-symbols-outlined text-gray-500 text-2xl">settings</span>
                            </div>
                            <h3 class="text-xl font-bold">Settings & Configuration</h3>
                        </div>
                        <p class="opacity-50 ">
                            Client-specific settings, custom workflows, release process variations, and AI template
                            configurations.
                        </p>
                    </div>
                </button>

                <!-- Analytics & Reports -->
                <button
                    (click)="comingSoon('Analytics & Reports')"
                    class="cursor-pointer border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc hover:shadow-xl/5 transition-all duration-200 hover:border-lime-300 text-left w-full"
                >
                    <div class="p-6">
                        <div class="flex items-center mb-4">
                            <div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4">
                                <span class="material-symbols-outlined text-purple-500 text-2xl">analytics</span>
                            </div>
                            <h3 class="text-xl font-bold">Analytics & Reports</h3>
                        </div>
                        <p class="opacity-50 ">
                            Client activity metrics, performance reports, scheduled reporting options, and export
                            functionality.
                        </p>
                    </div>
                </button>
            </div>

            <!-- Quick Stats -->
            <div class="mt-8 border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <h3 class="text-xl font-bold mb-6">Quick Statistics</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div class="flex items-center gap-4">
                            <div
                                class="w-18 h-18 bg-lime-100 rounded-lg flex items-center justify-center flex-shrink-0"
                            >
                                <span class="material-symbols-outlined text-lime-500 text-2xl">description</span>
                            </div>
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="text-2xl font-bold">{{
                                        statistics()?.overview?.totalRecords || 0
                                    }}</span>
                                </div>
                                <div class=" opacity-50">Client Information Records</div>
                            </div>
                        </div>

                        <div class="flex items-center gap-4">
                            <div
                                class="w-18 h-18 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0"
                            >
                                <span class="material-symbols-outlined text-blue-500 text-2xl">medication</span>
                            </div>
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="text-2xl font-bold">{{
                                        statistics()?.overview?.totalProducts || 0
                                    }}</span>
                                </div>
                                <div class=" opacity-50">Total Products</div>
                            </div>
                        </div>

                        <div class="flex items-center gap-4">
                            <div
                                class="w-18 h-18 bg-violet-100 rounded-lg flex items-center justify-center flex-shrink-0"
                            >
                                <span class="material-symbols-outlined text-violet-500 text-2xl">business</span>
                            </div>
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="text-2xl font-bold">{{
                                        statistics()?.overview?.totalOrganizations || 0
                                    }}</span>
                                </div>
                                <div class=" opacity-50">Organizations</div>
                            </div>
                        </div>

                        <div class="flex items-center gap-4">
                            <div
                                class="w-18 h-18 bg-fuchsia-100 rounded-lg flex items-center justify-center flex-shrink-0"
                            >
                                <span class="material-symbols-outlined text-fuchsia-500 text-2xl">contacts</span>
                            </div>
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="text-2xl font-bold">{{
                                        statistics()?.overview?.totalContacts || 0
                                    }}</span>
                                </div>
                                <div class=" opacity-50">Key Contacts</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Recent Activity -->
            <div class="mt-8 border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <h3 class="text-xl font-semibold text-gray-800 mb-6">Recent Activity</h3>
                    <div class="space-y-4">
                        <div *ngIf="loadingStatistics()" class="flex justify-center py-4">
                            <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-lime-500"></div>
                        </div>
                        <div
                            *ngIf="!loadingStatistics() && statistics()?.recentActivity?.length === 0"
                            class="text-center py-4 text-gray-500"
                        >
                            No recent activity
                        </div>
                        <div
                            *ngFor="let activity of statistics()?.recentActivity"
                            class="flex items-center gap-4 p-3 bg-gray-50 rounded-lg"
                        >
                            <div class="w-2 h-2 bg-lime-500 rounded-full"></div>
                            <div class="flex-1">
                                <div class=" font-medium text-gray-900">{{ activity.type }}</div>
                                <div class="text-xs text-gray-500">
                                    {{ activity.clientName }} - {{ formatTimeAgo(activity.timestamp) }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <style>
            .material-symbols-outlined {
                font-family: 'Material Symbols Outlined';
                font-weight: normal;
                font-style: normal;
                font-size: 24px;
                line-height: 1;
                letter-spacing: normal;
                text-transform: none;
                display: inline-block;
                white-space: nowrap;
                word-wrap: normal;
                direction: ltr;
                -webkit-font-feature-settings: 'liga';
                -webkit-font-smoothing: antialiased;
            }
        </style>
    `,
})
export class ClientsComponent implements OnInit {
    statistics = signal<ClientStatistics | null>(null);
    loadingStatistics = signal<boolean>(false);

    constructor(
        private router: Router,
        private clientRecordsService: ClientRecordsService,
    ) {}

    ngOnInit(): void {
        this.loadStatistics();
    }

    navigateTo(route: string): void {
        this.router.navigate([route]);
    }

    comingSoon(feature: string): void {
        alert(`${feature} feature is coming soon!`);
    }

    private loadStatistics(): void {
        this.loadingStatistics.set(true);
        this.clientRecordsService.getClientStatistics().subscribe({
            next: (data) => {
                this.statistics.set(data);
                this.loadingStatistics.set(false);
            },
            error: (error) => {
                console.error('Error loading statistics:', error);
                this.loadingStatistics.set(false);
            },
        });
    }

    formatTimeAgo(timestamp: string): string {
        const now = new Date();
        const activityTime = new Date(timestamp);
        const diffInHours = Math.floor((now.getTime() - activityTime.getTime()) / (1000 * 60 * 60));

        if (diffInHours < 1) {
            return 'Just now';
        } else if (diffInHours < 24) {
            return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
        } else {
            const diffInDays = Math.floor(diffInHours / 24);
            return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
        }
    }
}
