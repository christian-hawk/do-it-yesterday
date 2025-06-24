import { PartialType } from '@nestjs/swagger';
import { CreateDispositionProcessConfigRequestDto } from './create-disposition-process-config.request.dto';

/**
 * DTO for updating disposition process configuration
 * All fields are optional for partial updates
 */
export class UpdateDispositionProcessConfigRequestDto extends PartialType(CreateDispositionProcessConfigRequestDto) {} 