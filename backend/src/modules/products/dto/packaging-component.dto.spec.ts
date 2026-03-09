import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreatePackagingComponentDto, UpdatePackagingComponentDto, ALLOWED_COMPONENT_TYPES } from './packaging-component.dto';

describe('CreatePackagingComponentDto', () => {
    const validData = {
        productId: 'a1b2c3d4-e5f6-4890-a234-567890abcdef',
        componentType: ALLOWED_COMPONENT_TYPES[0],
        componentNumberCode: 'EMCA004501',
    };

    it('should pass validation with valid data', async () => {
        const dto = plainToInstance(CreatePackagingComponentDto, validData);
        const errors = await validate(dto);
        expect(errors.length).toBe(0);
    });

    it('should reject invalid component type', async () => {
        const dto = plainToInstance(CreatePackagingComponentDto, {
            ...validData,
            componentType: 'Carton',
        });
        const errors = await validate(dto);
        const typeError = errors.find((e) => e.property === 'componentType');
        expect(typeError).toBeDefined();
    });

    it('should reject missing productId', async () => {
        const dto = plainToInstance(CreatePackagingComponentDto, {
            componentType: ALLOWED_COMPONENT_TYPES[4],
            componentNumberCode: 'CODE-001',
        });
        const errors = await validate(dto);
        const productIdError = errors.find((e) => e.property === 'productId');
        expect(productIdError).toBeDefined();
    });

    it('should reject missing componentNumberCode', async () => {
        const dto = plainToInstance(CreatePackagingComponentDto, {
            productId: validData.productId,
            componentType: ALLOWED_COMPONENT_TYPES[4],
        });
        const errors = await validate(dto);
        const codeError = errors.find((e) => e.property === 'componentNumberCode');
        expect(codeError).toBeDefined();
    });

    it('should accept all 7 allowed component types', async () => {
        for (const type of ALLOWED_COMPONENT_TYPES) {
            const dto = plainToInstance(CreatePackagingComponentDto, {
                ...validData,
                componentType: type,
            });
            const errors = await validate(dto);
            expect(errors.length).toBe(0);
        }
    });

    it('should have exactly 7 allowed component types', () => {
        expect(ALLOWED_COMPONENT_TYPES.length).toBe(7);
    });
});

describe('UpdatePackagingComponentDto', () => {
    it('should pass validation with no fields (all optional)', async () => {
        const dto = plainToInstance(UpdatePackagingComponentDto, {});
        const errors = await validate(dto);
        expect(errors.length).toBe(0);
    });

    it('should reject invalid component type on update', async () => {
        const dto = plainToInstance(UpdatePackagingComponentDto, {
            componentType: 'Master Packaging Document',
        });
        const errors = await validate(dto);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].property).toBe('componentType');
    });

    it('should accept valid component type on update', async () => {
        const dto = plainToInstance(UpdatePackagingComponentDto, {
            componentType: ALLOWED_COMPONENT_TYPES[5],
        });
        const errors = await validate(dto);
        expect(errors.length).toBe(0);
    });
});
