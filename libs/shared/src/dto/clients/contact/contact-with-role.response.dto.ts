import { Expose } from 'class-transformer';
import { ContactResponseDto } from './contact-response.dto';

export class ContactWithRoleResponseDto extends ContactResponseDto {
    /**
     * Role description from entity_contacts table
     * @example 'Quality Manager'
     */
    @Expose()
    roleDescription?: string;

    /**
     * Context from entity_contacts table
     * @example 'Main Contact Customer Update'
     */
    @Expose()
    context?: string;
} 