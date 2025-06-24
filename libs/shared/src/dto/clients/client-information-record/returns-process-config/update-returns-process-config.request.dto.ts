import { PartialType } from '@nestjs/swagger';
import { CreateReturnsProcessConfigRequestDto } from './create-returns-process-config.request.dto';

/**
 * DTO for updating returns process configuration
 * All fields are optional for partial updates
 */
export class UpdateReturnsProcessConfigRequestDto extends PartialType(CreateReturnsProcessConfigRequestDto) {} 