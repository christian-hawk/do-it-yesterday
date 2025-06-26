import { ConditionalPartial } from "../../../../utils";
import { CreateAnnualActivitiesConfigRequestDto } from './create-annual-activities-config.request.dto';

/**
 * DTO for updating annual activities configuration
 * All fields are optional for partial updates
 */
export class UpdateAnnualActivitiesConfigRequestDto extends ConditionalPartial(CreateAnnualActivitiesConfigRequestDto) {} 