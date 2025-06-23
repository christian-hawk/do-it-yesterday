# 5. Services

*   **Responsibilities:**
    *   Contain the core business logic of a module.
    *   Orchestrate operations, interact with repositories for data persistence, and call other services if needed.
    *   Handle complex data manipulation and calculations.
    *   Throw appropriate NestJS exceptions (e.g., `NotFoundException`, `BadRequestException`, `ForbiddenException`) for error conditions.
*   **Naming Convention:** Use singular form with `Service` suffix (e.g., `UserService`, `ProductService`, `OrganizationService`).
*   **Dependency Injection:** Inject repositories, other services, `ConfigService`, etc., via the constructor.
*   **Async Operations:** Business logic often involves asynchronous operations (e.g., database calls). Use `async/await` consistently.
*   **JSDoc Documentation:** All service methods must be documented with comprehensive JSDoc comments including:
    *   Method description explaining the purpose and behavior
    *   `@param` tags for all parameters with type and description
    *   `@returns` tag describing the return value and type
    *   `@throws` tags for all possible exceptions with conditions
    *   Additional context for complex business logic or cross-module interactions

---
➡️ [Next: Repositories & Data Access](./06-repositories-data-access.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)