import { Routes } from '@angular/router';

export const REPORTS_ROUTES: Routes = [
    {
        path: '',
        loadComponent: () => import('./components/reports.component').then((m) => m.ReportsComponent),
        title: 'Reports & Analytics',
    },
    // ==================== SHIPMENT REPORTS ====================
    {
        path: 'shipments/status-dashboard',
        loadComponent: () =>
            import('./components/shipments/shipment-status-dashboard.component').then(
                (m) => m.ShipmentStatusDashboardComponent,
            ),
        title: 'Shipment Status Dashboard',
    },
    {
        path: 'shipments/document-completeness',
        loadComponent: () =>
            import('./components/shipments/document-completeness-report.component').then(
                (m) => m.DocumentCompletenessReportComponent,
            ),
        title: 'Document Completeness Report',
    },
    {
        path: 'shipments/disposition',
        loadComponent: () =>
            import('./components/shipments/disposition-report.component').then(
                (m) => m.DispositionReportComponent,
            ),
        title: 'Disposition Records',
    },
    {
        path: 'shipments/timeline',
        loadComponent: () =>
            import('./components/shipments/shipment-timeline-report.component').then(
                (m) => m.ShipmentTimelineReportComponent,
            ),
        title: 'Shipment Timeline',
    },
    // ==================== PRODUCT REPORTS ====================
    {
        path: 'products/master-database',
        loadComponent: () =>
            import('./components/products/product-master-database.component').then(
                (m) => m.ProductMasterDatabaseComponent,
            ),
        title: 'Product Master Database',
    },
    {
        path: 'products/testing-requirements',
        loadComponent: () =>
            import('./components/products/product-testing-requirements.component').then(
                (m) => m.ProductTestingRequirementsComponent,
            ),
        title: 'Product Testing Requirements',
    },
    {
        path: 'products/deviations',
        loadComponent: () =>
            import('./components/products/product-deviations-report.component').then(
                (m) => m.ProductDeviationsReportComponent,
            ),
        title: 'Product Deviations Report',
    },
    {
        path: 'products/deviations/:id',
        loadComponent: () =>
            import('./components/products/deviation-detail.component').then(
                (m) => m.DeviationDetailComponent,
            ),
        title: 'Deviation Details',
    },
    {
        path: 'products/usage-analytics',
        loadComponent: () =>
            import('./components/products/product-usage-analytics.component').then(
                (m) => m.ProductUsageAnalyticsComponent,
            ),
        title: 'Product Usage Analytics',
    },
    // ==================== ORGANIZATION REPORTS ====================
    {
        path: 'organizations/directory',
        loadComponent: () =>
            import('./components/organizations/organization-directory.component').then(
                (m) => m.OrganizationDirectoryComponent,
            ),
        title: 'Organization Directory',
    },
    {
        path: 'organizations/activity',
        loadComponent: () =>
            import('./components/organizations/organization-activity.component').then(
                (m) => m.OrganizationActivityComponent,
            ),
        title: 'Organization Activity Report',
    },
    {
        path: 'organizations/lab-performance',
        loadComponent: () =>
            import('./components/organizations/lab-performance.component').then(
                (m) => m.LabPerformanceComponent,
            ),
        title: 'Lab Performance Report',
    },
    // ==================== AUDIT & COMPLIANCE REPORTS ====================
    {
        path: 'audit/system-logs',
        loadComponent: () =>
            import('./components/audit/system-audit-log.component').then(
                (m) => m.SystemAuditLogComponent,
            ),
        title: 'System Audit Log',
    },
    {
        path: 'audit/user-activity',
        loadComponent: () =>
            import('./components/audit/user-activity-report.component').then(
                (m) => m.UserActivityReportComponent,
            ),
        title: 'User Activity Report',
    },
    {
        path: 'audit/security-events',
        loadComponent: () =>
            import('./components/audit/security-events-report.component').then(
                (m) => m.SecurityEventsReportComponent,
            ),
        title: 'Security Events Report',
    },
    {
        path: 'audit/change-history',
        loadComponent: () =>
            import('./components/audit/data-change-history.component').then(
                (m) => m.DataChangeHistoryComponent,
            ),
        title: 'Data Change History',
    },
    // ==================== OPERATIONAL REPORTS ====================
    {
        path: 'operations/dashboard',
        loadComponent: () =>
            import('./components/operations/system-dashboard.component').then(
                (m) => m.SystemDashboardComponent,
            ),
        title: 'System Dashboard',
    },
    {
        path: 'operations/document-processing',
        loadComponent: () =>
            import('./components/operations/document-processing.component').then(
                (m) => m.DocumentProcessingComponent,
            ),
        title: 'Document Processing',
    },
    // ==================== CLIENT REPORTS ====================
    {
        path: 'client/cir',
        loadComponent: () =>
            import('./components/client/cir-generation.component').then(
                (m) => m.CirGenerationComponent,
            ),
        title: 'CIR Generation',
    },
    {
        path: 'client/sample-request',
        loadComponent: () =>
            import('./components/client/sample-request-forms.component').then(
                (m) => m.SampleRequestFormsComponent,
            ),
        title: 'Sample Request Forms',
    },
    {
        path: 'client/test-request',
        loadComponent: () =>
            import('./components/client/test-request-forms.component').then(
                (m) => m.TestRequestFormsComponent,
            ),
        title: 'Test Request Forms',
    },
    // ==================== CONFIRMATORY TESTING (Existing) ====================
    {
        path: 'confirmatory-testing',
        loadComponent: () =>
            import('./components/confirmatory-testing/confirmatory-testing-list.component').then(
                (m) => m.ConfirmatoryTestingListComponent,
            ),
        title: 'Confirmatory Testing Schedule',
    },
    {
        path: 'confirmatory-testing/new',
        loadComponent: () =>
            import('./components/confirmatory-testing/confirmatory-testing-form.component').then(
                (m) => m.ConfirmatoryTestingFormComponent,
            ),
        title: 'Create Confirmatory Testing Schedule',
    },
    {
        path: 'confirmatory-testing/:id',
        loadComponent: () =>
            import('./components/confirmatory-testing/confirmatory-testing-detail.component').then(
                (m) => m.ConfirmatoryTestingDetailComponent,
            ),
        title: 'Confirmatory Testing Schedule Details',
    },
    {
        path: 'confirmatory-testing/:scheduleId/audit-log/:yearlyTestId',
        loadComponent: () =>
            import('./components/confirmatory-testing/audit-log-detail.component').then(
                (m) => m.AuditLogDetailComponent,
            ),
        title: 'Audit Log',
    },
    {
        path: 'confirmatory-testing/:id/edit',
        loadComponent: () =>
            import('./components/confirmatory-testing/confirmatory-testing-form.component').then(
                (m) => m.ConfirmatoryTestingFormComponent,
            ),
        title: 'Edit Confirmatory Testing Schedule',
    },
];
