// Re-export all shared DTOs but replace Update DTOs with backend versions
export * from '../auth';
export * from '../common';
export * from '../users';
export * from '../confirmatory-testing';
export * from '../products';

// Export client DTOs with backend-specific Update DTOs
export * from '../clients';

// Backend-specific Update DTOs that use PartialType from @nestjs/swagger
import { PartialType } from '@nestjs/swagger';
import {
    CreateClientInformationRecordRequestDto,
    CreateProductRequestDto,
    CreateOrganizationRequestDto,
    CreateContactRequestDto,
    CreateWarehouseDetailsRequestDto,
    CreateComplaintsProcessConfigRequestDto,
    CreateDestructionProcessConfigRequestDto,
    CreateDispositionProcessConfigRequestDto,
    CreateHcLotReleaseConfigRequestDto,
    CreateMandatoryProblemReportingConfigRequestDto,
    CreateMedicalDeviceReleaseConfigRequestDto,
    CreatePvProcessConfigRequestDto,
    CreateRecallProcessConfigRequestDto,
    CreateReturnsProcessConfigRequestDto,
    CreateShippingProcessConfigRequestDto,
    CreateTempExcursionPostReleaseConfigRequestDto,
    CreateWarehouseProductManagementRequestDto,
    CreateProductOrganizationRoleRequestDto,
} from '../clients';
import { CreateRegulatoryDetailsRequestDto } from '../clients/client-information-record/regulatory-details/create-regulatory-details.request.dto';
import { CreateApprovedCarrierRequestDto } from '../products';

export { CreateRegulatoryDetailsRequestDto };

// Main entity Update DTOs
export class UpdateClientInformationRecordRequestDto extends PartialType(CreateClientInformationRecordRequestDto) { }
export class UpdateProductRequestDto extends PartialType(CreateProductRequestDto) { }
export class UpdateOrganizationRequestDto extends PartialType(CreateOrganizationRequestDto) { }
export class UpdateContactRequestDto extends PartialType(CreateContactRequestDto) { }
export class UpdateProductOrganizationRoleRequestDto extends PartialType(CreateProductOrganizationRoleRequestDto) { }

// Configuration Update DTOs
export class UpdateWarehouseDetailsRequestDto extends PartialType(CreateWarehouseDetailsRequestDto) { }
export class UpdateComplaintsProcessConfigRequestDto extends PartialType(CreateComplaintsProcessConfigRequestDto) { }
export class UpdateDestructionProcessConfigRequestDto extends PartialType(CreateDestructionProcessConfigRequestDto) { }
export class UpdateDispositionProcessConfigRequestDto extends PartialType(CreateDispositionProcessConfigRequestDto) { }
export class UpdateHcLotReleaseConfigRequestDto extends PartialType(CreateHcLotReleaseConfigRequestDto) { }
export class UpdateMandatoryProblemReportingConfigRequestDto extends PartialType(
    CreateMandatoryProblemReportingConfigRequestDto,
) { }
export class UpdateMedicalDeviceReleaseConfigRequestDto extends PartialType(
    CreateMedicalDeviceReleaseConfigRequestDto,
) { }
export class UpdatePvProcessConfigRequestDto extends PartialType(CreatePvProcessConfigRequestDto) { }
export class UpdateRecallProcessConfigRequestDto extends PartialType(CreateRecallProcessConfigRequestDto) { }
export class UpdateReturnsProcessConfigRequestDto extends PartialType(CreateReturnsProcessConfigRequestDto) { }
export class UpdateShippingProcessConfigRequestDto extends PartialType(CreateShippingProcessConfigRequestDto) { }
export class UpdateTempExcursionPostReleaseConfigRequestDto extends PartialType(
    CreateTempExcursionPostReleaseConfigRequestDto,
) { }
export class UpdateRegulatoryDetailsRequestDto extends PartialType(CreateRegulatoryDetailsRequestDto) { }
export class UpdateWarehouseProductManagementRequestDto extends PartialType(
    CreateWarehouseProductManagementRequestDto,
) { }

// Approved Carrier Update DTO
export class UpdateApprovedCarrierRequestDto extends PartialType(CreateApprovedCarrierRequestDto) { }
