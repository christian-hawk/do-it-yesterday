export * from './products.service';
export * from './product-organization-role.service';

// Re-export with old name for backwards compatibility during transition
export { ProductService as ProductsService } from './products.service';
