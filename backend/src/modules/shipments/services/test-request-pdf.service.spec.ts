/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TestRequestPdfService } from './test-request-pdf.service';
import { ProductEntity } from '@qc/modules/products/entities/product.entity';
import { ProductTestingRequirementsEntity } from '@qc/modules/products/entities/product-testing-requirements.entity';
import { ProductSampleRequirementsEntity } from '@qc/modules/products/entities/product-sample-requirements.entity';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { ProductOrganizationRoleService } from '@qc/modules/products/services/product-organization-role.service';

jest.mock('@qc/modules/products/services/product-organization-role.service', () => ({
    ProductOrganizationRoleService: jest.fn().mockImplementation(() => ({
        findByProductIdAndRoleType: jest.fn().mockResolvedValue([]),
    })),
}));

describe('TestRequestPdfService - perUnitSize', () => {
    let service: TestRequestPdfService;
    let productRepo: any;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                TestRequestPdfService,
                {
                    provide: getRepositoryToken(ProductEntity),
                    useValue: { findOne: jest.fn() },
                },
                {
                    provide: getRepositoryToken(ProductTestingRequirementsEntity),
                    useValue: { find: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: getRepositoryToken(ProductSampleRequirementsEntity),
                    useValue: { find: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: getRepositoryToken(OrganizationEntity),
                    useValue: { findOne: jest.fn() },
                },
                {
                    provide: ProductOrganizationRoleService,
                    useClass: jest.requireMock('@qc/modules/products/services/product-organization-role.service')
                        .ProductOrganizationRoleService,
                },
            ],
        }).compile();

        service = module.get<TestRequestPdfService>(TestRequestPdfService);
        productRepo = module.get(getRepositoryToken(ProductEntity));
    });

    it('should use product.size directly for perUnitSize', async () => {
        productRepo.findOne.mockResolvedValue({
            id: 'prod-1',
            productName: 'Test Drug',
            size: '500 mL',
            clientProductNumber: 'CLT-001',
        });

        const html = await service.generateTestRequestHTML('prod-1', 'BATCH-001', 'org-1', 'FULL_ANALYSIS');

        expect(html).toContain('500 mL');
    });

    it('should default to empty string when size is null', async () => {
        productRepo.findOne.mockResolvedValue({
            id: 'prod-1',
            productName: 'Test Drug',
            size: null,
            clientProductNumber: 'CLT-001',
        });

        const html = await service.generateTestRequestHTML('prod-1', 'BATCH-001', 'org-1', 'FULL_ANALYSIS');

        expect(html).not.toContain('undefined');
        expect(html).not.toContain('null');
    });
});
