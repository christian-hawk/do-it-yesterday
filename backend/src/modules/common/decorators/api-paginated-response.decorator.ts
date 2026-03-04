import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ResponsePaginatedDto, ResponsePaginatedMetaDto } from '@qc/shared/dto/backend';

export interface ApiPaginatedResponseOptions {
    status?: number;
    description?: string;
}

const registeredModels = new WeakSet<Type<any>>();

export const ApiPaginatedResponse = <TModel extends Type<any>>(
    model: TModel,
    options: ApiPaginatedResponseOptions = {},
) => {
    const { status = HttpStatus.OK, description = 'Successful operation' } = options;

    const decorators = [
        ApiResponse({
            status,
            description,
            schema: {
                type: 'object',
                properties: {
                    data: {
                        type: 'array',
                        items: { $ref: getSchemaPath(model) },
                    },
                    meta: {
                        $ref: getSchemaPath(ResponsePaginatedMetaDto),
                    },
                },
            },
        }),
    ];

    // Only register models once to avoid duplicate schema warnings
    if (!registeredModels.has(model)) {
        decorators.unshift(ApiExtraModels(ResponsePaginatedMetaDto, model));
        registeredModels.add(model);
    }

    return applyDecorators(...decorators);
};
