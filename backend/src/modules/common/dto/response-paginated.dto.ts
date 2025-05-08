import { ResponsePaginatedMetaDto } from './response-paginated-meta.dto';
import { ResponseDto } from './response.dto';

export class ResponsePaginatedDto<TItem> extends ResponseDto<TItem[], ResponsePaginatedMetaDto> {
    constructor(requestId: string, processingTime: number, items: TItem[], paginationMeta: ResponsePaginatedMetaDto) {
        super(requestId, processingTime, items, paginationMeta);
    }
}
