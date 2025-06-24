import { PartialType } from '@nestjs/swagger';
import { CreateSiteRequestDto } from './create-site.request.dto';

/**
 * DTO for updating site fields
 * All fields are optional for partial updates
 */
export class UpdateSiteRequestDto extends PartialType(CreateSiteRequestDto) {} 