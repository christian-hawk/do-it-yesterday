// Main container component (replaces original ProductFormComponent)
export * from './containers/product-form-container.component';

// Specialized form components
export * from './forms/product-detail-form.component';
export * from './containers/product-form-container.component';
export * from './shared/interfaces';
export * from './shared/services/product-form.service';
export * from './selectors/product-selector.component';

// Section components
export * from './sections/product-organization-roles.component';
export * from './sections/product-testing-requirements.component';
export * from './sections/product-specifications.component';
export * from './sections/product-packaging-components.component';

// Shared interfaces, services, and types
export * from './shared';

// For backward compatibility
export { ProductFormContainerComponent as ProductFormComponent } from './containers/product-form-container.component';
