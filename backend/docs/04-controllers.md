# 4. Controllers

*   **Responsibilities:**
    *   Define API endpoints using NestJS routing decorators (`@Controller`, `@Get`, `@Post`, etc.).
    *   Handle HTTP request/response lifecycle.
    *   Use DTOs with `class-validator` for request body/query/param validation.
    *   Apply necessary guards (`@UseGuards(...)`) for authentication and authorization.
    *   Delegate business logic to services.
    *   Return data (or Promises of data) that will be transformed by the `ResponseTransformInterceptor` and `ClassSerializerInterceptor`.
    *   **Do not contain business logic directly.**
*   **Naming Convention:** Use plural form with `Controller` suffix (e.g., `UsersController`, `ProductsController`, `OrganizationsController`).
*   **Decorators:**
    *   `@Controller('path-prefix')`
    *   HTTP method decorators: `@Get()`, `@Post()`, `@Put()`, `@Patch()`, `@Delete()`, `@HttpCode(...)`.
    *   Swagger decorators: `@ApiTags()`, `@ApiOperation()`, `@ApiBody()`, `@ApiResponse()`, and custom ones like `@ApiResourceResponse()` and `@ApiPaginatedResponse()`.
    *   Authentication/Authorization decorators: `@UseGuards()`, `@Public()`, `@GetCurrentUser()`, `@GetCurrentUserId()`, `@CheckAbilities()`.
*   **DTO Usage:**
    *   Use `@Body()`, `@Query()`, `@Param()` to inject and validate DTOs.
    *   Transform DTOs to specific response DTOs using `plainToInstance(ResponseDtoClass, data, { excludeExtraneousValues: true })` before returning, if the global `ClassSerializerInterceptor` isn't sufficient for the transformation or if specific fields need to be exposed.

---
➡️ [Next: Services](./05-services.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)