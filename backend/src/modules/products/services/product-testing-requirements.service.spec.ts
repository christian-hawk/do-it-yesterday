import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ProductTestingRequirementsService } from './product-testing-requirements.service';
import { ProductTestingRequirementsRepository } from '../repositories';
import { ProductTestingRequirementsEntity } from '../entities';

describe('ProductTestingRequirementsService - FPS Review Feature', () => {
    let service: ProductTestingRequirementsService;
    let repository: any;

    const mockRequirement = {
        id: 'req-1',
        productId: 'prod-1',
        testMethod: 'WSM#4',
        testDescription: 'Appearance',
        testSpecifications: 'Viscous Liquid',
        testRevision: 'Rev 1.0',
        status: 'Complete',
        isRelease: true,
        isFull: true,
        isConfirmatory: false,
        isIdentity: true,
        matchedCompleteRequirementId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ProductTestingRequirementsService,
                {
                    provide: ProductTestingRequirementsRepository,
                    useValue: {
                        create: jest.fn(),
                        save: jest.fn(),
                        findOneExtended: jest.fn(),
                        findAllExtended: jest.fn(),
                        findAndCountExtended: jest.fn(),
                        remove: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<ProductTestingRequirementsService>(ProductTestingRequirementsService);
        repository = module.get<ProductTestingRequirementsRepository>(ProductTestingRequirementsRepository);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('findByProductIdAndStatus', () => {
        it('should return pending requirements for a product', async () => {
            const pendingRequirements = [
                { ...mockRequirement, id: 'req-1', status: 'Pending' },
                { ...mockRequirement, id: 'req-2', status: 'Pending' },
            ];

            repository.findAllExtended.mockResolvedValue(pendingRequirements);

            const result = await service.findByProductIdAndStatus('prod-1', 'Pending');

            expect(result.length).toBe(2);
            expect(result[0].status).toBe('Pending');
            expect(result[1].status).toBe('Pending');
            expect(repository.findAllExtended).toHaveBeenCalledWith({
                where: { productId: 'prod-1', status: 'Pending' },
                orderBy: { field: 'testMethod', direction: 'ASC' },
            });
        });

        it('should return complete requirements for a product', async () => {
            const completeRequirements = [
                { ...mockRequirement, id: 'req-1', status: 'Complete' },
                { ...mockRequirement, id: 'req-2', status: 'Complete' },
            ];

            repository.findAllExtended.mockResolvedValue(completeRequirements);

            const result = await service.findByProductIdAndStatus('prod-1', 'Complete');

            expect(result.length).toBe(2);
            expect(result[0].status).toBe('Complete');
            expect(result[1].status).toBe('Complete');
            expect(repository.findAllExtended).toHaveBeenCalledWith({
                where: { productId: 'prod-1', status: 'Complete' },
                orderBy: { field: 'testMethod', direction: 'ASC' },
            });
        });

        it('should return empty array when no requirements exist', async () => {
            repository.findAllExtended.mockResolvedValue([]);

            const result = await service.findByProductIdAndStatus('prod-1', 'Pending');

            expect(result).toEqual([]);
        });

        it('should order results by testMethod ASC', async () => {
            const requirements = [
                { ...mockRequirement, id: 'req-1', testMethod: 'WSM#4' },
                { ...mockRequirement, id: 'req-2', testMethod: 'PF001_06_01' },
            ];

            repository.findAllExtended.mockResolvedValue(requirements);

            await service.findByProductIdAndStatus('prod-1', 'Pending');

            const callArgs = repository.findAllExtended.mock.calls[0][0];
            expect(callArgs.orderBy).toEqual({ field: 'testMethod', direction: 'ASC' });
        });
    });

    describe('countByProductIdAndStatus', () => {
        it('should return count of pending requirements', async () => {
            const pendingRequirements = [
                { ...mockRequirement, id: 'req-1', status: 'Pending' },
                { ...mockRequirement, id: 'req-2', status: 'Pending' },
                { ...mockRequirement, id: 'req-3', status: 'Pending' },
            ];

            repository.findAllExtended.mockResolvedValue(pendingRequirements);

            const count = await service.countByProductIdAndStatus('prod-1', 'Pending');

            expect(count).toBe(3);
            expect(repository.findAllExtended).toHaveBeenCalledWith({
                where: { productId: 'prod-1', status: 'Pending' },
            });
        });

        it('should return 0 when no pending requirements exist', async () => {
            repository.findAllExtended.mockResolvedValue([]);

            const count = await service.countByProductIdAndStatus('prod-1', 'Pending');

            expect(count).toBe(0);
        });

        it('should count complete requirements separately', async () => {
            const completeRequirements = [
                { ...mockRequirement, id: 'req-1', status: 'Complete' },
                { ...mockRequirement, id: 'req-2', status: 'Complete' },
            ];

            repository.findAllExtended.mockResolvedValue(completeRequirements);

            const count = await service.countByProductIdAndStatus('prod-1', 'Complete');

            expect(count).toBe(2);
        });
    });

    describe('create', () => {
        it('should create a new testing requirement', async () => {
            const data = {
                productId: 'prod-1',
                testMethod: 'WSM#4',
                testDescription: 'Appearance',
                testSpecifications: 'Viscous Liquid',
                status: 'Pending',
            };

            repository.create.mockReturnValue(data);
            repository.save.mockResolvedValue({ ...data, id: 'req-new' });

            const result = await service.create(data);

            expect(result.id).toBe('req-new');
            expect(result.testMethod).toBe('WSM#4');
            expect(result.status).toBe('Pending');
            expect(repository.create).toHaveBeenCalledWith(data);
            expect(repository.save).toHaveBeenCalled();
        });

        it('should create requirement with all flags', async () => {
            const data = {
                productId: 'prod-1',
                testMethod: 'WSM#4',
                testDescription: 'Appearance',
                testSpecifications: 'Viscous Liquid',
                status: 'Pending',
                isRelease: true,
                isFull: true,
                isConfirmatory: false,
                isIdentity: true,
            };

            repository.create.mockReturnValue(data);
            repository.save.mockResolvedValue({ ...data, id: 'req-new' });

            const result = await service.create(data);

            expect(result.isRelease).toBe(true);
            expect(result.isFull).toBe(true);
            expect(result.isConfirmatory).toBe(false);
            expect(result.isIdentity).toBe(true);
        });

        it('should create requirement with matched complete requirement ID', async () => {
            const data = {
                productId: 'prod-1',
                testMethod: 'WSM#4',
                testDescription: 'Appearance',
                testSpecifications: 'Viscous Liquid',
                status: 'Pending',
                matchedCompleteRequirementId: 'req-complete-1',
            };

            repository.create.mockReturnValue(data);
            repository.save.mockResolvedValue({ ...data, id: 'req-new' });

            const result = await service.create(data);

            expect(result.matchedCompleteRequirementId).toBe('req-complete-1');
        });
    });

    describe('update', () => {
        it('should update an existing requirement', async () => {
            repository.findOneExtended.mockResolvedValue(mockRequirement);
            repository.save.mockResolvedValue({
                ...mockRequirement,
                testSpecifications: 'Clear Liquid',
            });

            const result = await service.update('req-1', {
                testSpecifications: 'Clear Liquid',
            });

            expect(result.testSpecifications).toBe('Clear Liquid');
            expect(repository.save).toHaveBeenCalled();
        });

        it('should update status from Pending to Complete', async () => {
            const pendingReq = { ...mockRequirement, status: 'Pending' };
            repository.findOneExtended.mockResolvedValue(pendingReq);
            repository.save.mockResolvedValue({ ...pendingReq, status: 'Complete' });

            const result = await service.update('req-1', { status: 'Complete' });

            expect(result.status).toBe('Complete');
        });

        it('should throw NotFoundException when requirement not found', async () => {
            repository.findOneExtended.mockResolvedValue(null);

            try {
                await service.update('non-existent', { status: 'Complete' });
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });

        it('should update boolean flags', async () => {
            repository.findOneExtended.mockResolvedValue(mockRequirement);
            repository.save.mockResolvedValue({
                ...mockRequirement,
                isRelease: false,
                isFull: false,
            });

            const result = await service.update('req-1', {
                isRelease: false,
                isFull: false,
            });

            expect(result.isRelease).toBe(false);
            expect(result.isFull).toBe(false);
        });
    });

    describe('remove', () => {
        it('should remove a requirement (soft delete)', async () => {
            repository.findOneExtended.mockResolvedValue(mockRequirement);
            repository.remove.mockResolvedValue(undefined);

            await service.remove('req-1');

            expect(repository.findOneExtended).toHaveBeenCalledWith({
                where: { id: 'req-1' },
            });
            expect(repository.remove).toHaveBeenCalledWith(mockRequirement);
        });

        it('should throw NotFoundException when requirement not found', async () => {
            repository.findOneExtended.mockResolvedValue(null);

            try {
                await service.remove('non-existent');
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }

            expect(repository.remove).not.toHaveBeenCalled();
        });
    });

    describe('findOne', () => {
        it('should return a single requirement by ID', async () => {
            repository.findOneExtended.mockResolvedValue(mockRequirement);

            const result = await service.findOne('req-1');

            expect(result.id).toBe('req-1');
            expect(result.testMethod).toBe('WSM#4');
            expect(repository.findOneExtended).toHaveBeenCalledWith({
                where: { id: 'req-1' },
            });
        });

        it('should throw NotFoundException when requirement not found', async () => {
            repository.findOneExtended.mockResolvedValue(null);

            try {
                await service.findOne('non-existent');
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });
    });

    describe('findByProductId', () => {
        it('should return all requirements for a product (any status)', async () => {
            const allRequirements = [
                { ...mockRequirement, id: 'req-1', status: 'Complete' },
                { ...mockRequirement, id: 'req-2', status: 'Pending' },
                { ...mockRequirement, id: 'req-3', status: 'Complete' },
            ];

            repository.findAllExtended.mockResolvedValue(allRequirements);

            const result = await service.findByProductId('prod-1');

            expect(result.length).toBe(3);
            expect(result[0].productId).toBe('prod-1');
            expect(repository.findAllExtended).toHaveBeenCalledWith({
                where: { productId: 'prod-1' },
                orderBy: { field: 'testMethod', direction: 'ASC' },
            });
        });

        it('should return empty array when product has no requirements', async () => {
            repository.findAllExtended.mockResolvedValue([]);

            const result = await service.findByProductId('prod-1');

            expect(result).toEqual([]);
        });
    });

    describe('Edge Cases', () => {
        it('should handle very long test method (256 chars)', async () => {
            const longTestMethod = 'A'.repeat(256);
            const data = {
                productId: 'prod-1',
                testMethod: longTestMethod,
                testDescription: 'Test',
                testSpecifications: 'Test',
                status: 'Pending',
            };

            repository.create.mockReturnValue(data);
            repository.save.mockResolvedValue({ ...data, id: 'req-new' });

            const result = await service.create(data);

            expect(result.testMethod.length).toBe(256);
        });

        it('should handle null matchedCompleteRequirementId', async () => {
            const data = {
                productId: 'prod-1',
                testMethod: 'WSM#4',
                testDescription: 'Appearance',
                testSpecifications: 'Viscous Liquid',
                status: 'Pending',
                matchedCompleteRequirementId: null,
            };

            repository.create.mockReturnValue(data);
            repository.save.mockResolvedValue({ ...data, id: 'req-new' });

            const result = await service.create(data);

            expect(result.matchedCompleteRequirementId).toBeNull();
        });

        it('should handle all flags set to false', async () => {
            const data = {
                productId: 'prod-1',
                testMethod: 'WSM#4',
                testDescription: 'Appearance',
                testSpecifications: 'Viscous Liquid',
                status: 'Pending',
                isRelease: false,
                isFull: false,
                isConfirmatory: false,
                isIdentity: false,
            };

            repository.create.mockReturnValue(data);
            repository.save.mockResolvedValue({ ...data, id: 'req-new' });

            const result = await service.create(data);

            expect(result.isRelease).toBe(false);
            expect(result.isFull).toBe(false);
            expect(result.isConfirmatory).toBe(false);
            expect(result.isIdentity).toBe(false);
        });
    });
});
