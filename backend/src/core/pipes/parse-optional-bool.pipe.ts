import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

/**
 * Custom pipe to parse optional boolean query parameters.
 * Handles string representations ('true', 'false', '1', '0') and returns proper boolean or undefined.
 * 
 * Usage: @Query('paramName', ParseOptionalBoolPipe) paramName?: boolean
 */
@Injectable()
export class ParseOptionalBoolPipe implements PipeTransform<unknown, boolean | undefined> {
    transform(value: unknown): boolean | undefined {
        // Return undefined for missing/empty values
        if (value === undefined || value === null || value === '') {
            return undefined;
        }

        // Pass through boolean values
        if (typeof value === 'boolean') {
            return value;
        }

        // Handle numeric values
        if (typeof value === 'number') {
            if (value === 1) return true;
            if (value === 0) return false;
        }

        // Handle string values (case-insensitive)
        if (typeof value === 'string') {
            const normalized = value.trim().toLowerCase();
            if (normalized === 'true' || normalized === '1') return true;
            if (normalized === 'false' || normalized === '0') return false;
        }

        // Throw error for invalid values
        throw new BadRequestException(
            `Validation failed: "${value}" is not a valid boolean. Expected: true, false, 1, or 0.`,
        );
    }
}
