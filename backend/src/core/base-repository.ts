import { Repository, SelectQueryBuilder, ObjectLiteral } from 'typeorm';

export interface ExtendedFindOptions<T extends ObjectLiteral> {
    where?: Partial<T>;
    include?: Array<keyof T>;
    limit?: number;
    offset?: number;
    orderBy?: {
        field: keyof T;
        direction: 'ASC' | 'DESC';
    };
    relations?: string[];
}

export abstract class BaseRepository<T extends ObjectLiteral> extends Repository<T> {
    protected abstract entityAlias: string;
    protected abstract allowedIncludeKeys: ReadonlyArray<keyof T>;

    protected buildQuery(options: ExtendedFindOptions<T> = {}): SelectQueryBuilder<T> {
        const alias = this.entityAlias;
        const query = this.createQueryBuilder(alias);

        if (options.where && Object.keys(options.where).length > 0) {
            Object.entries(options.where).forEach(([key, value]: [string, string], index) => {
                if (index === 0) {
                    query.where(`${alias}.${key} = :${key}`, { [key]: value });
                } else {
                    query.andWhere(`${alias}.${key} = :${key}`, { [key]: value });
                }
            });
        }

        if (options.include?.length) {
            for (const key of options.include) {
                if (this.allowedIncludeKeys.includes(key)) {
                    query.addSelect(`${alias}.${String(key)}`);
                } else {
                    console.warn(`Attempted to include disallowed or non-existent field: ${String(key)}`);
                }
            }
        }

        if (options.relations?.length) {
            for (const relation of options.relations) {
                query.leftJoinAndSelect(`${alias}.${relation}`, relation);
            }
        }

        if (options.limit) {
            query.limit(options.limit);
        }

        if (options.offset) {
            query.offset(options.offset);
        }

        if (options.orderBy) {
            query.orderBy(`${alias}.${String(options.orderBy.field)}`, options.orderBy.direction);
        }

        return query;
    }

    async findAllExtended(options?: ExtendedFindOptions<T>): Promise<T[]> {
        const query = this.buildQuery(options);
        return query.getMany();
    }

    async findOneExtended(options?: ExtendedFindOptions<T>): Promise<T | null> {
        const query = this.buildQuery(options);
        return query.getOne();
    }

    async findAndCountExtended(options?: ExtendedFindOptions<T>): Promise<[T[], number]> {
        const query = this.buildQuery(options);
        return query.getManyAndCount();
    }
}
