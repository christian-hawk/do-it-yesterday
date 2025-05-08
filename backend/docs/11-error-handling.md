# 11. Error Handling

*   Use NestJS built-in HTTP exceptions (`BadRequestException`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ConflictException`, `InternalServerErrorException`, etc.).
*   Services should throw these exceptions when business rules are violated or data is not found.
*   Controllers typically don't handle exceptions directly; NestJS's exception filter layer handles them.
*   For unhandled exceptions, NestJS returns a generic 500 error. The global `ResponseTransformInterceptor` will still attempt to format this.

---
➡️ [Next: API Documentation (Swagger)](./12-api-documentation-swagger.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)