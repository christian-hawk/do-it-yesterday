import { PartialType } from '@nestjs/swagger';
import { CreateMandatoryProblemReportingConfigRequestDto } from './create-mandatory-problem-reporting-config.request.dto';

/**
 * DTO for updating mandatory problem reporting configuration
 * All fields are optional for partial updates
 */
export class UpdateMandatoryProblemReportingConfigRequestDto extends PartialType(CreateMandatoryProblemReportingConfigRequestDto) {} 