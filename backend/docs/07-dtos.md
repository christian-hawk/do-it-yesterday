# 7. DTOs (Data Transfer Objects)

*   **Purpose:**
    *   **Request DTOs:** Define the expected shape and validation rules for incoming request bodies, query parameters, or path parameters.
    *   **Response DTOs:** Define the shape of data sent back to the client. Used with `ClassSerializerInterceptor` and `@Expose()` / `@Exclude()` from `class-transformer`.
*   **Creation:**
    *   Create separate DTOs for request and response.
    *   Create DTOs for different operations if their data shapes vary significantly (e.g., `CreateUserDto`, `UpdateUserDto`).
*   **Validation (`class-validator`):**
    *   Use `class-validator` decorators (`@IsNotEmpty()`, `@IsEmail()`, `@MinLength()`, etc.) in Request DTOs.
    *   The global `ValidationPipe` will automatically validate these.
*   **Transformation (`class-transformer`):**
    *   Use `@Expose()` on fields in Response DTOs that should be included in the output.
    *   Use `@Exclude()` to omit fields.
    *   The global `ClassSerializerInterceptor` and `plainToInstance(DtoClass, data, { excludeExtraneousValues: true })` rely on these.
    *   Use `@Transform()` for custom data transformations during validation or serialization.
*   **Swagger Documentation (`@ApiProperty()`):**
    *   Annotate all DTO properties with `@ApiProperty()` for clear API documentation.
*   **Interfaces:** DTOs can implement corresponding interfaces for type consistency (e.g., `LoginRequestDto implements LoginPayload`).

---
➡️ [Next: Interfaces](./08-interfaces.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)