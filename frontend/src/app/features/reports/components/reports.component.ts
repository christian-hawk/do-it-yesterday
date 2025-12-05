import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

interface ReportCategory {
    title: string;
    description: string;
    icon: string;
    iconBg: string;
    route: string;
    reports: ReportItem[];
}

interface ReportItem {
    title: string;
    description: string;
    route: string;
    badge?: string;
    badgeColor?: string;
}

@Component({
    selector: 'qc-reports',
    standalone: true,
    imports: [HeaderComponent, RouterLink, CommonModule],
    template: `
        <qc-header title="Reports & Analytics">
            <div class="flex gap-4 items-center">
                <span class="text-sm text-gray-500">
                    Comprehensive reporting suite for quality control and compliance
                </span>
            </div>
        </qc-header>

        <div class="p-10">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                @for (category of reportCategories; track category.title) {
                    <div class="border border-neutral-150 rounded-xl overflow-hidden shadow-qc bg-white hover:shadow-lg transition-shadow">
                        <!-- Category Header -->
                        <div class="p-6 border-b border-neutral-100">
                            <div class="flex items-start gap-4">
                                <div class="p-3 rounded-lg" [ngClass]="category.iconBg">
                                    <i [class]="category.icon + ' text-2xl text-white'"></i>
                                </div>
                                <div class="flex-1">
                                    <h2 class="text-lg font-bold text-gray-800">{{ category.title }}</h2>
                                    <p class="text-sm text-gray-500 mt-1">{{ category.description }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- Report Links -->
                        <div class="p-4">
                            <ul class="space-y-1">
                                @for (report of category.reports; track report.title) {
                                    <li>
                                        <a
                                            [routerLink]="[category.route, report.route]"
                                            class="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors group"
                                        >
                                            <div class="flex-1">
                                                <span class="text-sm font-medium text-gray-700 group-hover:text-lime-600">
                                                    {{ report.title }}
                                                </span>
                                                <p class="text-xs text-gray-400 mt-0.5">{{ report.description }}</p>
                                            </div>
                                            @if (report.badge) {
                                                <span
                                                    class="px-2 py-0.5 text-xs font-medium rounded-full ml-2"
                                                    [ngClass]="report.badgeColor || 'bg-gray-100 text-gray-600'"
                                                >
                                                    {{ report.badge }}
                                                </span>
                                            }
                                            <i class="pi pi-chevron-right text-gray-300 group-hover:text-lime-500 ml-2"></i>
                                        </a>
                                    </li>
                                }
                            </ul>
                        </div>
                    </div>
                }
            </div>

            <!-- Quick Stats Section -->
            <div class="mt-10">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">Quick Access</h3>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <a
                        routerLink="/reports/shipments/status-dashboard"
                        class="flex items-center gap-3 p-4 bg-white border border-neutral-150 rounded-lg hover:border-lime-500 hover:shadow-md transition-all"
                    >
                        <div class="p-2 bg-blue-50 rounded-lg">
                            <i class="pi pi-truck text-blue-600"></i>
                        </div>
                        <div>
                            <span class="text-sm font-medium text-gray-700">Shipment Status</span>
                            <p class="text-xs text-gray-400">Live overview</p>
                        </div>
                    </a>

                    <a
                        routerLink="/reports/shipments/document-completeness"
                        class="flex items-center gap-3 p-4 bg-white border border-neutral-150 rounded-lg hover:border-lime-500 hover:shadow-md transition-all"
                    >
                        <div class="p-2 bg-amber-50 rounded-lg">
                            <i class="pi pi-file text-amber-600"></i>
                        </div>
                        <div>
                            <span class="text-sm font-medium text-gray-700">Document Status</span>
                            <p class="text-xs text-gray-400">Completeness check</p>
                        </div>
                    </a>

                    <a
                        routerLink="/reports/confirmatory-testing"
                        class="flex items-center gap-3 p-4 bg-white border border-neutral-150 rounded-lg hover:border-lime-500 hover:shadow-md transition-all"
                    >
                        <div class="p-2 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600"></i>
                        </div>
                        <div>
                            <span class="text-sm font-medium text-gray-700">Confirmatory Testing</span>
                            <p class="text-xs text-gray-400">Annual schedules</p>
                        </div>
                    </a>

                    <a
                        routerLink="/reports/audit/system-logs"
                        class="flex items-center gap-3 p-4 bg-white border border-neutral-150 rounded-lg hover:border-lime-500 hover:shadow-md transition-all"
                    >
                        <div class="p-2 bg-purple-50 rounded-lg">
                            <i class="pi pi-history text-purple-600"></i>
                        </div>
                        <div>
                            <span class="text-sm font-medium text-gray-700">Audit Trail</span>
                            <p class="text-xs text-gray-400">System activity</p>
                        </div>
                    </a>
                </div>
            </div>
        </div>
    `,
})
export class ReportsComponent {
    reportCategories: ReportCategory[] = [
        {
            title: 'Shipment Reports',
            description: 'Track shipments, documents, and disposition records',
            icon: 'pi pi-truck',
            iconBg: 'bg-blue-500',
            route: '/reports/shipments',
            reports: [
                {
                    title: 'Status Dashboard',
                    description: 'Overview of all shipments with status and progress',
                    route: 'status-dashboard',
                },
                {
                    title: 'Document Completeness',
                    description: 'Track document upload and acceptance status',
                    route: 'document-completeness',
                },
                {
                    title: 'Disposition Records',
                    description: 'Complete disposition analysis per shipment',
                    route: 'disposition',
                },
                {
                    title: 'Timeline & Audit',
                    description: 'Chronological audit trail per shipment',
                    route: 'timeline',
                },
            ],
        },
        {
            title: 'Product Reports',
            description: 'Product catalog, testing requirements, and deviations',
            icon: 'pi pi-box',
            iconBg: 'bg-emerald-500',
            route: '/reports/products',
            reports: [
                {
                    title: 'Master Database',
                    description: 'Comprehensive product catalog',
                    route: 'master-database',
                },
                {
                    title: 'Testing Requirements',
                    description: 'Testing configurations per product',
                    route: 'testing-requirements',
                },
                {
                    title: 'Deviations',
                    description: 'Track product deviations',
                    route: 'deviations',
                },
                {
                    title: 'Usage Analytics',
                    description: 'Product utilization across shipments',
                    route: 'usage-analytics',
                },
            ],
        },
        {
            title: 'Organization Reports',
            description: 'Directory, activity, and lab performance',
            icon: 'pi pi-building',
            iconBg: 'bg-indigo-500',
            route: '/reports/organizations',
            reports: [
                {
                    title: 'Directory',
                    description: 'Complete organization directory',
                    route: 'directory',
                },
                {
                    title: 'Activity Report',
                    description: 'Track interactions per organization',
                    route: 'activity',
                },
                {
                    title: 'Lab Performance',
                    description: 'Testing laboratory metrics',
                    route: 'lab-performance',
                },
            ],
        },
        {
            title: 'Audit & Compliance',
            description: 'System audit trail and security events',
            icon: 'pi pi-shield',
            iconBg: 'bg-purple-500',
            route: '/reports/audit',
            reports: [
                {
                    title: 'System Audit Log',
                    description: 'Complete audit trail across the system',
                    route: 'system-logs',
                },
                {
                    title: 'User Activity',
                    description: 'Track individual user actions',
                    route: 'user-activity',
                },
                {
                    title: 'Security Events',
                    description: 'Monitor security-related events',
                    route: 'security-events',
                },
                {
                    title: 'Data Change History',
                    description: 'Track all data modifications',
                    route: 'change-history',
                },
            ],
        },
        {
            title: 'Operational Reports',
            description: 'System usage and processing metrics',
            icon: 'pi pi-chart-bar',
            iconBg: 'bg-amber-500',
            route: '/reports/operations',
            reports: [
                {
                    title: 'System Dashboard',
                    description: 'High-level operational metrics',
                    route: 'dashboard',
                },
                {
                    title: 'Document Processing',
                    description: 'ML pipeline performance',
                    route: 'document-processing',
                },
                {
                    title: 'Confirmatory Testing',
                    description: 'Annual testing schedules',
                    route: '../confirmatory-testing',
                },
            ],
        },
        {
            title: 'Client Reports',
            description: 'Client-facing documents and forms',
            icon: 'pi pi-users',
            iconBg: 'bg-rose-500',
            route: '/reports/client',
            reports: [
                {
                    title: 'CIR Generation',
                    description: 'Client Information Records',
                    route: 'cir',
                },
                {
                    title: 'Sample Request Forms',
                    description: 'Generate sample request forms',
                    route: 'sample-request',
                },
                {
                    title: 'Test Request Forms',
                    description: 'Generate test request forms',
                    route: 'test-request',
                },
            ],
        },
    ];
}
