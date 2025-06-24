import { PartialType } from '@nestjs/swagger';
import { CreateClientInformationRecordRequestDto } from './create-client-information-record.request.dto';

/**
 * DTO for updating client information record fields
 * All fields are optional for partial updates
 */
export class UpdateClientInformationRecordRequestDto extends PartialType(CreateClientInformationRecordRequestDto) {}