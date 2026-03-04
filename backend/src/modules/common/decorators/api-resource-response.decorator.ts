import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ResponseBaseMetaDto } from '@qc/shared/dto/backend';

export interface ApiResourceResponseOptions {
    status?: number;
    description?: string;
}

const registeredModels = new WeakSet<Type<any>>();

export const ApiResourceResponse = <TModel extends Type<any>>(
    model: TModel,
    options: ApiResourceResponseOptions = {},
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
                        $ref: getSchemaPath(model),
                    },
                    meta: {
                        $ref: getSchemaPath(ResponseBaseMetaDto),
                    },
                },
            },
        }),
    ];

    // Only register models once to avoid duplicate schema warnings
    if (!registeredModels.has(model)) {
        decorators.unshift(ApiExtraModels(ResponseBaseMetaDto, model));
        registeredModels.add(model);
    }

    return applyDecorators(...decorators);
};
