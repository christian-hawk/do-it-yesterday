# 16. Architectural Overview: Layers & Information Flow

The application follows a typical layered architecture:

1.  **Presentation Layer (Controllers & DTOs):**
    *   Receives HTTP requests.
    *   `main.ts` bootstraps global pipes (validation) and interceptors (response transformation, serialization).
    *   Controllers handle routing.
    *   Request DTOs are validated by the `ValidationPipe`.
    *   Guards (`JwtAuthGuard`, `CaslAbilityGuard`) perform authentication and authorization.
    *   Delegates to the Service layer.

2.  **Business Logic Layer (Services):**
    *   Contains core application logic.
    *   Orchestrates data flow, calls repositories for data persistence/retrieval.
    *   May call other services.
    *   Handles business-specific error conditions by throwing appropriate exceptions.
    *   `JWTService` is used for token operations.
    *   `ConfigService` provides configuration.

3.  **Data Access Layer (Repositories & Entities):**
    *   Repositories (extending `BaseRepository`) encapsulate TypeORM queries.
    *   Entities define the database schema and may contain simple data-related logic (e.g., password hashing).
    *   Interacts directly with the database (PostgreSQL).

4.  **Cross-Cutting Concerns (Global Modules/Interceptors):**
    *   **`CommonModule`**: Provides shared services like `JWTService`.
    *   **`ClsModule`**: Provides request-scoped context (e.g., `requestId`).
    *   **`CaslModule`**: Manages authorization rules and ability creation.
    *   **`ConfigModule`**: Manages application configuration.
    *   **Global Interceptors**: `ResponseTransformInterceptor` (standardizes responses), `ClassSerializerInterceptor` (handles DTO exposure).

## Typical Request Flow (e.g., Authenticated User Fetching Profile):

1.  Client sends `GET /users/me` with JWT in Authorization header.
2.  NestJS receives request.
3.  `JwtAuthGuard` (global or on controller) validates JWT.
    *   `JwtStrategy` is invoked, validates token, fetches user from `UsersService.findForJwtValidation()`.
    *   User object is attached to `request.user`.
4.  `CaslAbilityGuard` (if present) checks if the user has `read` permission on `UserDetails` (or similar).
5.  `UsersController.getMe(@GetCurrentUser() user: UserBasicInfo)` method is invoked. `@GetCurrentUser()` extracts `user` from the request.
6.  Controller returns the `user` object (or `plainToInstance(UserResponseDto, user, ...)`).
7.  `ClassSerializerInterceptor` processes the returned object based on `@Expose()` in `UserResponseDto`.
8.  `ResponseTransformInterceptor` wraps the result:
    ```json
    {
        "data": { /* UserResponseDto data */ },
        "meta": { "requestId": "...", "processingTime": "..." }
    }
    ```
9.  Response is sent to the client.

## Summary of Key Best Practices

*   **Consistent Response Structure:** Leverage the `ResponseTransformInterceptor` for all API responses.
*   **DTOs for I/O:** Use Request DTOs with `class-validator` and Response DTOs with `class-transformer` (`@Expose`).
*   **Centralized Business Logic:** Keep business logic within Services.
*   **Abstracted Data Access:** Use Repositories (extending `BaseRepository`) for all database interactions.
*   **Secure by Default:**
    *   Hash passwords (`UserEntity`).
    *   Use JWTs for stateless authentication.
    *   Implement refresh token strategy.
    *   Filter output using `@Exclude` / `@Expose` / `plainToInstance`.
    *   Validate all inputs.
    *   Use CASL for fine-grained authorization.
*   **Comprehensive API Documentation:** Keep Swagger documentation up-to-date.
*   **Configuration Management:** Use `ConfigModule` and `.env` files.
*   **Modularity:** Build features as distinct, well-encapsulated modules.

---
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)