import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ResponseBaseMetaDto, ResponseSingleResourceDto } from '@qc/shared/dto';

export interface ApiResourceResponseOptions {
    status?: number;
    description?: string;
}

export const ApiResourceResponse = <TModel extends Type<any>>(
    model: TModel,
    options: ApiResourceResponseOptions = {},
) => {
    const { status = HttpStatus.OK, description = 'Successful operation' } = options;

    return applyDecorators(
        ApiExtraModels(ResponseSingleResourceDto, ResponseBaseMetaDto, model),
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
    );
};
