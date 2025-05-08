import { ResponseBaseMetaDto } from './response-base-meta.dto';
import { ResponseDto } from './response.dto';

export class ResponseSingleResourceDto<TResource> extends ResponseDto<TResource> {
    constructor(requestId: string, processingTime: number, resource: TResource) {
        super(requestId, processingTime, resource, new ResponseBaseMetaDto());
    }
}
