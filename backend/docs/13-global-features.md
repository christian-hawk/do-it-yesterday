# 13. Global Features

*   **`ResponseTransformInterceptor` (`common/interceptors/`):**
    *   Automatically wraps all successful controller responses into a standard structure: `{ data: T | T[], meta: { requestId, processingTime, ...paginationMeta } }`.
    *   Uses `ClsService` to get a unique `requestId`.
    *   Handles both single resource and paginated results (identified by `data.items` and `data.meta` properties).
*   **`ValidationPipe` (`main.ts`):**
    *   Globally applied to validate all incoming DTOs using `class-validator`.
    *   Configured with `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`, `transformOptions: { enableImplicitConversion: true }`.
*   **`ClassSerializerInterceptor` (`main.ts`):**
    *   Globally applied to transform outgoing responses based on `@Expose()` / `@Exclude()` in DTOs/entities.
*   **`ClsModule` (`app.module.ts`):**
    *   Provides request-scoped context, primarily used for generating and accessing a unique `requestId`.
*   **CORS (`main.ts`):** Configured via `app.enableCors()`.

---
➡️ [Next: Coding Style & Conventions](./14-coding-style-conventions.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)