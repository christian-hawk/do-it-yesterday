import { PartialType } from '@nestjs/swagger';
import { CreateOrganizationRequestDto } from './create-organization.request.dto';

/**
 * DTO for updating organization fields
 * All fields are optional for partial updates
 */
export class UpdateOrganizationRequestDto extends PartialType(CreateOrganizationRequestDto) {} 