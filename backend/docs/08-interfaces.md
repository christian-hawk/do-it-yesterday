# 8. Interfaces

*   **Purpose:** Define contracts for data structures, function signatures, or class shapes.
*   **Usage:**
    *   For payloads passed between services or layers if a full DTO class (with validation/transformation) is not necessary.
    *   For defining the shape of objects like `JwtPayload` or configuration objects.
    *   To ensure type consistency for DTOs by having them implement an interface.
*   **Naming:** Suffix with `Interface` (e.g., `AuthTokensInterface`) or use a descriptive name (e.g., `JwtPayload`). The project currently uses descriptive names without `Interface` suffix (e.g. `AuthTokens`), which is also acceptable. Maintain consistency.

---
➡️ [Next: Configuration](./09-configuration.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)