import { Expose, Type } from 'class-transformer';
import { SopResponseDto } from '../../sop/sop.response.dto';

export class SopRelationshipDto {
    sopId: string;
    relationshipId?: string;
}

export class SopWithRelationshipResponseDto {
    @Expose()
    @Type(() => SopResponseDto)
    sop: SopResponseDto;

    @Expose()
    relationshipId?: string;
} 