import {
    Repository,
    SelectQueryBuilder,
    ObjectLiteral,
    UpdateResult,
    DeleteResult,
    DeepPartial,
    FindOptionsWhere,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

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
    withDeleted?: boolean;
}

export abstract class BaseRepository<T extends ObjectLiteral> extends Repository<T> {
    protected abstract entityAlias: string;
    protected abstract allowedIncludeKeys: ReadonlyArray<keyof T>;
    protected buildQuery(options: ExtendedFindOptions<T> = {}): SelectQueryBuilder<T> {
        const alias = this.entityAlias;
        const query = this.createQueryBuilder(alias);
        if (options.withDeleted === true) {
            query.withDeleted();
        }
        if (options.where && Object.keys(options.where).length > 0) {
            Object.entries(options.where).forEach(([key, value]: [string, any], index) => {
                if (index === 0) {
                    query.where(`${alias}.${key} = :${key}`, { [key]: value });
                } else {
                    query.andWhere(`${alias}.${key} = :${key}`, { [key]: value });
                }
            });
        }
        if (options.withDeleted !== true) {
            query.andWhere(`${alias}.deletedAt IS NULL`);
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
            this.addRelationsToQuery(query, alias, options.relations);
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

    private addRelationsToQuery(query: SelectQueryBuilder<T>, alias: string, relations: string[]): void {
        const sortedRelations = [...relations].sort();
        const processedRelations = new Set<string>();
        for (const relation of sortedRelations) {
            if (processedRelations.has(relation)) {
                continue;
            }
            const parts = relation.split('.');
            if (parts.length === 1) {
                const relationAlias = `${alias}_${relation}`;
                query.leftJoinAndSelect(`${alias}.${relation}`, relationAlias);
                processedRelations.add(relation);
            } else {
                let currentAlias = alias;
                let currentPath = '';
                for (let i = 0; i < parts.length; i++) {
                    const part = parts[i];
                    const prevPath = currentPath;
                    currentPath = prevPath ? `${prevPath}.${part}` : part;
                    if (!processedRelations.has(currentPath)) {
                        const newAlias = `${alias}_${currentPath.replace(/\./g, '_')}`;
                        const joinPath = prevPath
                            ? `${alias}_${prevPath.replace(/\./g, '_')}.${part}`
                            : `${currentAlias}.${part}`;
                        query.leftJoinAndSelect(joinPath, newAlias);
                        processedRelations.add(currentPath);
                        currentAlias = newAlias;
                    }
                }
            }
        }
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

    async delete(
        criteria: string | string[] | number | number[] | Date | Date[] | FindOptionsWhere<T>,
    ): Promise<UpdateResult> {
        const updatePayload = { deletedAt: new Date() } as unknown as QueryDeepPartialEntity<T>;
        return this.update(criteria, updatePayload);
    }

    async hardDelete(
        criteria: string | string[] | number | number[] | Date | Date[] | FindOptionsWhere<T>,
    ): Promise<DeleteResult> {
        return super.delete(criteria);
    }

    async restore(
        criteria: string | string[] | number | number[] | Date | Date[] | FindOptionsWhere<T>,
    ): Promise<UpdateResult> {
        const updatePayload = { deletedAt: null } as unknown as QueryDeepPartialEntity<T>;
        return this.update(criteria, updatePayload);
    }
}
