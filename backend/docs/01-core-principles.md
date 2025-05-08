# 1. Core Principles

This section outlines the fundamental principles that guide the development of the Q&C NestJS application.

*   **Modularity:** Structure the application into cohesive, loosely coupled modules.
*   **Separation of Concerns (SoC):** Clearly define responsibilities for controllers, services, repositories, DTOs, and entities.
*   **Dependency Injection (DI):** Leverage NestJS's DI system for managing dependencies.
*   **Single Responsibility Principle (SRP):** Each class and method should have a single, well-defined purpose.
*   **Don't Repeat Yourself (DRY):** Avoid code duplication by creating reusable services, helpers, and base classes.
*   **Explicitness & Readability:** Code should be easy to understand. Use clear naming conventions and add comments where necessary (especially for complex logic).
*   **Security First:** Implement security best practices at all layers (input validation, output encoding/filtering, proper authentication/authorization).
*   **Testability:** Write code that is easily testable. (Though no tests were provided, the structure supports it).
*   **Configuration Driven:** Use the `ConfigModule` for managing environment-specific configurations.

---
➡️ [Next: Project Structure](./02-project-structure.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)