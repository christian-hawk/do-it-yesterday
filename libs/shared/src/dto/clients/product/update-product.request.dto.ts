import { ConditionalPartial } from "../../../utils";
import { CreateProductRequestDto } from './create-product.request.dto';

/**
 * DTO for updating product fields
 * All fields are optional for partial updates
 */
export class UpdateProductRequestDto extends ConditionalPartial(CreateProductRequestDto) {} 