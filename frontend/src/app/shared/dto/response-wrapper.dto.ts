import { ResponsePaginatedDto, ResponseSingleResourceDto } from '@qc/shared/dto';

export class ResponseSingleWrapper<T> extends ResponseSingleResourceDto<T> {}
export class ResponsePaginatedWrapper<T> extends ResponsePaginatedDto<T> {}
