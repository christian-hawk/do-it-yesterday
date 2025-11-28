import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { ConfirmatoryTestingScheduleResponseDto } from '@qc/shared/dto/backend';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { CaslAbilityGuard, CaslAction, CheckAbilities } from '@qc/modules/casl';
import { ConfirmatoryTestingService } from '../services';
import { ApiResourceResponse } from '@qc/modules/common';
import { RbacSubjects } from '@qc/modules/rbac/permissions/rbac-permissions';

@ApiTags('Confirmatory Testing')
@Controller('products/:productId/confirmatory-testing')
@UseGuards(JWTAuthGuard, CaslAbilityGuard)
@ApiBearerAuth()
export class ProductConfirmatoryTestingController {
    constructor(private readonly confirmatoryTestingService: ConfirmatoryTestingService) {}

    @Get()
    @ApiOperation({ summary: 'Get confirmatory testing schedule for a specific product' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ConfirmatoryTestingScheduleResponseDto, {
        description: 'Confirmatory testing schedule for product retrieved successfully',
    })
    @CheckAbilities({ action: CaslAction.Read, subject: RbacSubjects.PRODUCTS })
    async findByProduct(@Param('productId', ParseUUIDPipe) productId: string) {
        const schedule = await this.confirmatoryTestingService.findByProductId(productId);

        if (!schedule) {
            return null;
        }

        return plainToInstance(ConfirmatoryTestingScheduleResponseDto, schedule, {
            excludeExtraneousValues: true,
        });
    }
}

