import { ComplianceComponent } from './components/compliance.component';
import { DocumentComparisonComponent } from './components/document-comparison/document-comparison.component';
import { DocumentComparisonDetailComponent } from './components/document-comparison/document-comparison-detail.component';
import { Routes } from '@angular/router';

export const COMPLIANCE_ROUTES: Routes = [
    {
        path: '',
        component: ComplianceComponent,
    },
    {
        path: 'document-comparison',
        component: DocumentComparisonComponent,
        title: 'Document Comparison & Audit',
    },
    {
        path: 'document-comparison/compare',
        component: DocumentComparisonDetailComponent,
        title: 'Compare Documents',
    },
];
