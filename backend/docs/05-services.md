# 5. Services

*   **Responsibilities:**
    *   Contain the core business logic of a module.
    *   Orchestrate operations, interact with repositories for data persistence, and call other services if needed.
    *   Handle complex data manipulation and calculations.
    *   Throw appropriate NestJS exceptions (e.g., `NotFoundException`, `BadRequestException`, `ForbiddenException`) for error conditions.
*   **Dependency Injection:** Inject repositories, other services, `ConfigService`, etc., via the constructor.
*   **Async Operations:** Business logic often involves asynchronous operations (e.g., database calls). Use `async/await` consistently.

---
➡️ [Next: Repositories & Data Access](./06-repositories-data-access.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)