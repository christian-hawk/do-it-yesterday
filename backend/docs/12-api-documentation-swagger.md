# 12. API Documentation (Swagger)

*   Thoroughly document all API endpoints using Swagger decorators.
*   **Controllers:**
    *   `@ApiTags('TagName')` for grouping endpoints.
*   **Controller Methods (Endpoints):**
    *   `@ApiOperation({ summary: '...' })` for a brief description.
    *   `@ApiBody({ type: RequestDtoClass })` for request payloads.
    *   `@ApiResponse({ status: 200, description: '...', type: ResponseDtoClass })` for successful responses.
    *   `@ApiResponse({ status: 400, description: 'Bad Request' })` etc., for error responses.
    *   Use the custom `@ApiResourceResponse(ModelDto)` and `@ApiPaginatedResponse(ModelDto)` for standardized success responses that align with the `ResponseTransformInterceptor`.
    *   `@ApiBearerAuth()` for endpoints requiring JWT authentication.
*   **DTOs and Entities:**
    *   `@ApiProperty({ example: '...', description: '...' })` for all properties.

---
➡️ [Next: Global Features](./13-global-features.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)