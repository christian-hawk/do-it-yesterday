import { ResponseBaseMetaDto } from './response-base-meta.dto';

export class ResponseDto<TData, TMeta extends ResponseBaseMetaDto = ResponseBaseMetaDto> {
    data: TData;
    meta: TMeta;

    constructor(requestId: string, processingTime: number, data: TData, meta: TMeta) {
        this.data = data;
        this.meta = {
            ...meta,
            requestId,
            processingTime,
        };
    }
}
