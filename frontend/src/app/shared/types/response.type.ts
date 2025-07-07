import { ResponsePaginatedWrapper, ResponseSingleWrapper } from '../../shared/dto';
import { Observable } from 'rxjs';

export type SingleResponse<T> = Observable<ResponseSingleWrapper<T>>;
export type PaginatedResponse<T> = Observable<ResponsePaginatedWrapper<T>>;
