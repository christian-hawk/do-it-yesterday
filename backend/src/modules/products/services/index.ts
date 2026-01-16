export * from './products.service';
export * from './product-organization-role.service';
export * from './product-testing-requirements.service';
export * from './product-sample-requirements.service';
export * from './product-preservatives.service';
export * from './product-process-validations.service';
export * from './specifications.service';
export * from './packaging-components.service';
export * from './change-control-forms.service';
export * from './deviations.service';
export * from './batch-records.service';

// Re-export with old name for backwards compatibility during transition
export { ProductService as ProductsService } from './products.service';
