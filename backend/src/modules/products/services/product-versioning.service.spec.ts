jest.mock('@qc/modules/audit/services', () => ({
    AuditLogService: class MockAuditLogService {},
}));

jest.mock('@qc/modules/common/services/s3.service', () => ({
    S3Service: class MockS3Service {},
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ProductVersioningService } from './product-versioning.service';
import { ProductRepository } from '../repositories';
import { ProductVersionChangeRepository } from '../repositories/product-version-change.repository';
import { AuditLogService } from '@qc/modules/audit/services';
import { S3Service } from '@qc/modules/common/services/s3.service';

describe('ProductVersioningService', () => {
    let service: ProductVersioningService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ProductVersioningService,
                { provide: ProductRepository, useValue: {} },
                { provide: ProductVersionChangeRepository, useValue: {} },
                { provide: AuditLogService, useValue: {} },
                { provide: S3Service, useValue: {} },
            ],
        }).compile();

        service = module.get<ProductVersioningService>(ProductVersioningService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    it('should use "Master Labels and Inserts" label for packaging changes', async () => {
        const trackSpy = jest.spyOn(service as any, 'trackArrayChanges').mockResolvedValue(undefined);

        await (service as any).trackPackagingComponentsChanges([], [], [], 'prod-1', 1, 0, 'user-1');

        expect(trackSpy).toHaveBeenCalledWith(
            expect.anything(),
            [],
            [],
            'packagingComponents',
            'Master Labels and Inserts',
            expect.anything(),
            expect.anything(),
            expect.anything(),
            expect.anything(),
            expect.anything(),
        );
    });
});
