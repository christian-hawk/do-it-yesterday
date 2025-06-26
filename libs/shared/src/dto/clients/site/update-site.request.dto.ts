import { ConditionalPartial } from "../../../utils";
import { CreateSiteRequestDto } from './create-site.request.dto';

/**
 * DTO for updating site fields
 * All fields are optional for partial updates
 */
export class UpdateSiteRequestDto extends ConditionalPartial(CreateSiteRequestDto) {} 