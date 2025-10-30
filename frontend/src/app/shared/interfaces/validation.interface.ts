/**
 * Frontend validation interfaces matching backend validation system
 */

export interface ValidationResult {
    isValid: boolean;
    confidence: ValidationConfidence;
    issues: ValidationIssue[];
    suggestions: string[];
}

export type ValidationConfidence = 'high' | 'medium' | 'low';

export interface ValidationIssue {
    severity: ValidationSeverity;
    field: string;
    message: string;
    expected?: any;
    actual?: any;
    autoFixable: boolean;
}

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface ValidationSummary {
    totalValidations: number;
    passed: number;
    failed: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
    validatedAt: Date;
    results: ValidationResult[];
}

export interface CanAcceptResponse {
    canAccept: boolean;
    reason?: string;
}

export interface CanExportResponse {
    canExport: boolean;
    reason?: string;
}
