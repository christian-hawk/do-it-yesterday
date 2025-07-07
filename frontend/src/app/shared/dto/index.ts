export * from './response-wrapper.dto';

export interface ResponseBaseMetaDto {
    requestId: string;
    processingTime: number;
}

export interface ResponsePaginatedMetaDto extends ResponseBaseMetaDto {
    totalCount: number;
    totalPages: number;
    currentPage: number;
    limit: number;
}

export interface ResponseSingleWrapper<T> {
    data: T;
    meta: ResponseBaseMetaDto;
}

export interface ResponsePaginatedWrapper<T> {
    data: T[];
    meta: ResponsePaginatedMetaDto;
}
