import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ResponsePaginatedDto, ResponsePaginatedMetaDto, ResponseSingleResourceDto } from '@qc/shared/dto/backend';
import { PaginatedResult } from '../interfaces';

@Injectable()
export class ResponseTransformInterceptor<TResource, TItem = TResource>
    implements
        NestInterceptor<
            TResource | PaginatedResult<TItem>,
            ResponseSingleResourceDto<TResource> | ResponsePaginatedDto<TItem>
        >
{
    constructor(private readonly cls: ClsService) {}

    intercept(
        context: ExecutionContext,
        next: CallHandler,
    ): Observable<ResponseSingleResourceDto<TResource> | ResponsePaginatedDto<TItem>> {
        const startTime = Date.now();
        const requestId = this.cls.getId();

        return next.handle().pipe(
            map((data) => {
                const processingTime = Date.now() - startTime;

                if (
                    data &&
                    typeof data === 'object' &&
                    'items' in data &&
                    'meta' in data &&
                    Array.isArray((data as PaginatedResult<TItem>).items) &&
                    typeof (data as PaginatedResult<TItem>).meta === 'object'
                ) {
                    const paginatedResult = data as PaginatedResult<TItem>;
                    return new ResponsePaginatedDto<TItem>(requestId, processingTime, paginatedResult.items, {
                        ...paginatedResult.meta,
                        requestId,
                        processingTime,
                    } as ResponsePaginatedMetaDto);
                } else {
                    return new ResponseSingleResourceDto<TResource>(requestId, processingTime, data as TResource);
                }
            }),
        );
    }
}
