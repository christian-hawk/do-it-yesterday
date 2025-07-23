// Main container component (replaces original ProductFormComponent)
export * from './containers/product-form-container.component';

// Specialized form components
export * from './selectors/product-selector.component';
export * from './forms/product-basic-form.component';
export * from './forms/product-detail-form.component';

// Section components
export * from './sections/product-organization-roles.component';
export * from './sections/product-testing-requirements.component';

// Shared interfaces, services, and types
export * from './shared';

// For backward compatibility
export { ProductFormContainerComponent as ProductFormComponent } from './containers/product-form-container.component';
