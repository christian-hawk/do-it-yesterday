import { ResponseBaseMetaDto } from './response-base-meta.dto';

export class ResponsePaginatedMetaDto extends ResponseBaseMetaDto {
    totalCount: number;
    totalPages: number;
    currentPage: number;
    limit: number;
}
